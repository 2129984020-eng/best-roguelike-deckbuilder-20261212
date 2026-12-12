// Emberfall hand-in: copy game/ and screenshots/ beside this file into the
// output directory, then write dossier.json there via the kit's builder.
// Node standard library only; deterministic output.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

try {
  mkdirSync(outputDir, { recursive: true });
  // Clear previous copies first, so a file deleted from game/ or screenshots/
  // can never linger in the output and sneak into the dossier.
  for (const sub of ['game', 'screenshots']) {
    rmSync(join(outputDir, sub), { recursive: true, force: true });
  }
  cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  if (!existsSync(join(outputDir, 'game', 'index.html'))) {
    throw new DossierError('game/index.html missing from output after copy');
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Emberfall dossier written to ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
} catch (error) {
  const reason = error instanceof DossierError ? error.message : String(error);
  console.error(`dossier refused: ${reason}`);
  process.exit(1);
}
