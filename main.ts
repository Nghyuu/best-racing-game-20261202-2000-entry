// Dune Rush Rally — the hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes the dossier the make.fun library builds from them.
// Runs on Node 22 with the standard library only; it takes no arguments
// and reads no network. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output, and the program refuses to run without it.

import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Where this program lives, resolved from its own URL so the working
// directory never matters.
const repoRoot = dirname(fileURLToPath(import.meta.url));

const outputDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outputDir) {
  throw new Error('MAKEFUN_OUTPUT_DIR is not set: it must name the directory to hand the entry in to');
}

function copyTree(sourceDir, targetDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const name of readdirSync(sourceDir)) {
    const source = join(sourceDir, name);
    const target = join(targetDir, name);
    const info = statSync(source);
    if (info.isDirectory()) {
      copyTree(source, target);
    } else if (info.isFile()) {
      copyFileSync(source, target);
    }
    // Anything else (a symlink, a socket) is left behind: the hand-in
    // holds plain files and directories only.
  }
}

function chmodFiles(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const info = statSync(path);
    if (info.isDirectory()) {
      chmodFiles(path);
    } else if (info.isFile()) {
      try {
        chmodSync(path, 0o644);
      } catch {
        // A file that cannot be chmodded keeps its mode; the hand-in
        // does not depend on it.
      }
    }
  }
}

// The output directory itself is created, never removed, and its own mode
// is never touched: only the files inside it are set to 0644.
mkdirSync(outputDir, { recursive: true });
copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

chmodFiles(join(outputDir, 'game'));
chmodFiles(join(outputDir, 'screenshots'));
try {
  chmodSync(join(outputDir, 'dossier.json'), 0o644);
} catch {
  // See above: a failed chmod is not fatal to the hand-in.
}
