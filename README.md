![Twist and Click](.github/images/banner.svg)

# Twist and Click

A free, open source web app for dance schools. It keeps the class timetable,
who is enrolled in what, who is not coming today, and which partnered classes
are short of leaders or followers, so students from other classes can take
the open spots.

Each school runs its own copy on ordinary PHP + MySQL web hosting, the kind
that costs a few euros a month. It works for any dance, partnered or not:
swing, tango, salsa, solo jazz.

Built entirely with AI (Claude), by a long-time developer.
[Read the story](#a-note-from-the-author).

![One date of a class: who is coming, who isn't, and an open spot for a leader](.github/images/class-date.webp)

| Calendar | Statistics |
| --- | --- |
| ![The week's classes by room](.github/images/calendar.webp) | ![Attendance by week and by class](.github/images/statistics.webp) |

<p>
  <img src=".github/images/student-home.webp" width="260" alt="A student's home page on a phone, with the next class and a button to say they can't come">
  <img src=".github/images/student-progress.webp" width="260" alt="A student's progress page on a phone: classes danced, styles and roles">
</p>

## What it does

- **School setup**: disciplines with ordered levels, rooms, terms, holidays,
  and a weekly timetable that refuses room clashes. One date can change time or
  room without touching the rest.
- **Students and enrolment**: leader, follower or both, class by class and
  term by term, with invitations by email and a four-step guide for the change
  of term.
- **Partners**: students enrol as a couple, class by class, or ask each other
  in the app and the school approves. On a bulletin board they look for people
  to enrol or practise with, by choosing options, never writing messages.
- **Absences**: students say they can't come, for one class or a whole trip;
  notice given in time earns a recovery class.
- **Open spots**: when a partnered class is unbalanced, students of the same
  level or above can take the missing role until it is even.
- **Teachers** get their own accounts, with their classes and rosters.
- **Prices and income**: per term, month, week or class, for couples, bundles
  by classes a week, and an income forecast. It takes no payments and issues no
  invoices.
- **Statistics** on attendance, balance and spots, with CSV downloads, a list of
  students who seem about to quit, and the ten who bring in the most.
- **Class notes and recap videos** for the students of each class, kept on your
  own hosting.
- **For students**: their classes, progress, badges, school challenges, events,
  and a calendar link for their phone.
- **Notifications on phones** when a spot opens, a class is cancelled or a
  partner can't come, without an app store: each person chooses between a
  notification, an email or both.
- **Your school's look**: light and dark, your own colour and logo, and skins
  that change colours, fonts and corners. Four come with the app and you can
  [make your own](docs/en/skins.md) and add it as a ZIP.
- **Spanish, English, French and German**, on phone and computer.
- **Two-step login**, database copies and a page that checks the installation.

Your students' data stays on your hosting: no analytics, and no fonts or
scripts loaded from elsewhere. The server itself makes two outside checks, for
new versions and for leaked passwords (it sends only the start of a scrambled
password), and both can be turned off. Notifications, for whoever turns them on,
reach their phone through the service of their browser's maker (Google, Apple,
Mozilla or Microsoft), encrypted so that it can't read them; a school can turn
them off too. When a manager opens the page that checks
the installation, it also looks up the email records of your own domain.

## Install it for your school

You need web hosting with PHP 8.3+ and MySQL 8 or MariaDB 10.6+. You upload a
zip, open the page and follow the wizard; no command line. Download
`twist-and-click-<version>.zip` from this repository's **Releases** page, not
GitHub's "Source code" files, and follow the guide:

| | Install and update | Manager's guide | Making a skin |
| --- | --- | --- | --- |
| English | [Install](docs/en/install.md) | [Manager](docs/en/manager.md) | [Skins](docs/en/skins.md) |
| Español | [Instalar](docs/es/install.md) | [Escuela](docs/es/manager.md) | [Estilos](docs/es/skins.md) |
| Français | [Installer](docs/fr/install.md) | [École](docs/fr/manager.md) | [Habillages](docs/fr/skins.md) |
| Deutsch | [Installieren](docs/de/install.md) | [Schule](docs/de/manager.md) | [Designs](docs/de/skins.md) |

The wizard can load a made-up example school to look around first.

## Run it from the code

You need PHP 8.3+, Composer, Node 22+ and pnpm 12.

```bash
# API, on http://127.0.0.1:8000
cd api
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve

# Web app, on http://localhost:4200, in another terminal from the repo root
pnpm install
pnpm start
```

Log in as `manager@example.com`, `teacher@example.com` or
`student@example.com`, all with the password `password`. The
[development guide](docs/development.md) covers the rest: tests, structure,
skins, emails and the API description.

## Contributing

Bug reports, translations and code are welcome: see
[CONTRIBUTING.md](CONTRIBUTING.md). Report security problems in private, as
[SECURITY.md](SECURITY.md) explains.

## A note from the author

This whole project has been developed entirely with AI (using Claude).

While that previous statement might raise some eyebrows 🤨, I must say that I
have been developing web projects for the last 21 years (I started back in those
early days when people used Flash, for those who remember what that was). The
last year and a half has been a wild rollercoaster with the arrival of AI, and
for me it has become the tool I have always needed.

Just one week ago (from the time that I am writing this note), I had a small
idea to start building "something" that, maybe, I could sell 💸 to some swing
schools that I know in my city. After a few days, that idea had grown a lot and
become what I like to call a "dance school manager". It really seemed like a
good thing that could definitely make some money very easily, but at some point
(maybe it was the Xmas spirit), I remembered how often dance schools struggle to
stay afloat (remember COVID anyone?), and the amount of time they spend managing
different things outside of the dance class, so I decided to make the whole
project open source and give it away to the dance community as my own Xmas 🎄
gift (yes, free forever).

I expect this project to be something I keep maintaining, but in any case, you
can always fork it or create your own versions. For now, until it gets tested
with more people, I have not added any payment features (so students don't make
any payments on the platform), but I plan to add that at some point in the
(hopefully) near future.

Feel free to contact me at twistandclick.manager@proton.me or on IG
@twist.and.click. I also accept free invites to swing festivals around the world or
private classes 😄.

Sincerely, Jorge V.

## Licence

Copyright (C) 2026 Dunos and contributors.

Twist and Click is free software under the [MIT licence](LICENSE). In short:
use it, change it, share it and even sell it, and publish your changes or keep
them to yourself. Copies must keep the copyright notice and the licence text.
It comes with no warranty.

The packages it includes keep their own licences, listed in the
`THIRD-PARTY-NOTICES.txt` of every release.
