// Lumen Labyrinth's hand-in (Node 22, standard library only): the game is this directory's
// game/ folder, plain static files a desktop browser loads offline (game/index.html and its
// ES modules, no library and no network request), and the program hands it in. It copies
// game/ and screenshots/ from beside this file to /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };
  const walk = (path: string, shown: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    for (const entry of listing(path, shown)) {
      const child = join(path, entry.name);
      const shownChild = `${shown}/${entry.name}`;
      if (entry.isDirectory()) {
        const sub = walk(child, shownChild);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files += 1;
        try {
          bytes += lstatSync(child).size;
        } catch {
          found.push(`dossier: ${shownChild} cannot be read`);
        }
        if (Buffer.byteLength(shownChild, 'utf8') > GAME_PATH_MAX_BYTES) {
          found.push(`dossier cap: ${shownChild} path is over ${n(GAME_PATH_MAX_BYTES)} bytes`);
        }
      }
    }
    return { files, bytes };
  };
  const game = walk(join(dir, root), root);
  const maxFiles = cap('max_files');
  if (maxFiles !== undefined && game.files > maxFiles) {
    found.push(`dossier cap: ${root}/ has ${n(game.files)} files, over ${n(maxFiles)}`);
  }
  const maxBytes = cap('max_bytes');
  if (maxBytes !== undefined && game.bytes > maxBytes) {
    found.push(`dossier cap: ${root}/ is ${n(game.bytes)} bytes, over ${n(maxBytes)}`);
  }
  const index = join(dir, root, 'index.html');
  try {
    const size = lstatSync(index).size;
    if (size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: ${root}/index.html is ${n(size)} bytes, over ${n(INDEX_HTML_MAX_BYTES)}`);
    }
  } catch {
    found.push(`dossier: ${root}/index.html cannot be read`);
  }
  const shots = join(dir, 'screenshots');
  let shotCount = 0;
  for (const entry of listing(shots, 'screenshots')) {
    if (entry.isFile()) {
      shotCount += 1;
      const child = join(shots, entry.name);
      try {
        const size = lstatSync(child).size;
        if (size > caps.screenshots.max_bytes) {
          found.push(`dossier cap: screenshots/${entry.name} is ${n(size)} bytes, over ${n(caps.screenshots.max_bytes)}`);
        }
      } catch {
        found.push(`dossier: screenshots/${entry.name} cannot be read`);
      }
      try {
        const fd = openSync(child, 'r');
        const head = Buffer.alloc(8);
        readSync(fd, head, 0, 8, 0);
        closeSync(fd);
        const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
        const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
        if (!png && !jpg) found.push(`dossier: screenshots/${entry.name} is not a PNG or JPEG`);
      } catch {
        found.push(`dossier: screenshots/${entry.name} cannot be read`);
      }
    }
  }
  if (shotCount > caps.screenshots.max) {
    found.push(`dossier cap: screenshots/ has ${n(shotCount)} files, over ${n(caps.screenshots.max)}`);
  }
  if (shotCount < 3) found.push(`dossier: screenshots/ has ${n(shotCount)} files, fewer than 3`);
  const dossierPath = join(dir, 'dossier.json');
  try {
    const size = lstatSync(dossierPath).size;
    if (size > DOSSIER_MAX_BYTES) {
      found.push(`dossier cap: dossier.json is ${n(size)} bytes, over ${n(DOSSIER_MAX_BYTES)}`);
    }
  } catch {
    // A missing dossier is buildDossier's own refusal, reported by the caller.
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  if (err.message) lines.unshift(`dossier: ${err.message}`);
  return lines.join('\n');
}
