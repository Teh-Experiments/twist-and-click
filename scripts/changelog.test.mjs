import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { changelogNotes, notesSummary } from "./changelog.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const changelog = join(root, "CHANGELOG.md");

test("the notice says what the first paragraph says, on one line", () => {
  assert.equal(
    notesSummary("Faster calendar\nand new badges.\n\n- **Calendar.** ..."),
    "Faster calendar and new badges.",
  );
});

test("notes the app could not show stop the build", () => {
  assert.throws(() => notesSummary("- **Calendar.** Faster."), /a list/);
  assert.throws(() => notesSummary("A **faster** calendar."), /Markdown/);
  assert.throws(() => notesSummary("a".repeat(501)), /501 characters/);
});

test("the next version and the current one have a summary", () => {
  const { version } = JSON.parse(readFileSync(join(root, "package.json")));
  for (const section of ["Unreleased", version]) {
    const notes = changelogNotes(changelog, section);
    // Right after a release there is nothing to say of the next one yet.
    if (section === version || notes) assert.ok(notesSummary(notes));
  }
});
