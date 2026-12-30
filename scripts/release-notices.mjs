// Writes THIRD-PARTY-NOTICES.txt for the release: the licences of every
// open-source package the release ships. The Angular build lists the web
// app's scripts (web/dist/web/3rdpartylicenses.txt) but not its fonts and
// styles, which are added here; Composer's installed.json lists the API's,
// whose licence files are copied in full.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LINE = "-".repeat(80);
const LICENCE_FILE = /^(licen[cs]e|copying)(\.(md|txt))?$/i;

/** The licence text a Composer package ships, or "" when it has none. */
function licenceText(dir) {
  if (!existsSync(dir)) return "";
  const file = readdirSync(dir).find((name) => LICENCE_FILE.test(name));
  return file ? readFileSync(join(dir, file), "utf8").trim() : "";
}

/** Packages the web app bundles through its CSS, which Angular's list leaves out. */
const STYLES = /^(@fontsource(-variable)?\/.+|tailwindcss|tw-animate-css)$/;

/** The fonts and styles in the web app, with their licence texts. */
export function styleNotices(webDir) {
  const { dependencies, devDependencies } = JSON.parse(
    readFileSync(join(webDir, "package.json"), "utf8"),
  );
  return Object.keys({ ...dependencies, ...devDependencies })
    .filter((name) => STYLES.test(name))
    .sort()
    .map((name) => {
      const dir = join(webDir, "node_modules", name);
      const text = licenceText(dir);
      // The fonts' licence only lets them be passed on with its text.
      if (!text) throw new Error(`No licence file in ${name}.`);
      const { version, license } = JSON.parse(
        readFileSync(join(dir, "package.json"), "utf8"),
      );
      return [
        LINE,
        `Package: ${name} ${version}`,
        `License: ${license}`,
        "",
        text,
      ].join("\n");
    })
    .join("\n\n");
}

/** Composer packages in the release, with their licence texts. */
export function composerNotices(apiDir) {
  const installed = JSON.parse(
    readFileSync(join(apiDir, "vendor/composer/installed.json"), "utf8"),
  );
  const packages = installed.packages ?? installed;
  return packages
    .map((p) => {
      const dir = join(apiDir, "vendor/composer", p["install-path"] ?? "");
      const text = licenceText(dir);
      return [
        LINE,
        `Package: ${p.name} ${p.version}`,
        `License: ${(p.license ?? []).join(" OR ") || "see the package"}`,
        "",
        text || "(no licence file in the package)",
      ].join("\n");
    })
    .join("\n\n");
}

/** The fonts of the skins in the release, with the licences beside them. */
export function skinNotices(apiDir) {
  const skins = join(apiDir, "resources/skins");
  if (!existsSync(skins)) return "(none)";
  const fonts = (skin) => join(skins, skin, "fonts");
  return readdirSync(skins)
    .filter((skin) => existsSync(fonts(skin)))
    .flatMap((skin) =>
      readdirSync(fonts(skin))
        .filter((name) => name.endsWith(".txt"))
        .map((name) =>
          [
            LINE,
            `Skin: ${skin} (${name})`,
            "",
            readFileSync(join(fonts(skin), name), "utf8").trim(),
          ].join("\n"),
        ),
    )
    .join("\n\n");
}

export function writeNotices(stage, webDir, apiDir) {
  const angularNotices = join(webDir, "dist/web/3rdpartylicenses.txt");
  if (!existsSync(angularNotices))
    throw new Error(
      "The Angular build left no list of its packages' licences.",
    );
  const parts = [
    "Twist and Click includes the open-source packages listed below, each under",
    "its own licence. The licence of Twist and Click itself is in LICENSE.",
    "Mediabunny (Mozilla Public License 2.0) is included as published; its source",
    "code is at https://github.com/Vanilagy/mediabunny and on npm.",
    "",
    "=".repeat(80),
    "Web app (Angular build)",
    "=".repeat(80),
    readFileSync(angularNotices, "utf8").trim(),
    LINE,
    "Package: spartan/ui (components in web/libs/ui)",
    "License: MIT",
    "",
    readFileSync(
      new URL("../web/libs/spartan-ui-LICENSE.txt", import.meta.url),
      "utf8",
    ).trim(),
    "",
    "=".repeat(80),
    "Web app (fonts and styles)",
    "=".repeat(80),
    styleNotices(webDir),
    "",
    "=".repeat(80),
    "API (PHP packages installed by Composer)",
    "=".repeat(80),
    composerNotices(apiDir),
    "",
    "=".repeat(80),
    "Fonts of the skins (api/resources/skins)",
    "=".repeat(80),
    skinNotices(apiDir),
  ];
  writeFileSync(
    join(stage, "THIRD-PARTY-NOTICES.txt"),
    parts.join("\n") + "\n",
  );
}
