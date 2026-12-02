// Cliffside Grand Prix — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output (or $MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, so the judge can
// read the game. Run it locally first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: 4 screenshots at most, game/ under 993
// entries and 48 MiB, paths under 1000 bytes, dossier text under 160 KiB.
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
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const line of listProblems(out)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// The program is deterministic on purpose: the grader runs it twice and
// both runs must write the same bytes, so there is no timestamp, no random
// file order and no network anywhere in it — just copies and the dossier.
function listProblems(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const isDir = (p: string) => { try { return lstatSync(p).isDirectory(); } catch { return false; } };
  const entries = (p: string): string[] => { try { return readdirSync(p); } catch { return []; } };

  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let count = 0;
    let bytes = 0;
    const walk = (p: string, rel: string) => {
      for (const name of entries(p)) {
        const full = join(p, name);
        const rp = rel ? `${rel}/${name}` : name;
        count++;
        if (Buffer.byteLength(rp) > 1000) found.push(`dossier cap: game/${rp} is a path over 1000 bytes`);
        const st = lstatSync(full);
        if (st.isDirectory()) walk(full, rp);
        else if (st.isFile()) bytes += st.size;
        else found.push(`dossier: game/${rp} is a link or special file, not a plain file`);
      }
    };
    walk(gameDir, '');
    if (count > 993) found.push(`dossier cap: game/ has ${count} entries (max 993)`);
    if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
    if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  }

  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = entries(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, not starting with . or -`);
      }
      if (lstatSync(full).size > 262144) found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
    }
  }
  return found;
}
