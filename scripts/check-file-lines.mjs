#!/usr/bin/env node
/**
 * Fails when a hand-written source file is longer than 300 lines, so big
 * files get split (into utils, services or child components) while small.
 * Not counted: tests, translations, lockfiles, docs, JSON and generated or
 * vendored code (the spartan UI copies in web/libs/ui, Laravel's own config).
 *
 *   node scripts/check-file-lines.mjs   (or: pnpm lint:lines)
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Paths below are from the repository root, wherever this is run from.
process.chdir(
  execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim(),
);

const LIMIT = 300;
const CHECKED = /\.(ts|html|scss|css|php|mjs|js)$/;
const SKIPPED = [
  /\.spec\.ts$/,
  /\.d\.ts$/,
  /^web\/src\/testing\//,
  /^api\/tests\//,
  /^api\/lang\//,
  /^web\/public\//,
  /^web\/libs\/ui\//,
  /^api\/config\//,
  /^api\/bootstrap\//,
  /^api\/public\//,
  /^docs\//,
];

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard"],
  {
    encoding: "utf8",
  },
)
  .split("\n")
  .filter((f) => CHECKED.test(f) && !SKIPPED.some((s) => s.test(f)));

const long = files
  .map((file) => {
    try {
      return { file, lines: readFileSync(file, "utf8").split("\n").length - 1 };
    } catch {
      return { file, lines: 0 }; // deleted but not yet staged
    }
  })
  .filter((f) => f.lines > LIMIT)
  .sort((a, b) => b.lines - a.lines);

if (long.length) {
  console.error(`Files over ${LIMIT} lines (split them into smaller files):`);
  for (const f of long) console.error(`  ${f.lines}  ${f.file}`);
  process.exit(1);
}
console.log(`All ${files.length} source files are within ${LIMIT} lines.`);
