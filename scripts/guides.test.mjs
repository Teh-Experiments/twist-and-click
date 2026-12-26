import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { renderGuides } from "./guides.mjs";

const docs = join(dirname(fileURLToPath(import.meta.url)), "../docs");
const out = mkdtempSync(join(tmpdir(), "guides-"));
after(() => rmSync(out, { recursive: true }));

/** The files a guide links to, without the web addresses and the places in the same page. */
const links = (text, pattern) =>
  [...text.matchAll(pattern)]
    .map((m) => m[1].split("#")[0])
    .filter((href) => href && !/^[a-z]+:/.test(href));

test("the guides link to each other on GitHub and in the app", () => {
  for (const { lang } of renderGuides(docs, out)) {
    for (const [folder, pattern] of [
      [join(docs, lang), /\]\(([^)\s]+)\)/g],
      [join(out, lang), /<a href="([^"]+)"/g],
    ]) {
      for (const file of readdirSync(folder)) {
        const found = links(readFileSync(join(folder, file), "utf8"), pattern);
        for (const href of found)
          assert.ok(
            existsSync(join(folder, href)),
            `${folder}/${file}: ${href}`,
          );
      }
    }
  }
});
