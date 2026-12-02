// Ember Ridge GP — the hand-in program.
//
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's library. Node 22, standard library only.
//
// The output directory comes from MAKEFUN_OUTPUT_DIR and nowhere else:
// there is no ./output fallback, because the grader runs as uid 65534
// and a fallback write into the build directory bars the entry.

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  mkdirSync,
  readdirSync,
  writeFileSync,
  copyFileSync,
  chmodSync,
} from "node:fs";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR;
if (!OUTPUT_DIR) {
  throw new Error("MAKEFUN_OUTPUT_DIR is unset: refusing to write anywhere else");
}

// The gate's caps, from the competition brief.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// Copy a directory tree, file by file. Creates destination folders as
// needed and leaves the source tree untouched. Every file copied out
// is chmodded 0644 only; directory permissions are never touched, and
// the output directory itself is never chmodded at all.
function copyTree(sourceDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const sourcePath = join(sourceDir, entry.name);
    const destPath = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(sourcePath, destPath);
    } else if (entry.isFile()) {
      copyFileSync(sourcePath, destPath);
      try {
        chmodSync(destPath, 0o644);
      } catch {
        // A file we cannot chmod still counts as copied; the grader
        // reads it either way.
      }
    } else {
      throw new Error(`refusing to copy non-regular entry: ${sourcePath}`);
    }
  }
}

function main() {
  // Make the output directory (recursive only — never delete it).
  mkdirSync(OUTPUT_DIR, { recursive: true });

  copyTree(join(REPO_ROOT, "game"), join(OUTPUT_DIR, "game"));
  copyTree(join(REPO_ROOT, "screenshots"), join(OUTPUT_DIR, "screenshots"));

  let dossier;
  try {
    dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`dossier refused: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }

  const dossierPath = join(OUTPUT_DIR, "dossier.json");
  writeFileSync(dossierPath, dossier);
  try {
    chmodSync(dossierPath, 0o644);
  } catch {
    // See above: the write already landed.
  }

  console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
}

main();
