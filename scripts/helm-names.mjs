#!/usr/bin/env node
/**
 * Renames the spartan/ui files in web/libs/ui to the frontend's file names,
 * so code from the spartan CLI looks like the rest of the app:
 *
 *   hlm-checkbox.ts (a @Component)  ->  hlm-checkbox/hlm-checkbox.component.ts
 *                                       + .component.html (its template)
 *                                       + .component.scss
 *   hlm-badge.ts (a @Directive)     ->  hlm-badge.directive.ts
 *   hlm-x.ts (a @Pipe)              ->  hlm-x.pipe.ts
 *   hlm-x.ts (an @Injectable)       ->  hlm-x.service.ts
 *   hlm-x-token.ts / hlm-x.token.ts ->  hlm-x.token.ts
 *   anything else                   ->  hlm-x.utils.ts
 *
 * and rewrites the relative imports inside web/libs/ui to match. Run it after
 * `npx @spartan-ng/cli ui <name>` adds or updates a component:
 *
 *   node scripts/helm-names.mjs   (or: pnpm helm:names)
 *
 * A file that holds more than one Angular class is not renamed: split it by
 * hand (one class per file), then run this again. When the CLI writes a new
 * copy of a file that was already renamed, the script stops and names both:
 * move the changes into the renamed file and delete the new copy.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
// posix paths: they are also the import paths written into the files.
import { basename, dirname, join, normalize, relative } from "node:path/posix";

process.chdir(
  execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim(),
);

const LIBS = "web/libs/ui";
const NAMED =
  /\.(component|directive|pipe|service|token|utils|config|model)\.ts$/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const all = walk(LIBS).filter((f) => f.endsWith(".ts"));
const pending = all.filter(
  (f) => /\/src\/lib\//.test(f) && !NAMED.test(basename(f)),
);

/** What a file holds, from its decorators. */
function kindOf(file, source) {
  const decorators = [
    ...source.matchAll(/^@(Component|Directive|Pipe|Injectable)\(/gm),
  ];
  if (decorators.length > 1) {
    return { error: `${file} holds ${decorators.length} Angular classes` };
  }
  const decorator = decorators[0]?.[1];
  if (decorator === "Component") return { kind: "component" };
  if (decorator === "Directive") return { kind: "directive" };
  if (decorator === "Pipe") return { kind: "pipe" };
  if (decorator === "Injectable") return { kind: "service" };
  if (/[.-]token\.ts$/.test(file)) return { kind: "token" };
  return { kind: "utils" };
}

const moves = new Map(); // old path -> new path (both without ".ts")
const errors = [];
const work = [];

for (const file of pending) {
  const source = readFileSync(file, "utf8");
  const { kind, error } = kindOf(file, source);
  if (error) {
    errors.push(`${error}: split it into one file per class first.`);
    continue;
  }
  const base = basename(file, ".ts").replace(/[.-]token$/, "");
  const dir = dirname(file);
  const target =
    kind === "component"
      ? join(dir, base, `${base}.component.ts`)
      : join(dir, `${base}.${kind}.ts`);
  if (existsSync(target)) {
    errors.push(
      `${file} is a new copy of ${target}: move its changes there and delete it.`,
    );
    continue;
  }
  moves.set(file.slice(0, -3), target.slice(0, -3));
  work.push({ file, target, kind, source });
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
if (!work.length) {
  console.log("web/libs/ui already follows the file names.");
  process.exit(0);
}

/** Moves an inline template into the component's .html file. */
function extractTemplate(source, target) {
  const match = source.match(/^( *)template:\s*(`([^`]*)`|'([^']*)'),?\n/m);
  if (!match) throw new Error(`${target}: no inline template found`);
  const html = dedent(match[3] ?? match[4]);
  const name = basename(target, ".ts");
  writeFileSync(target.replace(/\.ts$/, ".html"), html);
  writeFileSync(target.replace(/\.ts$/, ".scss"), "");
  const indent = match[1];
  return source.replace(
    match[0],
    `${indent}templateUrl: './${name}.html',\n${indent}styleUrl: './${name}.scss',\n`,
  );
}

function dedent(text) {
  const lines = text.replace(/^\n/, "").trimEnd().split("\n");
  const indents = lines
    .filter((l) => l.trim())
    .map((l) => l.match(/^ */)[0].length);
  const cut = Math.min(...indents);
  return `${lines.map((l) => l.slice(cut)).join("\n").trim()}\n`;
}

for (const { file, target, kind, source } of work) {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    file,
    kind === "component" ? extractTemplate(source, target) : source,
  );
  renameSync(file, target);
}

/** The new path of a file, old or new, without ".ts". */
const moved = (path) => moves.get(path) ?? path;
const oldPathOf = new Map(
  [...moves].map(([from, to]) => [to, from]), // new -> old
);

// Rewrite relative imports (and re-exports) inside web/libs/ui.
for (const file of walk(LIBS).filter((f) => f.endsWith(".ts"))) {
  const here = file.slice(0, -3);
  const oldDir = dirname(oldPathOf.get(here) ?? here);
  const newDir = dirname(here);
  const source = readFileSync(file, "utf8");
  const next = source.replace(
    /(from\s+|import\()(['"])(\.\.?\/[^'"]+)\2/g,
    (all, lead, quote, spec) => {
      const target = moved(normalize(join(oldDir, spec)));
      let path = relative(newDir, target);
      if (!path.startsWith(".")) path = `./${path}`;
      return `${lead}${quote}${path}${quote}`;
    },
  );
  if (next !== source) writeFileSync(file, next);
}

console.log(`Renamed ${work.length} files in web/libs/ui:`);
for (const { file, target } of work) console.log(`  ${file} -> ${target}`);
console.log(
  "Run `pnpm exec prettier --write web/libs/ui` and `pnpm --filter web exec ng build`.",
);
