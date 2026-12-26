// Release notes come from CHANGELOG.md, reviewed in a commit like any code,
// never from a commit message: every school sees them in Settings > System.
//
//   ## 1.1.0 - 2027-01-15        (also "## [1.1.0]")
//
//   The version in a sentence or two, for the "new version" notice.
//
//   - What changed, in words a school understands.

import { readFileSync } from "node:fs";

/** The text under the version's heading, or null when there is none. */
export function changelogNotes(path, version) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  const lines = text.split(/\r?\n/);
  const heading = new RegExp(
    `^##\\s+\\[?${version.replace(/\./g, "\\.")}\\]?(\\s|$)`,
  );
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  const notes = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
  return notes || null;
}

/** What the notice holds (App\Support\System\UpdateCheck cuts the rest). */
const SUMMARY_LENGTH = 500;

/**
 * The paragraph the notes start with, which is what the app shows of them. It
 * shows it as it is, so with Markdown in it, or too long, this throws.
 */
export function notesSummary(notes) {
  const first = notes.split(/\r?\n\s*\r?\n/)[0].replace(/\s+/g, " ");
  const problem = /^([-*#>]|\d+\.)\s/.test(first)
    ? "start with a list instead of a paragraph that sums the version up"
    : /[*`[\]]|https?:/.test(first)
      ? "have Markdown or a link in their first paragraph, shown as plain text"
      : first.length > SUMMARY_LENGTH
        ? `start with a paragraph of ${first.length} characters (${SUMMARY_LENGTH} at most)`
        : "";
  if (problem) throw new Error(`The notes in CHANGELOG.md ${problem}.`);
  return first;
}
