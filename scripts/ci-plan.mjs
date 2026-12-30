#!/usr/bin/env node
/**
 * Decides which CI jobs a change needs, so a pull request doesn't spend
 * GitHub minutes on checks it cannot affect (.github/workflows/ci.yml).
 *
 *   pull request   the jobs for the files it changes
 *   push to main   nothing when a pull request already passed with exactly
 *                  this code; otherwise the jobs for the files it changes
 *   every night    the audit, and when main moved since the last good night,
 *                  the databases, the zip test and the demo's container that
 *                  pull requests skip
 *   by hand        everything
 *
 * When in doubt (a file no rule knows, GitHub not answering) it runs more,
 * never less. Try it on some paths: node scripts/ci-plan.mjs web/src/main.ts
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Every pull request with API changes: the oldest and the newest PHP, SQLite
// and MySQL. The browser tests (e2e) run on MariaDB 10.6.
const USUAL = [
  { php: "8.3", db: "sqlite" },
  { php: "latest", db: "mysql" },
];
// At night, and at once when a migration or the API's packages change.
const REST = [
  { php: "8.3", db: "mariadb" },
  { php: "latest", db: "mariadb-10.11" },
];

const NOTHING = {
  api: [],
  web: false,
  zip: false,
  demo: false,
  e2e: false,
  audit: false,
};
const EVERYTHING = {
  api: [...USUAL, ...REST],
  web: true,
  zip: true,
  demo: true,
  e2e: true,
  audit: true,
};

const PACKAGES = /^(package\.json|web\/package\.json|pnpm-.*\.yaml)$/;
const COMPOSER = /^api\/composer\.(json|lock)$/;

const RULES = {
  // The API tests also read the release's .htaccess, the design tokens, and the
  // web app's texts, icons and limits, which must be the API's own (CopiedListsTest).
  api: [
    /^api\//,
    /^release\//,
    /^web\/public\//,
    /^web\/src\/styles\/tokens\.css$/,
    /^web\/src\/app\/.*(?<!\.spec)\.ts$/,
  ],
  databases: [/^api\/database\/migrations\//, COMPOSER],
  web: [/^web\//, /^api\/openapi\.json$/, /^scripts\/check-/, PACKAGES],
  e2e: [
    /^api\/(?!tests\/)/,
    /^web\/(?!.*\.spec\.ts$)/,
    /^e2e\//,
    /^release\//,
    PACKAGES,
  ],
  zip: [
    /^release\//,
    /^docs\//,
    /^scripts\/(?!check-|test-demo)/,
    /^(LICENSE|minisign\.pub)$/,
    /^api\/(bootstrap|config|public|routes)\//,
    /^api\/(?!openapi\.json$)[^/]+$/,
    /^web\/[^/]+$/,
    PACKAGES,
  ],
  demo: [/^docker\//, /^\.dockerignore$/, /^scripts\/test-demo\.sh$/],
  audit: [COMPOSER, PACKAGES],
};
// Changes to CI itself run everything; these files need no check at all.
const CI = /^(\.github\/workflows\/ci\.yml|scripts\/ci-plan\.mjs)$/;
const NO_CHECKS =
  /^([^/]+\.md|\.github\/(?!workflows\/ci\.yml$).*|\.gitignore|renovate\.json)$/;

/** The jobs a change to these files needs. */
export function planFor(files) {
  const hits = (rules) => files.some((f) => rules.some((r) => r.test(f)));
  const known = [NO_CHECKS, ...Object.values(RULES).flat()];
  if (files.some((f) => CI.test(f) || !known.some((r) => r.test(f)))) {
    return EVERYTHING;
  }
  return {
    api: hits(RULES.api)
      ? [...USUAL, ...(hits(RULES.databases) ? REST : [])]
      : [],
    web: hits(RULES.web),
    zip: hits(RULES.zip),
    demo: hits(RULES.demo),
    e2e: hits(RULES.e2e),
    audit: hits(RULES.audit),
  };
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const changed = (from, to) =>
  git(
    "-c",
    "core.quotePath=false",
    "diff",
    "--name-only",
    "--no-renames",
    from,
    to,
  )
    .split("\n")
    .filter(Boolean);

async function github(path) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GH_TOKEN } = process.env;
  const answer = await fetch(
    `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`,
    {
      headers: {
        authorization: `Bearer ${GH_TOKEN}`,
        accept: "application/vnd.github+json",
      },
    },
  );
  if (!answer.ok)
    throw new Error(`GitHub answered ${answer.status} for ${path}`);
  return answer.json();
}

/** The merged pull request whose passing run tested exactly this code. */
async function testedIn(sha) {
  const tree = git("rev-parse", `${sha}^{tree}`);
  for (const pr of await github(`commits/${sha}/pulls`)) {
    const head = pr.head.sha;
    if ((await github(`git/commits/${head}`)).tree.sha !== tree) continue;
    const runs = await github(
      `actions/workflows/ci.yml/runs?head_sha=${head}&event=pull_request&status=success&per_page=1`,
    );
    if (runs.workflow_runs.length > 0) return pr.number;
  }
  return null;
}

async function pushPlan(sha, before) {
  try {
    const pr = await testedIn(sha);
    if (pr)
      return [
        NOTHING,
        `pull request #${pr} already passed with exactly this code`,
      ];
  } catch (error) {
    console.log(`Could not look for the pull request: ${error.message}`);
  }
  try {
    return [planFor(changed(before, sha)), "the files this push changes"];
  } catch {
    return [EVERYTHING, "the previous commit is not known"];
  }
}

async function nightPlan(sha) {
  const audit = { ...NOTHING, audit: true };
  const last = await github(
    "actions/workflows/ci.yml/runs?event=schedule&status=success&per_page=1",
  ).catch(() => ({ workflow_runs: [] }));
  if (last.workflow_runs[0]?.head_sha === sha) {
    return [audit, "nothing new on main since the last good night"];
  }
  return [{ ...audit, api: REST, zip: true, demo: true }, "what pull requests skip"];
}

async function plan() {
  const files = process.argv.slice(2);
  if (files.length > 0) return [planFor(files), "the paths given"];
  const {
    GITHUB_EVENT_NAME: event,
    GITHUB_EVENT_PATH,
    GITHUB_SHA: sha,
  } = process.env;
  // For a pull request, HEAD is its merge into main: the first parent is main.
  if (event === "pull_request") {
    return [
      planFor(changed("HEAD^1", "HEAD")),
      "the files this pull request changes",
    ];
  }
  if (event === "push") {
    return pushPlan(
      sha,
      JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8")).before,
    );
  }
  if (event === "schedule") return nightPlan(sha);
  return [EVERYTHING, "started by hand"];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [jobs, why] = await plan();
  const lines = Object.entries(jobs).map(
    ([job, value]) => `${job}=${JSON.stringify(value)}`,
  );
  console.log([`Because of ${why}:`, ...lines].join("\n"));
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, lines.join("\n") + "\n");
}
