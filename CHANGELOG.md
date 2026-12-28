# Changelog

Each version's notes are what schools read in Settings > System when it comes
out, so write them for a school, not for developers. Each starts with a plain
paragraph of up to 500 characters that sums the version up: that is the part the
app shows, and GitHub has the rest. The release build stops when the version in
`package.json` has no section here, or its section no such paragraph.

## 1.0.0

The first version of Twist and Click, a free, open source app for dance schools,
in Spanish, English, French and German. It keeps the timetable, who is in each
class, absences and recoveries, and lets other students take the open spots when
a class is short of leaders or followers. Teachers and students have their own
pages, on a phone or a computer. Each school installs it on its own hosting.

You need web hosting with PHP 8.3 or newer and MySQL 8 or MariaDB 10.6 or newer.
Download `twist-and-click-1.0.0.zip` below, not "Source code", and follow the
install guide:
[English](https://github.com/Teh-Experiments/twist-and-click/blob/v1.0.0/docs/en/install.md),
[Español](https://github.com/Teh-Experiments/twist-and-click/blob/v1.0.0/docs/es/install.md),
[Français](https://github.com/Teh-Experiments/twist-and-click/blob/v1.0.0/docs/fr/install.md) or
[Deutsch](https://github.com/Teh-Experiments/twist-and-click/blob/v1.0.0/docs/de/install.md).
The wizard can load a made-up example school, to look around first.

### For the school

- **Timetable.** Disciplines with their levels, rooms, terms, holidays and weekly
  classes. The app refuses two classes in the same room, and a single date can
  have another time, room or teacher, or be cancelled, without touching the rest.
- **Students and enrolments.** Leader, follower or both, class by class and term
  by term. Import a list, invite everybody by email, and go from one term to the
  next with a guide in four steps.
- **Class limits and waiting lists.** Say how many students each class takes in
  a term, and go over it when you decide to. Students can wait for a full class,
  and the app says when a place opens.
- **Couples.** Enrol two people together, or let students ask each other in the
  app and approve it yourself.
- **Prices and expected income.** Per term, quarter, month, week or class, with
  prices for couples and bundles by number of classes a week. The app takes no
  payments and makes no invoices.
- **Statistics.** Attendance, leaders and followers in balance, open spots, a
  list of students who may be about to quit, and the ten who bring in the most.
- **Events and class recaps.** Socials, workshops and parties, and what was
  covered in each class for its students: the teacher's notes and a short video,
  kept on your own hosting.
- **Your school's look.** Your logo and colour, light or dark mode, four skins,
  and your own as a ZIP.

### For students and teachers

- Students say they can't come, for one class or a whole trip. Notice given in
  time earns a recovery.
- When a class is short of leaders or followers, students of that level or above
  can take the open spot.
- On the school's bulletin board, students look for people to enrol with, to
  practise with or to create a choreography. They only choose from options, so
  there are no messages to supervise, and an email address is given only when
  its owner says yes.
- Students see their classes, levels, progress and badges, the school's
  challenges and events, and have a link for the calendar of their phone.
- Teachers see their classes and who is coming, mark who didn't come, and say
  when they can't teach.
- Each person chooses between notifications on their phone, emails or both, with
  nothing to download from an app store.

### Your data

- Everything stays on your hosting, with no analytics and no advertising.
- A copy of the database every day, two-step login, a log of what managers do,
  and a page that checks the installation and says what to improve.
- A person's data can be deleted for good when they ask.

### Good to know

- **iPhone and iPad.** Notifications and recap videos have been tried on Android
  phones, but not yet on a real iPhone. Notifications need iOS 16.4 or newer and
  the app on the home screen. If something fails there,
  [tell us](https://github.com/Teh-Experiments/twist-and-click/issues); the same
  news can always come by email.
- Times are out of 24 hours (20:00) in the four languages.
- It is under the MIT licence: any school can use it, change it and share it.
