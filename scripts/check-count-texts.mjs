#!/usr/bin/env node
/**
 * Fails when a text of the web app could say "1 classes":
 *
 * - a text that counts has its two forms, x.one and x.other, in every file
 *   of web/public/i18n/;
 * - the code picks between them, with countKey('x', n) from
 *   shared/labels.utils.ts or with both keys in sight, and never uses one
 *   form for every number;
 * - the French x.one writes no "1": it is for 0 too ("0 élève");
 * - a Spanish or French text with only one form has no {{n}} right before a
 *   word in the plural ("{{n}} inscritos"), unless its number can't be 1.
 *
 * It can't tell every new text with a number that needs two forms: that is for
 * whoever writes it.
 *
 *   node scripts/check-count-texts.mjs   (or: pnpm lint:counts)
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

process.chdir(
  execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim(),
);

const git = (...paths) =>
  execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", ...paths],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);

function flatten(node, path = "") {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[path + key, value]]
      : flatten(value, `${path}${key}.`),
  );
}

const languages = git("web/public/i18n/*.json").map((file) => [
  file.replace(/^.*\/|\.json$/g, ""),
  new Map(flatten(JSON.parse(readFileSync(file, "utf8")))),
]);
const problems = [];

/** Keys with two forms, without their ending. */
const counted = new Set();
for (const [language, texts] of languages) {
  for (const key of texts.keys()) {
    const [, base, form] = key.match(/^(.*)\.(one|other)$/) ?? [];
    if (!base) continue;
    if (language === "fr" && form === "one" && /\b1\b/.test(texts.get(key)))
      problems.push(
        `fr.json: ${key} is for 0 too: write its number as in ${base}.other`,
      );
    const pair = `${base}.${form === "one" ? "other" : "one"}`;
    if (texts.has(pair)) counted.add(base);
    else if (/\{\{/.test(texts.get(key)))
      problems.push(`${language}.json: ${key} has no ${pair}`);
  }
}

/** Texts whose number is never 1, or that have a key of their own for 1. */
const NEVER_ONE = new Set([
  // xOne or oneX says it for 1.
  "dashboard.absences",
  "dashboard.openSpotsCount",
  "recoveries.soonMany",
  "settings.weeks",
  "spots.open",
  // Over a limit of at least one, or a choice of 30 days or more.
  "enrolments.overCapacity",
  "termChange.enrol.over",
  "waitlist.over",
  "settings.recaps.daysOption",
  // From three missed classes, or among several dates.
  "drifting.reasons.missed_row",
  "session.lowest",
  "session.position",
  // A goal for a term or for the whole school.
  "challenges.how",
  "wrapUp.goal",
  "wrapUp.goalReached",
]);
const PLURAL = {
  es: /\{\{\s*n\s*\}\} (?!más\b)\p{Ll}+s(?!\p{L})/u,
  fr: /\{\{\s*n\s*\}\} (?!(plus|sans|dans|hors|cours)(?!\p{L}))\p{Ll}+[sx](?!\p{L})/u,
};
for (const [language, texts] of languages)
  for (const [key, text] of texts)
    if (
      PLURAL[language]?.test(text) &&
      !NEVER_ONE.has(key) &&
      !counted.has(key.replace(/\.(one|other)$/, ""))
    )
      problems.push(
        `${language}.json: ${key} says "1 …s": give it x.one and x.other`,
      );

const keys = [...languages[0][1].keys()];
/** Is this the start of keys that all have two forms? */
const startsCounted = (start) => {
  if (!start.endsWith(".")) return false;
  const under = keys.filter((key) => key.startsWith(start));
  return (
    under.length > 0 &&
    under.every((key) => counted.has(key.replace(/\.(one|other)$/, "")))
  );
};

const code = git("web/src/app/*.ts", "web/src/app/*.html").filter(
  (file) => !/\.spec\.ts$/.test(file),
);
for (const file of code) {
  const source = readFileSync(file, "utf8");
  const line = (index) => source.slice(0, index).split("\n").length;
  // countKey(key + 'Emailed', n): every key of the file that has such a text needs its two forms.
  for (const { 1: end, index } of source.matchAll(
    /countKey\(\s*[\w.]+\s*\+\s*'(\w+)'\s*,/g,
  ))
    for (const { 1: start } of source.matchAll(/'([\w.]+)'/g)) {
      const key = start + end;
      if (languages[0][1].has(key) && !source.includes(`'${key}'`))
        problems.push(`${file}:${line(index)}: ${key} has only one form`);
    }
  for (const { 0: quoted, 1: key, index } of source.matchAll(/'([\w.]+)'/g)) {
    const [, base, form] = key.match(/^(.*)\.(one|other)$/) ?? [];
    const before = source.slice(Math.max(0, index - 200), index);
    const after = source.slice(index + quoted.length).slice(0, 200);
    const other = form === "one" ? "other" : "one";
    const wrong =
      // An ending for every number; the other one is a few words away in n === 1 ? 'x.one' : 'x.other'.
      ((base === "" || counted.has(base)) &&
        !`${before}${after}`.includes(`'${base}.${other}'`)) ||
      // No ending at all, on its way to be translated.
      (counted.has(key) &&
        (/^\s*\|\s*translate/.test(after) || /instant\(\s*$/.test(before))) ||
      // The start of a key: 'session.missingHint.' + role.
      (startsCounted(key) && !/countKey\(\s*$/.test(before));
    if (wrong) {
      problems.push(
        `${file}:${line(index)}: ${quoted} has two forms, for one and for more: use countKey()`,
      );
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} places could say "1 classes".`);
  process.exit(1);
}
console.log(
  `Count texts: ${counted.size} with two forms, in ${languages.length} languages.`,
);
