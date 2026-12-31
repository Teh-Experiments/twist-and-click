import assert from "node:assert/strict";
import { test } from "node:test";
import { planFor } from "./ci-plan.mjs";

/** The jobs that would run, and on how many databases the API's tests. */
const jobs = (...files) => {
  const { api, ...others } = planFor(files);
  const names = Object.keys(others).filter((job) => others[job]);
  return [...(api.length ? [`api ${api.length}`] : []), ...names].join(", ");
};
const EVERYTHING = "api 4, web, zip, demo, e2e, audit";

for (const [file, expected] of [
  ["README.md", ""],
  [".github/workflows/release.yml", ""],
  ["docs/en/install.md", "zip"],
  ["api/tests/Feature/StatsTest.php", "api 2"],
  ["api/app/Support/Stats/Income.php", "api 2, e2e"],
  ["api/openapi.json", "api 2, web, e2e"],
  ["api/database/migrations/2027_01_01_000000_new.php", "api 4, e2e"],
  ["api/composer.lock", "api 4, zip, e2e, audit"],
  ["release/root.htaccess", "api 2, zip, e2e"],
  // Texts and limits the API's tests compare with the API's own.
  ["web/public/i18n/en.json", "api 2, web, e2e"],
  ["web/src/app/pages/student/away/away.utils.ts", "api 2, web, e2e"],
  ["web/src/styles/tokens.css", "api 2, web, e2e"],
  ["web/src/app/pages/student/away/away.utils.spec.ts", "web"],
  ["web/src/app/pages/student/away/away.component.html", "web, e2e"],
  ["web/libs/ui/button/src/index.ts", "web, e2e"],
  ["pnpm-lock.yaml", "web, zip, e2e, audit"],
  ["e2e/tests/classes.spec.ts", "e2e"],
  ["scripts/test-demo.sh", "demo"],
  // Changes to CI itself, and files no rule knows.
  [".github/workflows/ci.yml", EVERYTHING],
  ["scripts/ci-plan.mjs", EVERYTHING],
  ["something-new/file.txt", EVERYTHING],
]) {
  test(`${file} runs ${expected || "nothing"}`, () => {
    assert.equal(jobs(file), expected);
  });
}

test("a change to several files runs the jobs of each", () => {
  assert.equal(jobs("docs/en/install.md", "e2e/tests/classes.spec.ts"), "zip, e2e");
});
