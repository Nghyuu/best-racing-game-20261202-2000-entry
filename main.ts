// Neon Coast Rush — the hand-in program.
// Copies game/ and screenshots/ into the grader's output directory and
// writes the dossier the kit's library builds from them.
// Node 22 standard library only; no network, no build step.

import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const OUTPUT_ENV = 'MAKEFUN_OUTPUT_DIR';

// The caps the gate applies to this bounty: the dossier text cap, at most
// four screenshots of at most 256 KiB each, and the game/ tree limits.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The repository root, resolved from this file's own location. */
function repoRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/** The output directory, or an error when the environment does not name one. */
function outputDir(): string {
  const dir = process.env[OUTPUT_ENV];
  if (!dir) {
    throw new Error(
      `${OUTPUT_ENV} is not set: the hand-in needs its output directory from the environment`,
    );
  }
  return dir;
}

/**
 * Copies one tree (game/ or screenshots/) into the output directory.
 * The output directory itself is never removed or re-created; only the
 * trees inside it are refreshed.
 */
function copyTree(source: string, destination: string): void {
  if (!existsSync(source)) {
    throw new Error(`missing input tree: ${source}`);
  }
  cpSync(source, destination, { recursive: true, dereference: false });
}

/**
 * Walks a copied tree making it readable by the grader: every folder 0755
 * immediately (a folder left unreadable for two seconds stops the run)
 * and every file 0644. Each chmod is guarded so one stubborn entry cannot
 * fail the whole hand-in; the output directory itself is never chmodded.
 */
function makeTreeReadable(root: string): void {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) {
      try {
        chmodSync(path, 0o755);
      } catch {
        // The folder may already carry the right mode; keep going.
      }
      makeTreeReadable(path);
    } else if (entry.isFile()) {
      try {
        chmodSync(path, 0o644);
      } catch {
        // A file that cannot be chmodded is still copied; keep going.
      }
    }
  }
}

function main(): void {
  const root = repoRoot();
  const out = outputDir();

  // Create the output directory (and parents) without ever deleting it.
  mkdirSync(out, { recursive: true });

  copyTree(join(root, 'game'), join(out, 'game'));
  copyTree(join(root, 'screenshots'), join(out, 'screenshots'));

  // Make the copied trees readable, folders first and at once.
  for (const tree of ['game', 'screenshots']) {
    const path = join(out, tree);
    try {
      chmodSync(path, 0o755);
    } catch {
      // Already readable; keep going.
    }
    makeTreeReadable(path);
  }

  // The dossier is built from what now sits in the output directory, so it
  // describes exactly the files handed in.
  const dossier = buildDossier(out, DOSSIER_CAPS);
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  try {
    chmodSync(dossierPath, 0o644);
  } catch {
    // Still written; keep going.
  }

  console.log(
    `handed in: game/ + screenshots/ -> ${out} (dossier.json ${dossier.length} bytes)`,
  );
}

main();
