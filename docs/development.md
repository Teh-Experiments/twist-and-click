# Development guide

How to run Twist and Click from the code, and how it is built. The rules every
change follows are in [CLAUDE.md](../CLAUDE.md); how to send one is in
[CONTRIBUTING.md](../CONTRIBUTING.md). Making a release is in
[releasing.md](releasing.md).

- `api/`: Laravel 13 JSON API (PHP 8.3+, MySQL in production, SQLite in development)
- `web/`: Angular 22 single-page app with spartan/ui, Tailwind CSS 4 and ngx-translate
- `e2e/`: Playwright tests of the main flows
- `release/`: web server rules copied into the release zip
- `scripts/build-release.mjs`: builds the zip a school uploads
- `docs/`, with a folder for each language of the app: the install and update
  guide, the manager's guide and how to make a skin (Markdown, rendered to HTML
  into the release's `guides/` folder, and by `pnpm start` for the local app)
- `docker/demo/`: the public demo in containers (see [releasing.md](releasing.md))

## Local development

Requirements: PHP 8.3+, Composer, Node 22+ and pnpm 12 (`npm install -g pnpm@12`,
or `corepack enable`, which picks the version pinned in `package.json`).
PHP needs the extensions the installer checks (`required_extensions` in
`api/config/dance.php`, `pdo_mysql` among them) plus `pdo_sqlite` for the tests
and `sodium`, which checks the signature of the new-version notice (a school
without it gets a warning in Health); the Windows builds ship some of them
commented out in `php.ini`.

```bash
# API, on http://127.0.0.1:8000
cd api
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite          # PowerShell: New-Item database/database.sqlite
php artisan migrate --seed
php artisan serve

# Web app, on http://localhost:4200 (proxies /api to the API), from the repo root
pnpm install
pnpm start                               # or: pnpm start --port 4201
```

The seeder creates `manager@example.com`, `teacher@example.com` and
`student@example.com`, all with the password `password`, plus the demo school
that the install wizard also offers (`App\Support\Demo\DemoSchool`): four
disciplines with levels, two rooms, terms for this quarter, the next and the
three before (so students have a year behind them), a weekly timetable, one holiday, 24 more
students (`@demo.example`, they cannot log in) enrolled with leader and
follower roles, the sessions already held this quarter with some absences
and covered open spots (so the statistics have data), and a few absence
notices for the coming week. It also adds a Lindy hop Intermediate class
starting a few hours after seeding, past its notice deadline, with three
leader notices: two leader spots are open and an Advanced+ leader covers a
third. `student@example.com` is enrolled too, as a leader who can take one of
those spots. In most partnered classes some students are couples, and three
partner requests are waiting, and the bulletin board has posts, with someone
interested in one of `student@example.com`'s. Reseed (`php artisan migrate:fresh --seed`) to
move that class to the current time again.

The code says "demo" for two things. The example school (`DemoSchool` and the
other `DemoSchool...` classes, `settings.demo_data`) can be in a real school's
database, beside its own data, until a manager removes it: take care there. The
public demo (`DemoMode`, `DemoCopies`, `DANCE_DEMO_MODE`) is a website to try the
app on, and a school never runs it.

There are three example schools (`App\Support\Demo\Schools\`), each with
its own skin, timetable and prices:

- `swingeando` (the default, described above): prices per month or quarter.
- `bosque` (Bosque Swing): 17 classes, 50 students, a price per term with
  other prices for the 90-minute and beginners' classes.
- `cabaret` (Cabaret Swing): 35 classes in three rooms, 100 students,
  priced with bundles by classes a week (Una clase, Dos clases, Pase Total).

`php artisan demo:reset --school=cabaret` loads another one in a local copy
(`APP_ENV=local`: it runs `migrate:fresh --seed`), and
`DANCE_DEMO_SCHOOL=cabaret` in `api/.env` makes it the one the seeder and the
public demo use. The install wizard lets a school pick one too. All three are
made up: never copy a real school's name, timetable, prices or people into
them.

`.env.example` sets `DANCE_ASSUME_INSTALLED=true`, which skips the install
wizard. To try the wizard locally, set it to `false` and delete
`api/storage/app/installed.json` if it exists.

### Testing emails

In development emails are only written to `api/storage/logs/laravel.log`
(`MAIL_MAILER=log`, which only logs at `LOG_LEVEL=debug`). To see them as
people get them, without a real mail account, run
[Mailpit](https://mailpit.axllent.org), a small mail server that keeps
everything it is sent and passes nothing on:

```bash
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit
```

(or its single program, without Docker). Then set `MAIL_MAILER=smtp` and
`MAIL_PORT=1025` in `api/.env`, start `php artisan serve` again and open
<http://localhost:8025>. Typing server `127.0.0.1`, port `1025` and no user in
Settings > Email does the same, and tries that page too. Set `APP_URL` to the
address the web app runs on, or the links in the emails go elsewhere.

Emails to one person leave at once; for more than ten, or to send the ones
waiting, run `php artisan outbox:send`, which is what the hosting's scheduled
task does every minute. Emails to many people stop at the hourly limit in
Settings > Email (100 at first) and at the daily one, if there is one. When the
server's answer says that its own limit is reached (`SendingLimits::refused`),
the outbox pauses for an hour.

### Notifications

They are standard Web Push: no store app, no account with Google or Apple. The
server signs each message with its own keys (`PushKeys`, made the first time
and kept in the settings, encrypted with `APP_KEY`), encrypts it for one browser
and posts it to the address that browser gave.

- `App\Support\Push\Notices::tell` is how news leaves: it looks at what the
  person chose for that kind of news (`App\Enums\NoticeGroup`, which says who
  gets each and how it starts; `users.notice_choices`) and puts it in
  `push_messages`, in the outbox or both. The message is the same Mailable as
  the email, with a `toPush()`.
- Whichever way it goes, `notices` keeps what it said for 30 days: that is the
  Notices page and the dot on the bell. `sw.js` tells the open windows when one
  arrives.
- A locked phone can be read by anyone: `PushText` never puts there what the
  school wrote (it says that there is a note, and opens Notices) nor a partner's
  surname.
- `PushQueue` sends right after the request, like the outbox, and `push:send`
  every minute with the scheduled task. When none of a person's devices can be
  reached (gone, or three failed tries) the same news goes by email.
- A device (`push_devices`) goes on logging out there, and all of someone's with
  a new password, on deactivating them or deleting their data. One whose address
  the push service says is gone gets nothing more, but is remembered for 90 days
  (`gone_at`): a browser that changed its address while the app was closed finds
  itself there on the next visit and gives the new one. Database copies leave
  them all out.
- News that takes back other news (a class off and on again, a partner request
  sent and withdrawn) only goes to whoever heard the first: `OffAndOn` (emails
  that name several dates) and `RepeatedNews` (one thing about one person) drop
  what had not left yet.
- In the web app, `PushBrowserService` is what the browser does, `PushService`
  keeps the browser and the school in step on each visit, and `public/sw.js`
  shows the notification and opens its page. It caches nothing.
- iPhones only allow them from the home screen (iOS 16.4 or later), hence
  `display: standalone` in the manifest and the guide in `push-here`.
- "Install the app" is `HomeScreenService` (what the browser can do) and
  `shared/install-app/`. Android browsers send `beforeinstallprompt` when they
  can ask the person, in Chrome after a tap and half a minute of use; until then,
  and in Firefox, people get the steps. To see the real event on a computer, start
  Chrome with `--bypass-app-banner-engagement-checks` and emulate a phone; a
  private window never sends it.

Browsers only allow them on `https` or `localhost`. On `localhost:4200` with
Chrome they work for real, and the server does write to Google's service. To
try a phone, the school needs a real address with a certificate.

## Packages

The repository is one pnpm workspace (`pnpm-workspace.yaml`): the root holds
the release tooling and `web/` the Angular app, with a single
`pnpm-lock.yaml`. Every version in the `package.json` files is exact (no `^`
or `~`) and `saveExact` keeps new ones exact, so `pnpm install` always gives
the same packages. Add a package with `pnpm --filter web add <name>` (or
`-D` for a dev dependency), and commit the lockfile. Only the packages listed
under `allowBuilds` may run install scripts.

The API's packages are exact too: add one with `composer require name:1.2.3`
in `api/` and commit `composer.lock`. Only `php` stays a range, because it
says which PHP versions a school's hosting may have. `composer validate`
warns about exact versions; that advice is for libraries, not for an app.

Renovate keeps the packages up to date (`renovate.json`): pull requests come
once a week with semantic commit titles, lock files are refreshed once a
month, security fixes come straight away, and small updates of linters and
type packages merge themselves once CI passes. The Renovate app has to be
installed on the GitHub repository. CI also runs `composer audit` and
`pnpm audit --prod` every night and when the packages change.

## Look and components

The interface uses [spartan/ui](https://spartan.ng) on Tailwind CSS 4, with
the Angular CDK for drag and drop. spartan's styled components live in the
repo under `web/libs/ui/` (imported as `@spartan-ng/helm/<name>`), so they can
be edited like our own code; the behaviour comes from the `@spartan-ng/brain`
package. To add another one, run the spartan CLI from `web/` with
`components.json` (`npx @spartan-ng/cli@<version> ui <name>`, using the
version of `@spartan-ng/brain`), then `pnpm helm:names` from the root: it
renames the new files to the frontend's file names (below) and fixes their
imports.

- The look is "stage with pastel cards": main screens open on a dark stage
  (`<app-stage>`, tinted by the school colour) with big numbers and a
  spotlight disc in the school colour; below it, cards in four fixed pastels
  (peach, pink, mint, sky) and classes tinted by discipline (`.tint` with
  `--tint` set to `disciplineTint()` from `shared/discipline-colour.utils.ts`:
  the colour the school chose in Setup > Disciplines, or an automatic one by
  id; `.tint` fixes the lightness so any colour stays readable). Phones get a floating
  pill bottom bar; desktops a dark sidebar.
- Every screen sits in one frame, `page` (at most 1280 px, centred beside the
  menu). Inside it a page is full width, or `page-split` with `page-main` and
  a `page-side` column from 1024 px; forms and running text use `page-form`
  (about 720 px, from the left edge). Student and teacher pages use the same
  frame. The template goes in the order a phone shows it, one column after the
  other.
- Colours, radius and the dark theme are CSS variables in
  `web/src/styles/tokens.css`. Rounded corners come from `--radius` through
  `rounded-card`, `rounded-panel`, `rounded-stage` and `rounded-pill`, and
  the spotlight disc from `--disc`, so a skin can change them. The school's accent colour (Settings >
  Appearance) replaces `--brand` at runtime; the stage, soft and strong brand
  fills are mixed from it, and the stage stays dark even for pale colours.
  In the dark theme every colour taken from the accent is built with
  `oklch(from var(--brand) <fixed lightness> <capped chroma> h)`, so any
  school colour (slate, yellow, even black) gives the same contrast, and the
  surfaces step up in lightness: page, cards, then menus and dialogs. Don't
  wrap a `color-mix()` in `oklch(from ...)`: Chrome drops the hue of a greyish
  mix and the colour turns red.
- Skins change the whole look of a school (fonts, colours, corners) without
  changing what the app does. Each is a folder with a `skin.json` and a
  `fonts/` folder for its WOFF2 fonts and their licences (format:
  `docs/en/skins.md`): those that ship with the app in
  `api/resources/skins/<id>/`, the school's own in `api/storage/app/skins/<id>/`
  (`DANCE_SKINS_PATH`), added from a ZIP in Settings > Appearance or copied by
  hand. The school's copy wins when both have the same id. `escenario` (the
  look above) is `tokens.css` itself and has no folder.
- `App\Support\Skins\` reads them: `SkinManifest` lets only plain colours,
  lengths, numbers and font names through (never add a value that takes free
  CSS: skins come from strangers), `SkinCss` turns them into token overrides
  under `html[data-skin="<id>"]`, and `SkinLibrary` finds, imports and removes
  them. `/api/session` sends the worn skin's id and CSS with the first answer,
  so the page never flashes another look, and `ThemeService.applySchool()`
  puts it on. A missing or broken skin gives the default look. A school colour
  still wins over the skin's: the accent sets `data-accent` on `<html>`, and
  the tokens in `SkinTokens::FOLLOW_ACCENT` go under `:not([data-accent])`.
- To ship another skin with the app, add its folder to `api/resources/skins/`;
  nothing else changes. Its fonts must be free to ship (OFL), with their
  licence in `fonts/` too. Then run `pnpm exec playwright test -c e2e skins`: it
  checks text contrast (WCAG AA) on the main screens in light and dark for
  every folder there. A new token in `tokens.css` that skins may set goes in
  `SkinTokens::COLOURS` and in the skins guide, in the four languages.
- The app's logo and icon (Twist and Click) are `logo.svg`, `icon.svg`,
  `favicon.ico` and `apple-touch-icon.png` in `web/public/`. The logo keeps
  its dark panel on every background. It only goes where the app speaks for
  itself (the setup page, Settings > System); everywhere else is the
  school's logo. The `twist-and-click` skin has the same colours.
- `web/src/app/shared/ui.imports.ts` and `shared/form.imports.ts` group the
  imports most screens need (`UI`, plus `STAGE` for the stage, spotlight and
  ticket); `shared/ui/` holds the app's own pieces (page header, status
  badge, meters, balance bar, chart, empty state, icon circle, number tile,
  date circle, ticket). `shared/ui/tone.utils.ts` maps a tone to its classes.
- Every statistics list is `<app-stats-table>` (`shared/stats-table/`): pass
  it columns (`StatsColumn`: name, count, wide, text or percent, each with its
  value, optional text, link and note) and rows, and it draws the ranking,
  fixed column widths, sorting, "Show all", the phone layout and the CSV
  button. Each page has a service that builds the
  columns of its lists (`StatsService`, `ClassStatsService`,
  `StudentStatsService`, `IncomeService`).
- Dialogs open through `DialogService` in `shared/dialog.service.ts`.
- What a person does in many places has one piece that does it:

  | What | Piece |
  | --- | --- |
  | Leaving with changes not saved | by itself in every `<form [formRoot]>` (`FormCareDirective`); `[alsoChanged]` for ticks and the like outside its fields, `markAsDirty()` for what a button changes in them, `askBeforeLosing(changed)` for what is not a form; `[askToLeave]="false"` where nothing is lost |
  | Saving with something missing | by itself in the same forms: it goes to the first error. Save is never disabled for it, unless the button itself says what is missing |
  | "Are you sure?", when something is taken away | `confirmRemoval(dialogs, ...)`, in red; asked by the server's 409 when it knows more (`AskFirst`) |
  | Deleting from an edit window | `remove` of `openForm`, or `dialogAction`: asks on top, and closes only once it is gone (`REMOVED`) |
  | Telling people | `<app-tell-box>` (a `tell` field in `openForm`), which knows whether the school's email works |
  | Choosing a file | `pickedFile(event)`, so the same file can be chosen again |
  | A filter, tab or term kept in the address | `addressFilter(name, as)`, or `AddressService.write()` |
  | Finding a person | `<app-student-search>` (a `student` field in `openForm`); lists use `searchPeople` |
  | A long list | `<app-show-all>` |
  | A thing that is gone, or did not load | `<app-page-failed>` |
  | Taking back what was just done | `NotifyService.undoable()` |
- Forms are Angular signal forms (`@angular/forms/signals`): a `signal` model,
  `form(model, schema, { submission: { action } })`, and in the template
  `<form [formRoot]="form">`, `[formField]="form.name"` and
  `<app-field-error [field]="form.name" />` under each field. The action
  sends through `sendForm` / `sendFormOrNotify` (`shared/forms/`), which put
  a 422 answer under the fields it names. Dropdowns are `<app-select>`
  (`shared/forms/select/`, on spartan/ui's Select, helm files in
  `libs/ui/select`): give it `[options]` (`SelectOption`: value of any type,
  a `label` or a translation `key` with `params`, and an optional `icon`,
  `tone` or `disabled`) and bind it with `[formField]`, or outside a form with
  `[value]` and `(valueChange)`. Its `id` goes on its button, so
  `<label for>` names it; `variant="inline"` is the small one for list rows.
  `optionsFrom` and `keyedOptions` in `select.utils.ts` build options. In
  specs, `choose()` and `optionsOf()` open it and pick or read its options.
  Don't import `FormsModule` or `ReactiveFormsModule`.
- Icons are Iconoir (`@ng-icons/iconoir`, MIT), regular line weight,
  registered in `web/src/app/core/icons.config.ts`. Fonts are bundled: Inter for text and
  Unbounded (SIL OFL) for titles and big numbers (`font-display`,
  `section-title`, `display-num`). Pages ask nothing of outside servers;
  the API makes two outside checks a school can turn off (see the README), sends
  notifications to the browsers' push services (see "Notifications"), and
  Settings > System > Health looks up the DNS records of the school's own domain.

### Texts

- The texts are in `web/public/i18n/`, one file per language with the same
  keys. A text goes in the section of the screen that shows it, named after
  the page's folder (`home`, `myClasses`, `spots`...).
- A word or a sentence used by three screens or more goes in `common`.
- A text with a number has two forms, `x.one` and `x.other`, picked with
  `countKey('x', n)`; the French `.one` writes `{{n}}`, as it is for 0 too.
  "3 students", "2 weeks" and the like are already in `count`.
- A `computed` that reads texts with `translate.instant` calls
  `this.language.follow()`, or it would stay in the old language.

### Frontend structure

The same names hold in `web/src/app` and in the spartan copies in
`web/libs/ui` (see `CLAUDE.md` for the full list). Every component has its own
folder with files of the same name: `x.component.ts`, `x.component.html`,
`x.component.scss` and, in the app, `x.component.spec.ts`. Logic that
is not about the template goes beside it in a `*.service.ts` (data loading,
calculations), and the other files say what they hold in their suffix:
`*.directive.ts`, `*.pipe.ts`, `*.guard.ts`, `*.interceptor.ts`,
`*.model.ts` (types), `*.utils.ts` (plain functions), `*.config.ts` (static
lists), `*.token.ts` (injection tokens). One Angular class per file.
In `web/libs/ui` a family of parts (a dialog, its title, its buttons...) shares
one spec, `<name>/src/<name>.spec.ts`. The 95% coverage gate counts the app and
`web/libs/ui` together. `pnpm lint:names`
(`scripts/check-file-names.mjs`, also in CI) fails when a file breaks them.

```
web/src/app/
  core/       app-wide services, API clients, guards, models, icons
  layout/     the shell (menus, bottom bar) and the update panel
  pages/      one folder per area: auth, events, install, manager, notices, profile, student, teacher
  shared/     dialogs, lists and utils used by several screens; shared/ui/ for small pieces
web/src/testing/  helpers and fixtures for the specs
```

`ng generate component|service|guard ...` from `web/` already creates files
with these names and an `.scss` file.

Dates that depend on "today" come from `SchoolClockService` (`core/`): its
`today()` is the date in the school's time zone, not the device's, and it
moves on by itself (every minute and when the tab comes back), so a page left
open overnight shows the new day. Don't read `new Date()` for today in pages.

## API description

`api/openapi.json` describes every API route (OpenAPI 3.1). It is generated
from the Laravel code by [Scramble](https://scramble.dedoc.co) (a dev
dependency, so it is not in the release), and
`web/src/app/core/api/openapi.d.ts` holds the TypeScript types made from it
by openapi-typescript. After changing a route, a validation rule or a
resource, run:

```bash
pnpm api:spec       # regenerates both files; commit them with the change
```

CI fails when either file is out of date. `core/api/api-contract.model.ts` checks
at build time that what each service of `core/` expects still matches those
answers, so an API change that breaks them stops `ng build`. While the API
runs locally, the same description is browsable at http://localhost:8000/docs/api.

## Tests

```bash
pnpm test           # both
pnpm test:api       # Laravel feature tests (SQLite in memory)
pnpm test:api:coverage # the same, failing under 95% of lines (needs the pcov extension)
pnpm test:web       # Angular unit tests (Vitest) with coverage
pnpm test:web:watch # Angular tests in watch mode, without coverage
```

```bash
pnpm lint           # all of them
pnpm lint:lines     # no hand-written source file over 300 lines
pnpm lint:names     # frontend file names and specs follow CLAUDE.md
pnpm lint:counts    # no text that says "1 classes"
pnpm lint:api       # Pint style and Larastan (PHPStan level 7, api/phpstan.neon)
pnpm lint:web       # angular-eslint, with the template accessibility rules
```

Hand-written source files stay within 300 lines: split a longer one into
utils, services or child components. Tests, translations, lockfiles, docs,
JSON and the generated spartan copies in `web/libs/ui` are not counted
(`scripts/check-file-lines.mjs`).

Larastan reads each model's `casts()` and the relation types in their
`@return BelongsTo<Model, $this>` blocks, so give new relations that block.

CI runs the API tests on SQLite, MySQL 8.0, MariaDB 10.6 and MariaDB 10.11,
some on PHP 8.3 and some on the newest PHP (see [What CI runs](#what-ci-runs)). To run them on MySQL or MariaDB locally, point the
`DB_*` variables at an empty database, for example
`DB_CONNECTION=mysql DB_DATABASE=dance_test DB_USERNAME=root DB_PASSWORD=root pnpm test:api`
(the tests wipe it). MariaDB goes by `mysql` too, as in every school's `.env`.

The trait `Tests\Support\MakesSchool` makes the settings, terms and classes a
test needs (`$this->makeClass('Balboa', weekday: 4)`), enrols a student
(`$this->enrol($ana, 'leader')`) and finds a class's date
(`$this->sessionOn('2027-01-12')`): say only what matters to the test, so a new
required column is one edit. `Tests\Support\SmallSchoolTestCase` has all of it
in place already: extend it when any small school will do.

A test goes in the file of the feature whose rule it checks, also when the case
is rare, refused, or two people at once: whoever changes how absences work
reads `AbsenceTest`, not a file of odd cases.

Two people pressing at once is tested in one process: the trait
`Tests\Support\SomeoneElseFirst` runs a second request just as the first is
about to hold a row, and fails when it never holds it (see
`EnrolmentTest`). SQLite ignores locks, so without it a lock taken away by
mistake would pass every test.

A test for a bug that was fixed is worth keeping only if it notices the bug:
put the bug back for a moment and see it fail.

Both halves have a coverage gate of 95%. For the API it counts the lines of
`api/app` that the tests run: `pnpm test:api:coverage` lists, file by file, the
lines no test reaches, and fails under 95%. It needs PHP's
[pcov](https://github.com/krakjoe/pcov) extension (`apt install php8.3-pcov`,
or `pecl install pcov`), and takes about twice as long as `pnpm test:api`, so
CI runs it once, on PHP 8.3 with SQLite. A line that cannot run in a test (a
PHP extension that is missing, a disk that is full) is what the 5% is for:
don't write a test that only walks through code without checking what it does.

Every frontend file has a spec next to it. `pnpm test:web` measures coverage
of `web/src/app` and `web/libs/ui` together and fails when statements,
branches, functions or lines fall under 95%; the HTML report is written to
`web/coverage/`. To run one spec, use `pnpm --filter web exec ng test
--watch=false --coverage=false --include src/app/path/to/file.spec.ts` (with
coverage on, a single file always fails the 95% gate). Paths for
`--include` start from `web/src`, so the spartan specs are
`--include ../libs/ui/<name>`.

The specs all run on the same day, 22 December 2026 (`web/src/testing/setup.ts`),
because the examples in the fixtures have dates: with the real date, a term that
ends would change what the pages do and break them. A spec about another moment
sets it with `vi.useFakeTimers()` and `vi.setSystemTime()`.

### End-to-end tests

`e2e/` holds Playwright tests of the main journeys on the built app with the
real API: getting in (invitation, forgotten password, two-step login), the
install wizard and setting up a new school, importing and signing up students,
absences, open spots, recoveries, prices, backups and updates.

```bash
pnpm exec playwright install chromium webkit   # once
pnpm e2e                                       # builds the app, then runs them
```

They start their own servers (the ports are in `e2e/ports.ts`) on a fresh
demo database: a throwaway SQLite file, or the database in the `DB_*`
environment variables when `DB_CONNECTION` is set (CI uses MariaDB 10.6).
Your development database is never touched. Set `CHROME_PATH` to use an
installed Chrome instead of Playwright's Chromium.

PHP's own server can't answer several requests at once on Windows, so there
`e2e/php.mjs` starts four of them for each API.

- **Any day of the year.** The example school is built around today, so what it
  has changes with the date: on the first days of a term no class of it has been
  held, the guide to change terms has nobody left to mark, and there may be nobody
  in "Drifting away". A test makes what it needs (`addToClass` in
  `tests/helpers.ts`) or looks at what there is. To try one on another day, on
  Linux: `NO_FAKE_STAT=1 faketime -f '@2027-04-01 10:00:00' pnpm exec playwright
  test -c e2e my-classes`. `demo.spec.ts` always fails like that: it compares the
  times of files, which faketime leaves as they are.
- **Phones.** Tests with `@phone` in their name run twice, as an Android phone
  and as an iPhone (WebKit, the engine of Safari). The rest run on a computer's
  screen. `--project=desktop`, `phone` or `iphone` runs only one of them.
- **Emails.** `e2e/mail.mjs` takes in every email the app sends, and nothing
  leaves the computer. `emailsTo` and `passwordLink` in `tests/mailbox.ts` read
  them.
- **A school that isn't installed yet.** `tests/fresh-school.ts` starts a second
  copy of the API with an empty database (`<DB_DATABASE>_fresh`) for what the
  demo can't show: the wizard, the first set-up, restoring a copy and "Update
  now". The wizard only offers MySQL, so on SQLite the test changes what it sends.
  `new FreshSchool(true)` starts the public demo instead (`demo.spec.ts`).

### Random runs

The other tests check what somebody thought of. A random run (`e2e/random/`)
lets two managers, a teacher and sixteen students loose on the example school:
they enrol, pair up, give notice, take spots, move classes and change terms in
any order, one at a time or several at the same moment, while weeks go by. After
every step it checks the rules a school must never break (`rules.mjs` and
`rules-attendance.mjs`: nobody twice in a class, one class at a time in a room,
no spot in your own class...), and that the API never answers with an error of
its own.

It needs MySQL or MariaDB, for real locks, and makes its own database there
(`dance_random_<port>`), wiped at the start of the next run:

```bash
docker run -d --name random-db -p 3306:3306 --tmpfs /var/lib/mysql -e MARIADB_ROOT_PASSWORD=root mariadb:10.6
export DB_PASSWORD=root         # and DB_HOST, DB_PORT, DB_USERNAME if they are others
pnpm random                     # 600 steps with a new seed, a few minutes
pnpm random --seed 7 --steps 300 --parallel 4
pnpm random:night               # nine long runs, three at once; about half an hour
```

- **When it fails** it says which rule broke, the rows that break it, the last
  steps and the command to see it again. The seed also decides the day and hour
  (`clock.php` tells the API what time it is), so with one person at a time it
  comes out exactly the same on any day. With `--parallel` it depends on who
  gets there first: try two or three times. `--steps` with the number of the
  step that broke it leaves the database as it was then.
- **Then** either the app is wrong, and the fix gets a small test of its own in
  `api/tests/`, or the rule is stricter than what a manager may do on purpose,
  and the rule says so.
- **A new feature** that students or managers change records with needs an
  action (`actions-*.mjs`), and a rule if there is something it must never do.
  A run fails when an action was refused twenty times, always with the same
  words, and never accepted: the API may have come to ask for something the run
  doesn't send. Only a long run tries the rare ones that often.

### What CI runs

To save GitHub minutes, a small first job (`scripts/ci-plan.mjs`) picks what
each change needs:

- **A pull request** runs the jobs for the files it changes. With changes
  to the API, or to what its tests read (the web app's texts, icons, limits and
  design tokens), that is PHP 8.3 on SQLite (with the style checks and the 95% coverage gate)
  and the newest PHP on MySQL; a new migration or a
  change in the API's packages adds both MariaDB versions. A new push stops the
  run of the one before.
- **A push to main** runs nothing when a pull request already passed with
  exactly the same code, which is what merging an up-to-date branch gives.
- **Every night** runs the audit and, when main has changed, both MariaDB
  versions, the release zip test and the demo's container.
- **Actions > CI > Run workflow** runs everything, on any branch.

The random runs are in none of these: start one by hand (`pnpm random:night`)
before a release and after a change to how people enrol, pair up or take spots.

A file that no rule in the script knows runs everything.
`node scripts/ci-plan.mjs <path>...` shows what a change to those files runs.

### The tables

The files of `api/database/migrations/` dated 2026-12-30 make every table of
1.0.0, one file per subject, with a note beside what isn't obvious: start there
to know the data. (A database made before that day needs
`php artisan migrate:fresh --seed`.) From 1.0.0 on, a change is a new file.

A school goes back by restoring a copy, never by undoing migrations, so these
files have no `down()`. Only the newest migration needs one: the tests undo it
to have one still to be applied.

### Migrations that change data

A migration that fills a new column or table from the data already there does
it in a public `data()` method, called from its `up()`. A school can put back
the copy saved before the update, which has the old data, and the update doesn't
run again: `App\Support\System\MissedDataSteps` then calls the `data()` of the
migrations the copy never had. So `data()` changes rows and never tables, works
on rows it has seen before, and gives every new required column a default. What
it needs to read can't be dropped in the same release, since the copy's values
for columns that no longer exist are left out.

The other way round is refused: a copy's first line names the migrations its
database had gone through and the format of the file
(`DatabaseRestore::FORMAT`), and a version doesn't put back a copy that names a
migration it doesn't have or a higher format, because it would leave out what
it has no place for. Raise the format when the file itself is written another
way, in two releases: the copy saved before an update is written by the new
version, and a school whose update went wrong puts it back with the previous
one. So the first release only reads the new format, and the next one writes it.

## How the pieces fit in production

The zip's contents go in the website's root folder (or a subfolder, such as
`myschool.com/classes`: `index.php` sets the page's `<base href>` and
`App\Support\System\AppFolder` takes the folder off API addresses). The compiled Angular app
sits at the root, and Laravel sits in `api/`. The root `.htaccess` sends every
`/api/...` request to `api/public/index.php` and every other address to the
Angular app. Everything else inside `api/` is closed to the web.

Authentication is a Laravel session cookie on the same domain. Angular sends
the `XSRF-TOKEN` cookie back as the `X-XSRF-TOKEN` header, so no tokens are
handled in the browser.

Weekly classes (`dance_classes`) store a local wall-clock time. Their dated
occurrences (`class_sessions`) are rows generated by
`App\Support\Schedule\SessionScheduler` for every week of every term, in the school's
time zone, and stored in UTC. Saving a class, term, holiday or the time zone
rebuilds only the sessions from today on, so past sessions keep their history.
Holidays cancel the sessions they cover and restore them when removed;
sessions a manager cancelled by hand stay cancelled.

A date already held also remembers what its class was then. Ask it, not the
class: `$session->danceClass` answers with the class **as it was on that date**
(its level, room and teachers), through an override in `ClassSession`, which is
a copy when the class has changed since. A query on `dance_classes`, or on
`danceClass` inside a `whereHas`, sees the class as it is now. The top of
`ClassSession` lists the columns behind this.

`api/routes/api.php` says who may call what: the manager's routes are in the
`manager-*.php` files beside it, a teacher's in `teacher.php` and a student's in
`student.php`. `WhoMayOpenRoutesTest` fails when a route is open to someone it
should not be. The rules for a person's name, email and phone are in
`App\Rules\PersonRules`.

Until the install wizard has run, the API answers only `GET /api/session` and
the `/api/install` endpoints. The wizard writes `api/.env`, creates the
tables, the school settings and the first manager, then writes
`api/storage/app/installed.json`.

Once a day (`App\Support\System\DailyUpkeep`, on the scheduled task or, without
one, after someone's request) the app saves a copy of the database, closes its
secret files to the other accounts of the hosting (`OwnFiles`) and deletes the
data of students who left longer ago than the school's rule says
(`App\Support\Privacy\FormerStudents`). The tests run with it off
(`dance.daily_upkeep`).

What the school keeps about one person is deleted by
`App\Support\Privacy\ErasePerson`, from the button **Delete personal data** or
by that rule. A new table or column that says something about a person (a
name, a note, a request) needs a line there and in `PersonalDataTest`.
