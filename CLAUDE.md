# CLAUDE.md

Rules for working in this repository. `docs/development.md` explains how things
work; this file is the short list of what every change must follow. When a rule
here and the code disagree, fix the code (or change the rule here in the same
commit).

## The product

A free, open source, self-hosted web app for dance schools. Each school runs
its own copy on ordinary hosting, so:

- Only what plain PHP + MySQL/MariaDB hosting offers. No Node server, queues,
  Redis or cloud services in production.
- Pages make no requests to outside servers: fonts and icons are bundled. The
  API makes two checks (new versions, leaked passwords) and sends notifications
  to the push services of the browsers' makers (only the ones listed in
  `App\Support\Push\PushServices`), all of which a school can turn off; add no
  others. Settings > System > Health also looks up the SPF and DKIM
  records of the school's own domain, through the hosting's name server.
- The project is under the MIT licence. Every dependency must be free to
  ship with it (MIT, BSD, ISC, Apache-2.0, SIL OFL, and MPL-2.0 for
  Mediabunny: used as published, never edited or copied into our files).
  Nothing under the GPL, LGPL or AGPL, which would bind the schools that
  change the app. No CC BY assets that need a credit on screen, nothing with paid tiers.
- Generic for any partnered dance (swing, tango, salsa), not one school. The
  example schools, skins and screenshots are made up: no real school's name,
  prices, timetable or people. A real school's skin is a ZIP it adds itself.
- The interface is translated into Spanish, English, French and German: every
  text goes in all four files of `web/public/i18n/`; API messages in
  `api/lang/`. The guides in `docs/` are in all four too: change them together,
  naming buttons as the app does. French says "vous", German "du". The
  languages are listed in `web/src/app/core/language.service.ts` and
  `api/app/Support/System/Languages.php`. A text that counts has two forms,
  `x.one` and `x.other`, picked with `countKey('x', n)` (`pnpm lint:counts`).

## Layout and commands

- `api/`: Laravel 13 JSON API (PHP 8.3+).
- `web/`: Angular 22 app, spartan/ui on Tailwind CSS 4, ngx-translate.
- `e2e/`: Playwright tests. `scripts/`: release and lint scripts.
  `docs/<language>`: guides shipped in the release; `docs/development.md`,
  `docs/releasing.md`: for developers and maintainers.
- One pnpm 12 workspace (root + `web/`), one `pnpm-lock.yaml`, exact
  versions only. Never add npm or yarn lockfiles.
- Exact versions in `api/composer.json` too (`composer require name:1.2.3`),
  except `php` and any `ext-*`: those say what a school's hosting must have,
  so they stay ranges.

```bash
pnpm start           # web app (the API: cd api && php artisan serve)
pnpm test            # API + web tests
pnpm test:web        # web tests with the 95% coverage gate
pnpm test:api:coverage  # API tests with the 95% coverage gate (needs pcov)
pnpm lint            # file lines, file names, counts, Pint + Larastan, ESLint
pnpm random          # random use of a school on MariaDB (docs/development.md, "Random runs")
pnpm api:spec        # after changing an API route, rule or resource
```

Run some web specs without the coverage gate:
`pnpm --filter web exec ng test --watch=false --coverage=false --include <path>`,
where the path starts from `web/src` (`src/app/...` works too; the spartan
specs are `../libs/ui/<name>`).

## Frontend files

These rules hold for the whole frontend: the app in `web/src/app` and the
spartan/ui copies in `web/libs/ui`. `pnpm lint:names`
(`scripts/check-file-names.mjs`) checks them in CI.

- A file's suffix says what it holds, in kebab-case:

  | Suffix | Holds |
  | --- | --- |
  | `x.component.ts` + `.html` + `.scss` | a `@Component`, template and styles in their own files (`templateUrl`, `styleUrl`; an empty `.scss` is fine) |
  | `x.directive.ts` | a `@Directive` |
  | `x.pipe.ts` | a `@Pipe` |
  | `x.service.ts` | an `@Injectable` service: data loading, state, calculations |
  | `x.guard.ts`, `x.interceptor.ts`, `x.resolver.ts` | router guards, HTTP interceptors, resolvers |
  | `x.utils.ts` | plain functions |
  | `x.model.ts` | types and interfaces |
  | `x.config.ts` | static lists and app configuration |
  | `x.validators.ts`, `x.routes.ts`, `x.imports.ts` | form validators, routes, import bundles |
  | `x.token.ts` | injection tokens (`web/libs/ui`) |

- One Angular class per file.
- One component per folder, holding its `.ts`, `.html`, `.scss` and
  `.spec.ts` (and any service or utils only it uses). The folder is named
  after the component, or after its route for pages
  (`pages/teacher/home/teacher-home.component.ts`).
- Specs sit beside the file they test and are named after it
  (`x.component.spec.ts`, `x.utils.spec.ts`). In `web/src/app` every
  component, directive, pipe, service, guard, interceptor, resolver, utils,
  validators and routes file has one; models, configs and import bundles
  don't need one. No shared spec files there that test several components.
  In `web/libs/ui` each family has one spec for all its parts,
  `<name>/src/<name>.spec.ts`: they only make sense together.
- `pnpm test:web` fails below 95% statements, branches, functions or lines,
  counted over `web/src/app` and `web/libs/ui` together.
- `ng generate` from `web/` already produces these names (see
  `angular.json` schematics).
- Spec helpers live in `web/src/testing/`: `providers.ts` (`provideTestApp`,
  `mockService`, `mockDialogs`, `renderHost`, `clickButton`, `fill`,
  `choose`...), and data in `*.fixtures.ts`.

### spartan/ui (`web/libs/ui`)

The helm components are copied into the repo and are ours to edit. After
adding or updating one with the spartan CLI
(`npx @spartan-ng/cli@<brain version> ui <name>` from `web/`), run
`pnpm helm:names` from the root: it renames the CLI's files to the rules
above (moving inline templates to `.html`) and fixes their imports. Then run
`pnpm exec prettier --write libs/ui` from `web/` and `ng build`, and add each
new part to its family's spec: to the list of parts that keep their classes, and
a test of what it does, if it does something (a select item inside a select).
If the CLI
rewrote a file that was already renamed, the script names both files: move
the changes into the renamed one and delete the new copy. Import helm code
only through `@spartan-ng/helm/<name>`.

## Frontend code

- Signal forms (`@angular/forms/signals`) with `sendForm` /
  `sendFormOrNotify` from `shared/forms/`. Don't import `FormsModule` or
  `ReactiveFormsModule`. Dropdowns are `<app-select>`, not native selects.
- Dialogs open through `DialogService` (`shared/dialog.service.ts`); common
  imports come from `shared/ui.imports.ts` and `shared/form.imports.ts`.
- A button that saves goes through `actionRunner` (or `sendForm` in a form) and
  is disabled with its `busy`; so does one that loads something before it opens
  its dialog. Under them, for the whole app: `ApiHttpService`
  sends a change once while the same one is on its way, `DialogService` doesn't
  open what is open already, a dialog that is closing takes no more presses, and
  `SteadyPressService` drops the quick presses that fall on another control than
  the first. Don't write guards of your own against double clicks.
- What works the same everywhere has one piece that does it (the table in
  `docs/development.md`, "Look and components"): forms ask before typed changes are lost and
  go to the first error by themselves, `confirmRemoval` for "are you sure?",
  `remove` of `openForm` or `dialogAction` to delete from an edit window,
  `<app-tell-box>`, `pickedFile`, `addressFilter`, `<app-student-search>` and
  `searchPeople`, `<app-show-all>`, `<app-page-failed>`, `NotifyService.undoable`.
  Never disable Save because something is missing, unless the button itself says
  what ("Choose someone"), and don't write another of these.
- A form control of ours has a `focus()` (`focusInside`), or its form can't go to it.
- Icons: Iconoir regular, registered in `core/icons.config.ts`.
- "Today" comes from `SchoolClockService.today()` (the school's time zone),
  never `new Date()` in a page.
- Colours come from the tokens in `web/src/styles/tokens.css`. Skins are
  folders with a `skin.json` and a `fonts/` folder (`api/resources/skins/`, `docs/en/skins.md`) that
  only set tokens, fonts and corners: no skin gets its own CSS or code. In dark-mode colours, don't wrap
  a `color-mix()` in `oklch(from ...)` (Chrome drops the hue).
- Layout gotchas: whitespace between sibling elements is dropped, so space
  them with flex `gap`; `ng-icon`'s own `display` beats Tailwind's `hidden`
  (wrap it in a span); dialog components need the host class
  `flex flex-col gap-6`; the accordion trigger must be
  `<hlm-accordion-trigger>`.
- Hand-written source files stay under 300 lines (`pnpm lint:lines`): split
  into utils, services or child components.

## API

- Classes with the app's rules go in a folder of `api/app/Support/`, by subject
  (`Schedule`, `Attendance`, `Enrolment`, `Partners`, `Stats`, `Mail`, `System`,
  `Security`, `Demo`...), never in `Support` itself.
- Only add new migrations; never edit one that has shipped in a release.
- After changing a route, validation rule or resource, run `pnpm api:spec`
  and commit `api/openapi.json` and `web/src/app/core/api/openapi.d.ts`
  (CI fails when they are out of date).
- The API tests compare every answer with `api/openapi.json`, and
  `web/src/app/core/api/*-contract.model.ts` compare the web app's types
  with it. When Scramble can't work out an answer, say it with a `/** @var */`
  on the key or `@response` on the method, never by loosening the check.
- Shape of an answer: one thing or a list of things goes under `data`, built
  by a Resource (or a `present()`/`toSummary()` method); a screen made of
  several parts has a named key for each. Never answer with a bare model or
  query result (`response()->json($room)`), or a new column reaches the web
  app by itself. The setup lists (disciplines, levels, rooms, terms, holidays,
  badges) still do: convert each, with the web app, when you next change it.
- Laravel's own errors are translated in `App\Support\System\ErrorTexts`. A new
  validation rule or field needs its text in `lang/*/validation.php`
  (`LanguagesTest` says which is missing).
- What every email says, in the four languages, is in `api/tests/Fixtures/emails/`.
  A new email, or a new way for one to read, goes in `tests/Support/EveryEmail.php`;
  after changing a text, write the files again (`EveryEmailTest` says how) and
  read what changed.
- Composer resolves packages for PHP 8.3 (`config.platform` in
  `api/composer.json`), the oldest a school may have: raise both together.
- Emails wait in the outbox as they were written, also across an update. After
  1.0.0, a property added to a Mailable needs a default outside the constructor,
  or the ones already waiting have none.
- A method of ours goes to `map`, `filter`, `defer`... in an arrow function,
  `fn (string $line) => self::text($line)`, never as `self::text(...)` or
  `$this->text(...)`: with `opcache.jit=1235`, which a hosting may have and our
  checks on GitHub do, PHP then writes over its own memory and stops. PHP's own
  functions (`intval(...)`, an enum's `from(...)`) are fine.
- `api/.env` holds only what is the school's own: a line the wizard writes stays
  there for ever. A choice of the app is a default in `config/`; what a school
  may want to change is in the install guide's list of optional lines.
- Pint style and Larastan level 7. Give new model relations a
  `@return BelongsTo<Model, $this>` style block.
- News a person can get on their phone: its Mailable implements `GoesToPhones`
  (what the notification says) and leaves through `App\Support\Push\Notices::tell`,
  never `Outbox` directly, so it goes the way they chose. Tests send to
  `Tests\Support\FakePushService`, never to a real service.
- What two people could do at once holds the rows first (`User::lock`,
  `TimetableLock::change`) and reads again after. Its test uses
  `Tests\Support\SomeoneElseFirst`, which also fails when the lock goes.
- A new table or column that says something about a person (a name, a note,
  a request) is forgotten in `App\Support\Privacy\ErasePerson`, with a line in
  `PersonalDataTest`. Someone whose data was deleted (`users.erased_at`) is in
  no list.
- "Are you sure?" is a 409 made by `App\Support\System\AskFirst`, and "done, with
  nothing to say" is `response()->noContent()`. The rules for a person's name,
  email and phone, and for asking their password again, come from
  `App\Rules\PersonRules`; a new password follows `Password::defaults()`.
  `{student}`, `{teacher}` and `{manager}` in a route only find someone of that
  role whose data was not deleted.
- What a school can switch off refuses with `App\Support\System\SwitchedOff`, never
  a bare 403: a page left open then says why.
- Whatever takes the school's data out or can't be undone (a copy of the
  database, deleting a person's data) asks for the manager's password
  (`current_password` in the request; `withPassword` in the web app).
- `pnpm test:api:coverage` fails when the tests run less than 95% of the
  lines of `api/app` (CI runs it on PHP 8.3 with SQLite). New code comes with
  tests that check what it does, not only pass through it.
- Work that can outlast a page's half minute (a copy of the database, an
  update) starts with `App\Support\System\LongWork::allow()`.
- Tests run on SQLite, MySQL 8.0 and MariaDB 10.6/10.11 in CI: don't depend
  on auto-increment ids starting at 1 (the demo uses `App\Support\Demo\DemoRows`).

## Commits

Conventional commit titles (`feat(web): ...`, `fix(stats): ...`, `ci: ...`),
written for a reader who doesn't know the code. Update `CHANGELOG.md` for
changes a school would notice.
