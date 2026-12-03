// Tidewater Turbo's hand-in program (Node 22, standard library only, no install, no network).
//
// The game itself is game/: static files a desktop browser opens offline (index.html and the ES
// modules under game/src, no build step, no vendored engine). This program copies game/ and
// screenshots/ from the repository into the output directory and writes dossier.json there with the
// kit's unchanged vendor/makefun-game.ts, which is what the make.fun gate rebuilds and compares.
//
// In the grader the output directory is /output; anywhere else MAKEFUN_OUTPUT_DIR names it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The gate's own limits (the scorer's gate.json): only text_max_bytes changes the bytes written. */
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Copy one directory of the repository into the output. What an earlier local run left there is
 * cleared first, so every run writes exactly the same tree; links are copied as links, which the
 * gate then refuses, rather than followed out of the repository.
 */
function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error(`${name}/ is missing beside main.ts`);
  if (!lstatSync(from).isDirectory()) throw new Error(`${name}/ is not a directory`);
  const to = join(outputDir, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true, dereference: false });
}

/** Files under `dir` (any depth) with their total size: what the game_files gate counts. */
function census(dir: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    entries += 1;
    if (entry.isFile()) bytes += statSync(join(entry.parentPath, entry.name)).size;
  }
  return { entries, bytes };
}

/** The screenshots that go out, in cover-first (name) order, with their sizes. */
function screenshotList(): string[] {
  const dir = join(outputDir, 'screenshots');
  return readdirSync(dir)
    .filter((n) => !n.startsWith('.'))
    .sort()
    .map((n) => `${n} ${statSync(join(dir, n)).size} B`);
}

/** A short account of what went out, so a local run shows the hand-in at a glance. */
function describeOutput(): string {
  const game = census(join(outputDir, 'game'));
  return [
    `wrote ${outputDir}/dossier.json`,
    `  game/: ${game.entries} entries, ${game.bytes} bytes (caps ${GATE_CAPS.game_max_files} and ${GATE_CAPS.game_max_bytes})`,
    `  screenshots/: ${screenshotList().join(', ')}`,
  ].join('\n');
}

function handIn(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, GATE_CAPS));
  } catch (err) {
    if (err instanceof DossierError) {
      // The grader keeps a failed run's output to itself, so say here what was handed in.
      console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
      try {
        console.error(describeOutput().replace(/^wrote .*\n/, ''));
      } catch {
        // The account is a courtesy; the refusal above is the message that matters.
      }
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  console.log(describeOutput());
}

handIn();
