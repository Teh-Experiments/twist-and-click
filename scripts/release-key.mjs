// Checks that a minisign public key is one the app can verify with: a classic
// Ed25519 key (base64 "RW...", 42 bytes starting with "Ed"), the only kind
// api/app/Support/Security/Minisign.php accepts. minisign 2.0 makes a
// post-quantum SLH-DSA key unless given -E, and installs built with one would
// never show the "new version" notice.

export const keyCommand =
  "minisign -G -E -p minisign.pub -s ~/.minisign/twist-and-click.key";

/** Why the key (a minisign.pub file or its key line) can't be used, or null. */
export function releaseKeyProblem(text) {
  const line = String(text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l !== "" && !l.startsWith("untrusted comment:"));
  const bytes = Buffer.from(line ?? "", "base64");
  if (
    bytes.length === 42 &&
    bytes.subarray(0, 2).toString("latin1") === "Ed" &&
    bytes.toString("base64") === line
  ) {
    return null;
  }
  return (
    "The key in minisign.pub or minisign-spare.pub is not an Ed25519 minisign key, which the app needs to " +
    "check updates. Make the key pair again with -E: " +
    keyCommand
  );
}
