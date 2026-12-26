// Renders the guides into web/tmp/guides, which the development server serves
// as guides/, so that the links in Settings work without building a release.
// `pnpm start` runs it first; run it again to see a change in docs/.

import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderGuides } from "./guides.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const to = join(root, "web/tmp/guides");
rmSync(to, { recursive: true, force: true });
renderGuides(join(root, "docs"), to);
