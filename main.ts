// Thornwood Garden — the hand-in: copy the game and its screenshots to the
// output directory and write the dossier the gate compares byte for byte.
// Node 22 standard library only; no network, no install, no build step.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Where this program's repository lives, from its own file address.
const here = dirname(fileURLToPath(import.meta.url));

// The grader hands us /output; outside it MAKEFUN_OUTPUT_DIR stands in.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The gate's own caps for this bounty: the dossier's text budget, the
// screenshot count and size, and the game tree's file and byte budgets.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(source, target) {
  // Plain recursive copy, files only: the game is static files, nothing
  // generated, nothing fetched. Files already in the output stay unless
  // this run overwrites them with the same path.
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

handIn(join(here, 'game'), join(outDir, 'game'));
handIn(join(here, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, caps);
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Thornwood Garden handed in: ${outDir} (dossier ${dossier.length} bytes)`);
