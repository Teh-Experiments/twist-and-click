// Signs and publishes a release that the Release workflow left as a draft.
// Runs on the maintainer's computer, the only place the signing key exists:
// a stolen GitHub token or a poisoned CI step can make a draft, but cannot
// make schools see a "new version" notice or trust a zip.
//
//   node scripts/publish-release.mjs v1.1.0
//
// Needs the GitHub CLI (gh, logged in) and minisign on the PATH, and the
// secret key made once with
//   minisign -G -E -p minisign.pub -s ~/.minisign/twist-and-click.key
// (-E makes the Ed25519 key the app checks with; commit minisign.pub at the
// repository root; keep the .key file and its password off this repository
// and off GitHub).
//
// Environment:
//   MINISIGN_KEY      the secret key file (default ~/.minisign/twist-and-click.key)
//   UPDATE_FEED_REPO  public repository (owner/name) that gets latest.json for
//                     the "new version" notice; skipped when empty

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { releaseKeyProblem } from "./release-key.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? "")) {
  console.error("Usage: node scripts/publish-release.mjs v1.1.0");
  process.exit(1);
}
const version = tag.slice(1);
const key =
  process.env.MINISIGN_KEY || join(homedir(), ".minisign/twist-and-click.key");
const publicKey = join(root, "minisign.pub");
for (const [file, hint] of [
  [key, "make it with: minisign -G -E -p minisign.pub -s " + key],
  [publicKey, "commit the public key made with the secret one"],
]) {
  if (!existsSync(file)) {
    console.error(`Missing ${file}: ${hint}`);
    process.exit(1);
  }
}
const keyProblem = releaseKeyProblem(
  readFileSync(publicKey, "utf8"),
  "minisign.pub",
);
if (keyProblem) {
  console.error(keyProblem);
  process.exit(1);
}

const run = (cmd, args) => {
  console.log(`> ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
};
const sha256 = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

// 1. The draft's files, checked against each other.
const dir = join(root, "build", `publish-${tag}`);
mkdirSync(dir, { recursive: true });
run("gh", ["release", "download", tag, "--dir", dir, "--clobber"]);
const zip = join(dir, `twist-and-click-${version}.zip`);
const latest = join(dir, "latest.json");
const feed = JSON.parse(readFileSync(latest, "utf8"));
const listed = readFileSync(`${zip}.sha256`, "utf8").split(/\s+/)[0];
if (
  feed.version !== version ||
  feed.sha256 !== sha256(zip) ||
  listed !== feed.sha256
) {
  console.error("The draft's zip, checksum and latest.json do not match.");
  process.exit(1);
}
console.log(
  `\nTwist and Click ${version}, notes schools will read:\n\n${feed.notes ?? "(none)"}\n`,
);

// 2. Sign (minisign asks for the key's password) and check with the public key.
run("minisign", [
  "-S",
  "-s",
  key,
  "-t",
  `twist-and-click ${version}`,
  "-m",
  zip,
  latest,
]);
for (const file of [zip, latest]) {
  run("minisign", ["-V", "-p", publicKey, "-m", file]);
}

// 3. Publish.
const signatures = readdirSync(dir)
  .filter((name) => name.endsWith(".minisig"))
  .map((name) => join(dir, name));
run("gh", ["release", "upload", tag, ...signatures, "--clobber"]);
run("gh", ["release", "edit", tag, "--draft=false", "--latest"]);
const feedRepo = process.env.UPDATE_FEED_REPO;
if (feedRepo) {
  run("gh", [
    "release",
    "create",
    tag,
    latest,
    `${latest}.minisig`,
    `${zip}.sha256`,
    `${zip}.minisig`,
    "--repo",
    feedRepo,
    "--title",
    `Twist and Click ${version}`,
    "--notes",
    feed.notes ?? "",
    "--latest",
  ]);
}
console.log(`\nTwist and Click ${version} is published and signed.`);
