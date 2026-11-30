// Hands the entry in: copies game/ and screenshots/ to the output directory and writes
// dossier.json with the cap values from the bounty's gate (see AGENT.md).
// Run from the repo root: `MAKEFUN_OUTPUT_DIR=out node main.ts`.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

mkdirSync(outputDir, { recursive: true });

for (const dir of ['game', 'screenshots']) {
  const target = join(outputDir, dir);
  // The output copy is generated, so a stale file from an earlier run must not survive.
  rmSync(target, { recursive: true, force: true });
  cpSync(join(root, dir), target, { recursive: true });
  console.log(`copied ${dir}/ -> ${target}`);
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
