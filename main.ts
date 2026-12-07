// Pocket Strikers League — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the kit's vendored library, exactly as the
// bounty asks. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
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

// Pre-flight: list every refusal buildDossier could make, so a local run
// shows all of them at once instead of stopping at the first.
function preflight(dir) {
  const problems = [];
  const gameDir = join(dir, 'game');
  const countEntries = (path) => {
    let entries = 0;
    let bytes = 0;
    const walk = (p) => {
      for (const e of readdirSync(p, { withFileTypes: true })) {
        entries += 1;
        const full = join(p, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile()) bytes += lstatSync(full).size;
        else problems.push(`game/${full.slice(gameDir.length + 1)} is not a plain file`);
      }
    };
    if (!existsSync(gameDir)) problems.push('game/ is missing');
    else walk(gameDir);
    if (entries > 993) problems.push(`game/ has ${entries} entries (max 993)`);
    if (bytes > 50331648) problems.push(`game/ is ${bytes} bytes (max 50331648)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) problems.push('game/index.html is missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) problems.push('game/index.html is over 1 MiB');
  };
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) problems.push('screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (lstatSync(full).size > 262144) problems.push(`screenshots/${name} is over 256 KiB`);
      const head = readFileSync(full).subarray(0, 8);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

const found = preflight(out);
if (found.length > 0) {
  console.error(`main.ts: refusing to write a bad dossier (${found.length} problem${found.length === 1 ? '' : 's'}):`);
  for (const p of found) console.error(`  ${p}`);
  process.exit(1);
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${readFileSync(join(out, 'dossier.json')).length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exit(1);
}
