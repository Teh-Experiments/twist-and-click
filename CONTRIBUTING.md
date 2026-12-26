# Contributing

Thank you for helping. Twist and Click is made for the people who run dance
schools, most of whom have cheap web hosting and nobody technical around, so
simple beats clever here.

## Report a problem or suggest something

Open an issue with the form that fits. For a problem, say what you did, what
you expected and what happened, with the version from **Settings > System**.
**Copy diagnostic info** there gives the technical details with email
addresses taken out; read it before you paste it, and never post students'
names or data. Security problems go in private: see [SECURITY.md](SECURITY.md).

For a new feature, please open an issue before you write code, so we can agree
on whether and how it fits.

## Send a change

1. Get the app running with the [README](README.md) and read
   [CLAUDE.md](CLAUDE.md): it is the short list of rules every change follows,
   whether a person or an AI tool writes it. The
   [development guide](docs/development.md) explains how things work.
2. Make the change on a branch, with tests beside it.
3. Run `pnpm lint` and `pnpm test`. After changing an API route, rule or
   resource, also run `pnpm api:spec` and commit what it writes.
4. Give the commits conventional titles (`fix(stats): ...`) that make sense to
   someone who doesn't know the code, and add a line to `CHANGELOG.md` if a
   school would notice the change.
5. Open a pull request. CI runs everything again on each database we support.

What a change can't do, because of where schools run the app:

- need more than PHP and MySQL or MariaDB on the server;
- load anything from other servers in the browser;
- add a package that is paid, or under a licence that asks people to publish
  their changes to the app (GPL, LGPL, AGPL);
- edit a database migration that has shipped in a release.

**Translations.** The app is in Spanish, English, French and German, and a new
text goes in all four: the app's in `web/public/i18n/`, the API's messages in
`api/lang/` and the guides in `docs/`. Say so in the pull request if you need
help with one. Corrections are very welcome. For a new language, open an issue
first.

**Skins.** A school's own skin doesn't need a change here: it is a ZIP the
school adds in Settings > Appearance. See [Making a skin](docs/en/skins.md).

**Example schools and screenshots** use made-up names, prices and people only.

## Licence of what you send

By sending a change you agree that it is published under the project's
licence, the [MIT licence](LICENSE), and that you have the right to send it. You
keep the copyright of what you wrote.

## How we treat each other

Be kind, assume good intentions and argue about the change, not the person.
Harassment and insults are not accepted; the maintainer may remove comments
and block people who don't stop.
