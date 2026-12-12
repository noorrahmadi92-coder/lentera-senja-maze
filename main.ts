// Lentera Senja — make.fun entry program (Node 22+, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in any
// desktop browser; it plays offline with no network request). This program is
// the hand-in step: it copies game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR locally, /output in the grader) and writes dossier.json
// with the vendored make.fun library, under the same caps the scorer applies.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const part of ['game', 'screenshots']) {
  if (!existsSync(join(here, part))) {
    console.error(`main.ts: ${part}/ is missing beside main.ts — nothing handed in`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Caps mirror the bounty gate: dossier text budget, at most 4 screenshots of
// 256 KiB, and the game tree limits (993 entries beside /output's own cap).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier refused (${err.limit ?? 'rule'}): ${err.message}`);
  console.error('main.ts: fix the named file, then re-run locally before submitting');
  process.exitCode = 1;
}
