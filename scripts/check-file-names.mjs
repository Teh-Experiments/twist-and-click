#!/usr/bin/env node
/**
 * Fails when a frontend file breaks the naming rules in CLAUDE.md, for the
 * app (web/src/app) and the spartan/ui copies (web/libs/ui) alike:
 *
 * - every file says what it holds in its suffix (x.component.ts,
 *   x.directive.ts, x.service.ts, x.utils.ts...), and what it holds matches:
 *   a @Component lives in a .component.ts, a @Directive in a .directive.ts;
 * - one Angular class per file, and one component per folder;
 * - a component keeps its template and styles beside it, in x.component.html
 *   and x.component.scss (templateUrl / styleUrl, not inline);
 * - code files have an x.<suffix>.spec.ts beside them, and every spec is
 *   named after the file it tests; in web/libs/ui each family (a folder) has
 *   one spec for all its parts, <family>/src/<family>.spec.ts.
 *
 *   node scripts/check-file-names.mjs   (or: pnpm lint:names)
 *
 * For web/libs/ui, `pnpm helm:names` renames what the spartan CLI writes.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path/posix";

process.chdir(
  execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim(),
);

/** The suffixes each part of the frontend may use, and which need a spec. */
const AREAS = [
  {
    root: "web/src/app/",
    suffixes: [
      "component",
      "directive",
      "pipe",
      "service",
      "guard",
      "interceptor",
      "resolver",
      "validators",
      "utils",
      "routes",
      "config",
      "model",
      "imports",
    ],
    needSpec: [
      "component",
      "directive",
      "pipe",
      "service",
      "guard",
      "interceptor",
      "resolver",
      "validators",
      "utils",
      "routes",
    ],
    // Generated from api/openapi.json (pnpm api:spec).
    allowed: [/^web\/src\/app\/core\/api\/openapi\.d\.ts$/],
  },
  {
    root: "web/libs/ui/",
    suffixes: ["component", "directive", "pipe", "service", "token", "utils"],
    needSpec: [],
    allowed: [
      // Each family's public file, imported as @spartan-ng/helm/<name>, and its spec.
      /^web\/libs\/ui\/[^/]+\/src\/index\.ts$/,
      /^web\/libs\/ui\/([^/]+)\/src\/\1\.spec\.ts$/,
    ],
  },
];

const DECORATED = {
  Component: ["component"],
  Directive: ["directive"],
  Pipe: ["pipe"],
  Injectable: ["service", "guard", "interceptor", "resolver"],
};

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "web/"],
  { encoding: "utf8" },
)
  .split("\n")
  .filter((f) => f && existsSync(f));

const problems = [];
const componentDirs = new Map(); // folder -> its component file
const problem = (file, text) => problems.push(`  ${file}: ${text}`);

for (const file of files) {
  const area = AREAS.find((a) => file.startsWith(a.root));
  const family = file.match(/^web\/libs\/ui\/([^/]+)\/src\/index\.ts$/)?.[1];
  if (family && !existsSync(join(dirname(file), `${family}.spec.ts`))) {
    problem(file, `missing ${family}.spec.ts beside it`);
  }
  if (!area || area.allowed.some((re) => re.test(file))) continue;

  const name = basename(file);
  const match = name.match(/^([a-z0-9-]+)\.([a-z]+)(\.spec)?\.(ts|html|scss)$/);
  if (!match || !area.suffixes.includes(match[2])) {
    problem(
      file,
      `name it <name>.<${area.suffixes.join("|")}>.ts (kebab-case, by what it holds)`,
    );
    continue;
  }
  const [, base, suffix, spec, ext] = match;
  const dir = dirname(file);

  if (ext !== "ts" && (suffix !== "component" || spec)) {
    problem(file, `only components have .${ext} files`);
    continue;
  }
  if (spec) {
    if (!area.needSpec.length) {
      problem(file, "its tests go in the spec of its family, src/<family>.spec.ts");
    } else if (!existsSync(join(dir, `${base}.${suffix}.ts`))) {
      problem(file, `no ${base}.${suffix}.ts beside it: name a spec after the file it tests`);
    }
    continue;
  }
  if (ext !== "ts") {
    if (!existsSync(join(dir, `${base}.component.ts`))) {
      problem(file, `no ${base}.component.ts beside it`);
    }
    continue;
  }

  const source = readFileSync(file, "utf8");
  const decorators = [
    ...source.matchAll(/^@(Component|Directive|Pipe|Injectable)\(/gm),
  ].map((m) => m[1]);
  if (decorators.length > 1) {
    problem(file, `${decorators.length} Angular classes: one per file`);
  }
  for (const decorator of new Set(decorators)) {
    if (!DECORATED[decorator].includes(suffix)) {
      problem(
        file,
        `holds a @${decorator}: name it ${base}.${DECORATED[decorator][0]}.ts`,
      );
    }
  }
  if (suffix === "component") {
    if (componentDirs.has(dir)) {
      problem(file, `shares its folder with ${componentDirs.get(dir)}: give it a folder of its own`);
    }
    componentDirs.set(dir, name);
    for (const [key, ext] of [
      ["templateUrl", "html"],
      ["styleUrl", "scss"],
    ]) {
      const want = `${base}.component.${ext}`;
      if (!source.includes(`${key}: './${want}'`)) {
        problem(file, `use ${key}: './${want}'`);
      }
      if (!existsSync(join(dir, want))) problem(file, `missing ${want}`);
    }
  }
  if (
    area.needSpec.includes(suffix) &&
    !existsSync(join(dir, `${base}.${suffix}.spec.ts`))
  ) {
    problem(file, `missing ${base}.${suffix}.spec.ts`);
  }
}

if (problems.length) {
  console.error(
    "Frontend files that break the naming rules (see CLAUDE.md, Frontend files):",
  );
  console.error(problems.join("\n"));
  process.exit(1);
}
