// Builds the release zip that a school uploads to its hosting.
//
//   pnpm run release
//
// Needs Node, pnpm, PHP and Composer on the machine that builds the release (not on
// the school's hosting). Output, in build/:
//   twist-and-click-<version>.zip         the release
//   twist-and-click-<version>.zip.sha256  its checksum, to check a download
//   latest.json                         {version, notes, php, sha256}: the file the
//                                       app reads to say a new version is out
//                                       (notes from the paragraph that the
//                                       version's section of CHANGELOG.md starts
//                                       with, php from api/composer.json: a server
//                                       with an older one is told so)
//   notes.md                            the whole section, for the GitHub release
//
// Signing happens afterwards, on the maintainer's computer, with
// scripts/publish-release.mjs: the signing key never reaches CI.
//
// Zip layout (its contents go in the website's root folder):
//   index.html, *.js, *.css          the compiled Angular app
//   .htaccess                        Apache rules: /api -> Laravel, the rest -> Angular
//   index.php                        serves index.html with <base href> set to the
//                                    folder it is in (root or subfolder)
//   api/                             Laravel with its vendor folder, closed to direct access
//   api/VERSION                      the version shown in Settings > System
//   api/MIGRATIONS                   the names of this version's migrations, so that after
//                                    going back to it the app ignores a later one's
//   api/UPDATE_URL                   where the app checks for new versions
//                                    (UPDATE_URL environment variable)
//   api/DOWNLOAD_URL                 the link shown with the "new version" notice
//                                    (DOWNLOAD_URL environment variable)
//   api/SOURCE_URL                   the "Source code" link of the login page and
//                                    Settings > System (SOURCE_URL variable)
//   api/UPDATE_KEY                   public minisign keys that latest.json must be
//                                    signed with: minisign.pub at the repository
//                                    root, and minisign-spare.pub if there is one
//   (these four are always there, empty when there is nothing to say: an update
//   is extracted over the old files, so a missing one would leave the last one's)
//   guides/<language>/*.html         the guides, rendered from docs/<language>/
//   README.html                      links to the guides, for whoever opens the zip
//   LICENSE                          Twist and Click's own licence (MIT)
//   minisign.pub                     the public key releases are signed with
//   THIRD-PARTY-NOTICES.txt          licences of the open-source packages it ships
//   nginx.conf.example

import archiver from "archiver";
import { execFileSync, execSync } from "node:child_process";
import {
  cpSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { page, renderGuides } from "./guides.mjs";
import { writeNotices } from "./release-notices.mjs";
import { changelogNotes, notesSummary } from "./changelog.mjs";
import { releaseKeyProblem } from "./release-key.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
);
const buildDir = join(root, "build");
const stage = join(buildDir, "stage");
const zipPath = join(buildDir, `twist-and-click-${version}.zip`);

const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}  (${relative(root, cwd) || "."})`);
  execSync(cmd, { cwd, stdio: "inherit" });
};

// Paths inside api/ that never go into a release.
const API_EXCLUDES = [
  ".env",
  ".env.backup",
  ".phpunit.cache",
  ".phpunit.result.cache",
  "node_modules",
  "tests",
  "vendor",
  "phpunit.xml",
  "database/database.sqlite",
  "storage/logs/laravel.log",
  "VERSION",
  "MIGRATIONS",
  "UPDATE_URL",
  "DOWNLOAD_URL",
  "SOURCE_URL",
  "UPDATE_KEY",
  // Development tools' settings and data: their packages are not installed in a release.
  "config/scramble.php",
  "phpstan.neon",
  "database/factories",
  "database/seeders",
  "README.md",
  // For developers: the tests' description of the API, and a .env that opens the app without the wizard.
  "openapi.json",
  ".env.example",
];

// Only what git tracks goes in: a copy of the database or a note someone left in
// api/ must not end up at every school. Null when building without git.
function trackedInApi() {
  const git = (...args) =>
    execFileSync("git", ["ls-files", "-z", ...args, "api"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean)
      .map((file) => file.slice("api/".length));
  let files;
  try {
    files = git();
  } catch {
    files = [];
  }
  if (!files.length) {
    console.warn("Not a git checkout: every file in api/ goes in.");
    return null;
  }
  const extra = git("--others", "--exclude-standard");
  if (extra.length)
    console.warn(`Left out, not in git: ${extra.join(", ")} (in api/)`);
  const paths = new Set(files);
  for (const file of files)
    for (let dir = dirname(file); dir !== "."; dir = dirname(dir))
      paths.add(dir.split(sep).join("/"));
  return paths;
}
const tracked = trackedInApi();

function apiFilter(src) {
  const rel = relative(join(root, "api"), src).split(sep).join("/");
  if (!rel) return true;
  if (tracked && !tracked.has(rel)) return false;
  if (API_EXCLUDES.some((ex) => rel === ex || rel.startsWith(ex + "/")))
    return false;
  // Keep the storage folder structure but none of its runtime files.
  if (
    rel.startsWith("storage/") &&
    !rel.endsWith(".gitignore") &&
    !statSync(src).isDirectory()
  )
    return false;
  return true;
}

// The public half of the key releases are signed with (scripts/publish-release.mjs).
const releaseKey =
  process.env.UPDATE_PUBLIC_KEY ||
  (existsSync(join(root, "minisign.pub"))
    ? readFileSync(join(root, "minisign.pub"), "utf8")
    : null);
if (!releaseKey) {
  console.warn(
    "No minisign.pub: installs of this zip will take an unsigned latest.json.",
  );
}
// Its secret half is kept apart from the other's, for the day that one is lost:
// schools then go on seeing the notice of new versions, signed with this one.
const spareKey = existsSync(join(root, "minisign-spare.pub"))
  ? readFileSync(join(root, "minisign-spare.pub"), "utf8")
  : null;
const releaseKeys = [releaseKey, spareKey].filter(Boolean);
const keyProblem =
  (releaseKey && releaseKeyProblem(releaseKey, "minisign.pub")) ||
  (spareKey && releaseKeyProblem(spareKey, "minisign-spare.pub"));
if (keyProblem) throw new Error(keyProblem);
const notes =
  process.env.RELEASE_NOTES ||
  changelogNotes(join(root, "CHANGELOG.md"), version);
if (!notes && process.env.CI) {
  throw new Error(`CHANGELOG.md has no section for ${version}.`);
}
const summary = notes ? notesSummary(notes) : null;

console.log(`Building Twist and Click ${version}`);
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });

// 1. Angular app
run("pnpm install --frozen-lockfile", root);
run("pnpm exec ng build --configuration production", join(root, "web"));
cpSync(join(root, "web/dist/web/browser"), stage, { recursive: true });

// 2. Laravel API with production dependencies only
cpSync(join(root, "api"), join(stage, "api"), {
  recursive: true,
  filter: apiFilter,
});
run(
  "composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction --no-progress",
  join(stage, "api"),
);

// 3. Web server rules and documentation
cpSync(join(root, "release/root.htaccess"), join(stage, ".htaccess"));
cpSync(join(root, "release/index.php"), join(stage, "index.php"));
cpSync(join(root, "release/api.htaccess"), join(stage, "api/.htaccess"));
cpSync(
  join(root, "release/api-public.htaccess"),
  join(stage, "api/public/.htaccess"),
);
cpSync(
  join(root, "release/nginx.conf.example"),
  join(stage, "nginx.conf.example"),
);
writeFileSync(join(stage, "api/VERSION"), version + "\n");
writeFileSync(
  join(stage, "api/MIGRATIONS"),
  readdirSync(join(stage, "api/database/migrations"))
    .filter((file) => file.endsWith(".php"))
    .map((file) => basename(file, ".php") + "\n")
    .join(""),
);
for (const [name, value] of [
  ["UPDATE_URL", process.env.UPDATE_URL],
  ["DOWNLOAD_URL", process.env.DOWNLOAD_URL],
  ["SOURCE_URL", process.env.SOURCE_URL],
  ["UPDATE_KEY", releaseKeys.map((key) => key.trim()).join("\n")],
]) {
  writeFileSync(join(stage, "api", name), (value ?? "").trim() + "\n");
}
const guides = renderGuides(join(root, "docs"), join(stage, "guides"));
const links = guides.map(
  (g) => `<li><a href="${g.href}">${g.title}</a> (${g.lang})</li>`,
);
writeFileSync(
  join(stage, "README.html"),
  page(
    "en",
    `Twist and Click ${version}`,
    `<h1>Twist and Click ${version}</h1><ul>${links.join("")}</ul>`,
  ),
);
cpSync(join(root, "LICENSE"), join(stage, "LICENSE"));
if (releaseKey)
  writeFileSync(join(stage, "minisign.pub"), releaseKey.trim() + "\n");
writeNotices(stage, join(root, "web"), join(stage, "api"));

// 4. Zip
mkdirSync(buildDir, { recursive: true });
rmSync(zipPath, { force: true });
await new Promise((resolve, reject) => {
  const output = createWriteStream(zipPath);
  const zip = archiver("zip", { zlib: { level: 9 } });
  output.on("close", resolve);
  zip.on("error", reject);
  zip.pipe(output);
  // Hidden .htaccess files are included; git metadata (present when Composer
  // falls back to cloning a package) is not.
  zip.glob("**/*", {
    cwd: stage,
    dot: true,
    ignore: ["**/.git/**", "**/.git"],
  });
  zip.finalize();
});

// 5. Checksum and the "latest version" file
const sha256 = createHash("sha256").update(readFileSync(zipPath)).digest("hex");
writeFileSync(`${zipPath}.sha256`, `${sha256}  ${basename(zipPath)}\n`);
const composer = JSON.parse(
  readFileSync(join(root, "api/composer.json"), "utf8"),
);
writeFileSync(
  join(buildDir, "latest.json"),
  JSON.stringify(
    {
      version,
      notes: summary,
      // "8.3": the oldest PHP its packages were chosen for.
      php: composer.config.platform.php.split(".").slice(0, 2).join("."),
      sha256,
    },
    null,
    2,
  ) + "\n",
);

writeFileSync(join(buildDir, "notes.md"), (notes || "") + "\n");

console.log(`\nRelease ready: ${relative(root, zipPath)} (sha256 ${sha256})`);
