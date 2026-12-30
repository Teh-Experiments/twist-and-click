# Releases and the public demo

For whoever maintains Twist and Click. Schools do not need this: their guide is
[docs/en/install.md](en/install.md).

## Building the zip

```bash
pnpm install
pnpm release        # writes build/twist-and-click-<version>.zip
```

The version comes from the root `package.json` and is written to
`api/VERSION` in the zip. Schools update by extracting the new zip over the
old files (the zip never contains `api/.env` or `api/storage`), then a manager
clicks **Update now** in the app, which saves a copy of the database and runs
the pending migrations. So a release must only add new migrations, never
change one that has shipped. For the same reason a file that a later version
no longer has stays at every school: never count on one being gone. Write it
empty instead, as the build does with `api/UPDATE_URL` and its neighbours.

Next to the zip the build writes its SHA-256 checksum, `latest.json`
(`{version, notes, php, sha256}`) and `notes.md`; the notes come from the
version's section of `CHANGELOG.md`: `notes.md` has them all, for GitHub, and
`latest.json` only the plain paragraph they start with, which Settings > System
shows as it is (up to 500 characters, without Markdown). `php` is the oldest
version of PHP the release runs on (`config.platform` in `api/composer.json`):
a school whose server has an older one is told to change that first, instead of
being offered a download that would leave it without an app.

`UPDATE_URL` goes into `api/UPDATE_URL`: installs read that address once a day
and Settings > System says when a newer version is out (schools can turn the
check off).
`DOWNLOAD_URL` goes into `api/DOWNLOAD_URL`, `SOURCE_URL` (the public
repository) into `api/SOURCE_URL`, `minisign.pub` into `api/UPDATE_KEY` and the
zip's root, and `minisign-spare.pub`, if there is one, into `api/UPDATE_KEY` too. `SOURCE_URL` is the **Source code** link of the login page and
Settings > System; without it there is no link, unless the school sets its own
address. To see it in development, set `DANCE_SOURCE_URL` in `api/.env`.

`bash scripts/test-release.sh build/twist-and-click-<version>.zip [subfolder]`
tests a zip the way a school runs it, in Docker: Apache + PHP 8.3 + MariaDB,
pages and deep links, private files closed, the install wizard through its
API, a manager login, cache and compression headers. CI runs it every night
when main has changed, and on pull requests that touch what goes in the zip,
at the root and in a subfolder.

### Publishing a version

1. Raise `version` in the root `package.json`, add its section to
   `CHANGELOG.md` (it starts with the paragraph schools read in the app; the build stops
   without one),
   commit and push.
2. `git tag v1.1.0 && git push origin v1.1.0`.
   Don't create the tag from GitHub's Releases page: there it only exists once
   the release is published, so schools would see one with no zip and no signature.
3. Approve the **release** environment in the workflow run. The **Release**
   workflow (`.github/workflows/release.yml`) builds the zip, tests it and
   leaves a **draft** release with the zip, its checksum, `latest.json` and
   the notes.
4. On your own computer: `node scripts/publish-release.mjs v1.1.0`. It
   downloads the draft, checks the files match, signs the zip and
   `latest.json` with minisign (asking for the key's password), uploads the
   signatures and publishes the release. Only if the "new version" file
   should live in another repository, set `UPDATE_FEED_REPO` to it.

Installs built with `minisign.pub` only show the "new version" notice when
`latest.json.minisig` verifies, and they link to the `DOWNLOAD_URL` built into
the zip, never to an address from the feed. So a stolen GitHub token, a
poisoned dependency in CI or a moved action tag can at most make a draft: the
signing key never leaves your computer.

Once, before the first public release:

- Install the GitHub CLI and minisign (`winget install GitHub.cli` and
  `winget install jedisct1.minisign`), log in with `gh auth login`, then
  `minisign -G -E -p minisign.pub -s ~/.minisign/twist-and-click.key`.
  Keep the `-E`: minisign 2.0 otherwise makes a post-quantum key that the
  app's update check does not accept (its `minisign.pub` key line starts with
  `U0` instead of `RW`), and the release build and
  `scripts/publish-release.mjs` stop on one. Commit `minisign.pub`; keep the
  `.key` file and its password in your password manager's backup, never in
  the repository or GitHub.
- A spare key pair, for the day the first is lost: the same command with
  `-p minisign-spare.pub -s <somewhere else>/twist-and-click-spare.key`. Commit
  `minisign-spare.pub` and keep its `.key` away from the first one, on a USB
  stick for example. Installs accept a `latest.json` signed with either, but
  only the keys that were in the zip they have: one made after 1.0.0 does not
  help the schools that stay on it. To publish with the spare one, copy
  `minisign-spare.pub` over `minisign.pub` and set `MINISIGN_KEY` to its `.key`.
  Without a spare, losing the key means that schools must trust a new one by
  hand.
- Repository variables (Settings > Secrets and variables > Actions):
  `UPDATE_URL` (the public address of `latest.json`, e.g.
  `https://github.com/<owner>/<repository>/releases/latest/download/latest.json`,
  which works once the repository is public), `DOWNLOAD_URL` (where schools get
  the zip, e.g. `https://github.com/<owner>/<repository>/releases/latest`) and
  `SOURCE_URL` (the repository's address). No secret is needed.
- Settings > Environments: create **release** with yourself as required
  reviewer, limited to `v*` tags.
- Settings > Rules > Rulesets: a tag ruleset on `v*` that blocks creation,
  update and deletion for everyone but you (bypass list), so tags cannot be
  moved.
- Your GitHub account: a passkey or hardware key as the two-factor method.

Every workflow runs with a read-only token unless a job asks for more (only
the release draft job does), checks out without keeping credentials, and
pins actions to full commit SHAs that Renovate keeps current.

### Licence and open-source notices

Twist and Click is under the MIT licence (`LICENSE`). Each release zip carries
`LICENSE` and `THIRD-PARTY-NOTICES.txt`, built by `scripts/release-notices.mjs`
from the Angular build's licence list, the fonts and styles it bundles, every
Composer package's licence file and the licences beside the skins' fonts.

## Public demo

A demo site for schools to try the app is an ordinary install of the
release zip with one extra line in `api/.env`:

```
DANCE_DEMO_MODE=true
```

and `php artisan demo:reset --force`, run once. Then the login page offers **Try
as a manager**, **as a student** and **as a teacher**, with no password.

- **Each visitor has a copy of their own.** The reset fills an SQLite file with
  the example school (`DANCE_DEMO_SCHOOL`, or `--school=`). The first "Try as"
  button copies it for that visitor, whose browser keeps the copy's name in an
  encrypted cookie. They change what they like and nobody else sees it. PHP needs
  the `pdo_sqlite` extension; the install's own database is not touched.
- **Copies don't pile up.** One is deleted after two hours without use, and all of
  them at the nightly reset, at 4:00 school time. That needs the hosting's
  scheduled task. There can be 300 at once (`DANCE_DEMO_MAX_COPIES`), and 20 new
  ones an hour from the same address. A copy takes 1 to 2 MB and never more than 6. They are in
  `api/storage/app/private/demo`, or the folder in `DANCE_DEMO_PATH`.
- **What is closed**: uploads (skins, logo, event posters, videos), new students,
  teachers and managers, passwords and the login form, the email account, database
  copies and the server's settings. No email leaves the app.
- **The look.** The first reset saves the logo, colour, time zone, language and
  currency of the install's own school, if it has one, to
  `api/storage/app/demo-look.json` (one per example school), and every reset uses
  them. The name and skin are the example school's.

Never turn this on for a real school: nobody could log in to it.

### The demo on a server with Docker

`docker/demo/` runs the same demo in containers, for a server with Docker such
as one managed by [Coolify](https://coolify.io). It builds the release files,
loads the example school each time it starts and runs the scheduled tasks. It
needs no database server. Schools don't need any of this. In Coolify, add the repository as an application with:

- **Build Pack**: Docker Compose
- **Base Directory**: `/`
- **Docker Compose Location**: `/docker/demo/compose.yaml`
- the demo's `https://` address, as the domain of the `app` service and as the
  variable `APP_URL`

The demo can only use part of the server, so a flood of visits doesn't slow down
the other sites on it. Three variables set how much: `DEMO_CPUS` (cores, 1),
`DEMO_MEMORY` (`1g`) and `DEMO_WORKERS` (requests answered at once, 50; allow
about 10 MB of memory for each). Set them in Coolify, not here: this repository is
public.

To keep the demo to the people you choose, also set the variable
`DEMO_PASSWORD` (letters and numbers) and deploy again: the browser then asks
for the user `demo` and that password. To open the demo to everyone, empty the
variable and deploy again (Coolify doesn't let you delete a variable that the
compose file names).

To try the demo on your computer, run this from the repository root and open
http://localhost:8080:

```bash
export APP_URL=http://localhost:8080
docker compose --project-directory . -f docker/demo/compose.yaml \
  run --rm --build -p 8080:80 app
```

`bash scripts/test-demo.sh` builds the image, starts it and checks that it
answers, gives each visitor a copy, resets every night and asks for the password
when it has one. CI runs it when `docker/` changes and every night when main has.
