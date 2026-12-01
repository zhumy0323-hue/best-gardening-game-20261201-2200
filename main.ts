// Sunnyplot — the hand-in program (Node 22, standard library only). It copies
// this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with buildDossier from the vendored make.fun library,
// exactly as the grader rebuilds it. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files under game/ (game/index.html and its ES
// modules, no library, no network request). Put 3 or 4 PNG or JPEG screenshots
// of the game in screenshots/ (the first by name is the cover) and run this.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
  console.log(`main.ts: wrote ${out}/dossier.json (${dossier.length.toLocaleString('en-US')} bytes) with ${shots.length} screenshots: ${shots.join(', ')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written — buildDossier refused this entry:');
  console.error(`  ${err.message}`);
  console.error(localSummary(out));
  process.exitCode = 1;
}

// A short local summary of what was handed in, so a refusal can be read next
// to the tree it came from: counts and bytes of game/ and screenshots/.
function localSummary(dir: string): string {
  const lines: string[] = [];
  const walk = (root: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    const stack = [root];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        const path = join(current, entry.name);
        if (entry.isDirectory()) stack.push(path);
        else if (entry.isFile()) {
          files += 1;
          bytes += statSync(path).size;
        }
      }
    }
    return { files, bytes };
  };
  for (const name of ['game', 'screenshots']) {
    const path = join(dir, name);
    if (!existsSync(path)) {
      lines.push(`  ${name}/ is missing`);
      continue;
    }
    const { files, bytes } = walk(path);
    lines.push(`  ${name}/: ${files} files, ${bytes.toLocaleString('en-US')} bytes`);
  }
  return lines.join('\n');
}
