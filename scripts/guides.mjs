// The guides as web pages: readable on the school's site (Settings links to
// them) and straight from the release zip. build-release.mjs puts them in the
// zip, dev-guides.mjs in the local web app.

import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { Marked } from "marked";

/**
 * docs/<lang>/<name>.md -> <to>/<lang>/<name>.html. Returns one entry per guide,
 * with its address from the folder that holds guides/.
 */
export function renderGuides(from, to) {
  const slug = (text) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/<[^>]+>/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const md = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        return `<h${depth} id="${slug(html)}">${html}</h${depth}>\n`;
      },
    },
    // The guides link to each other as .md, which is what GitHub shows.
    walkTokens(token) {
      if (token.type === "link")
        token.href = token.href.replace(/^([\w-]+)\.md(?=#|$)/, "$1.html");
    },
  });
  const index = [];
  for (const lang of readdirSync(from).filter((d) =>
    statSync(join(from, d)).isDirectory(),
  )) {
    mkdirSync(join(to, lang), { recursive: true });
    for (const file of readdirSync(join(from, lang)).filter((f) =>
      f.endsWith(".md"),
    )) {
      const source = readFileSync(join(from, lang, file), "utf8");
      const title = source.match(/^# (.+)$/m)?.[1] ?? file;
      const name = file.replace(/\.md$/, ".html");
      writeFileSync(join(to, lang, name), page(lang, title, md.parse(source)));
      index.push({ lang, title, href: `guides/${lang}/${name}` });
    }
  }
  return index;
}

/** A plain page around some HTML. */
export function page(lang, title, body) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body { font: 16px/1.6 system-ui, sans-serif; color: #1d1b20; max-width: 760px; margin: 0 auto; padding: 24px 20px 64px; }
  h1 { line-height: 1.2; }
  h2 { margin-top: 2.2em; padding-top: 0.6em; border-top: 1px solid #ddd; }
  code { background: #f3f0f5; padding: 1px 5px; border-radius: 4px; font-size: 0.92em; }
  pre { background: #f3f0f5; padding: 12px 16px; border-radius: 8px; overflow-x: auto; }
  pre code { padding: 0; }
  blockquote { margin: 1em 0; padding: 8px 16px; border-left: 4px solid #6750a4; background: #f7f2fa; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #ddd; padding: 6px 10px; text-align: left; vertical-align: top; }
  a { color: #6750a4; }
</style>
</head>
<body>
${body}
</body>
</html>
`;
}
