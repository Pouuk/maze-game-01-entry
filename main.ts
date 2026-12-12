// Frostvale Maze — the hand-in program.
//
// Running this file hands the game in: it copies the playable game and
// its screenshots into the output directory, then writes a dossier next
// to them that describes exactly what was copied. The dossier comes
// from the kit library in vendor/, so the scorer can rebuild it later
// and get byte for byte the same file.
//
// Nothing but the Node standard library is used. There is no install
// step, no network call and no build: `node main.ts` is the whole job.
// The grader runs it twice and both runs must land on the same bytes,
// so every step below is deterministic — plain copies, and a dossier
// built only from the copied files.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// The repository this file lives in: the game and the screenshots are
// read from beside it, wherever the program is started from.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

// Where the hand-in goes when the environment says nothing. The
// grader mounts its own output directory at this path.
const DEFAULT_OUTPUT_DIR = '/output';

// The two trees that make up the entry. Both are copied whole.
const ENTRY_TREES = ['game', 'screenshots'];

// The caps the dossier is built under: the same numbers the bounty
// scores with, so a hand-in this program accepts is one the scorer
// accepts too.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// The output directory: the environment's choice wins, the default
// stands in when it is unset or blank.
function pickOutputDir() {
  const chosen = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  return chosen === undefined || chosen === '' ? DEFAULT_OUTPUT_DIR : chosen;
}

// Copy one entry tree into the output directory, creating the
// destination first. Files are copied as they are — no rewriting,
// no renaming — so the copy is byte for byte the repository's tree.
function mirrorTree(tree, fromRoot, toRoot) {
  mkdirSync(toRoot, { recursive: true });
  cpSync(join(fromRoot, tree), join(toRoot, tree), { recursive: true });
}

// The hand-in, start to finish: copy both trees, then build the
// dossier from the copies and write it beside them. Returns how many
// bytes the dossier came to.
function handIn() {
  const outDir = pickOutputDir();
  for (const tree of ENTRY_TREES) mirrorTree(tree, REPO_ROOT, outDir);
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  return dossier.length;
}

try {
  const dossierBytes = handIn();
  console.log(`handed in Frostvale Maze (${dossierBytes} byte dossier)`);
} catch (error) {
  console.error(`hand-in failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
