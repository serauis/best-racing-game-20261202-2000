// SENJA GP — Last Light Grand Prix, a make.fun racing-game entry.
// The game itself is the static site under game/ (game/index.html plus ES
// modules, no library, no network). This program hands it in: it copies
// game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, or /output in the grader) and writes dossier.json
// there with the vendored make.fun library, under the scorer's caps.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game tree limits (file count, total bytes, path length).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; report every cap breach we can
  // measure ourselves so one local run shows the whole list.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting -------------------------------------------------
// Walks the copied game/ tree and screenshots/ the way the dossier builder
// does, listing each path that breaks a cap with the measured value.

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  if (!isDirectory(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let totalBytes = 0;
    let hasIndex = false;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop() as string;
      for (const entry of safeListing(rel === '' ? gameDir : join(gameDir, rel))) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
          problems.push(`dossier cap: game/${path} path too long`);
        }
        const stats = lstatSync(join(gameDir, path));
        if (stats.isDirectory()) stack.push(path);
        else if (stats.isFile()) {
          totalBytes += stats.size;
          if (path === 'index.html') hasIndex = true;
        } else {
          problems.push(`dossier: game/${path} is a link or special file`);
        }
      }
    }
    if (!hasIndex) problems.push('dossier: game/index.html is missing');
    if (entries > (caps.game_max_files ?? Infinity)) {
      problems.push(`dossier cap: game/ has ${entries} entries (max ${caps.game_max_files})`);
    }
    if (totalBytes > (caps.game_max_bytes ?? Infinity)) {
      problems.push(`dossier cap: game/ files total ${totalBytes} bytes (max ${caps.game_max_bytes})`);
    }
  }

  if (!isDirectory(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = safeListing(shotsDir)
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
    }
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max ${maxShotBytes})`);
      }
    }
  }

  const header = `main.ts: no dossier.json written: buildDossier refuses this entry ` +
    `(${problems.length} measured problem${problems.length === 1 ? '' : 's'}):`;
  return [header, ...problems.map((p) => `  ${p}`),
    `(buildDossier stopped at the first it met: ${err.message})`].join('\n');
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function safeListing(path: string) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    return [];
  }
}
