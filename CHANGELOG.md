# Changelog

Each version's notes are what schools read in Settings > System when it comes
out, so write them for a school, not for developers. Each starts with a plain
paragraph of up to 500 characters that sums the version up: that is the part the
app shows, and GitHub has the rest. The release build stops when the version in
`package.json` has no section here, or its section no such paragraph.

## Unreleased

Free, open source software from now on, under the MIT licence. This version
adds a copy of the database every day, deleting a person's data when they ask,
two-step login as a rule for managers, a daily limit of emails, a substitute
teacher for a single date, notifications on phones, and many corrections to what
the app counts, keeps and says.

- Twist and Click is now free, open source software under the MIT licence:
  any school can use it, change it and share it, and keeps its own changes to
  itself if it prefers.
- **Notifications on phones.**
  - Students, teachers and managers can turn on notifications on their phone or
    computer, with nothing to download from an app store: open spots, cancelled
    and moved classes, holidays, partners, events, reminders to sign up and
    teachers who can't come. They arrive at once and open the page they are about.
  - Each person chooses, in My profile, between a notification, an email or both
    for each kind of news. Cancelled and moved classes come both ways until they
    take one off. Whoever has turned them on nowhere, or whose phone can't be
    reached, still gets an email, so nobody misses anything and your school sends
    fewer emails.
  - The bell at the top opens Notices: all that each person was told in the last
    30 days, with the note you wrote when you cancelled or moved a class.
  - The switches for the emails about events and partners are now among these
    choices, and keep what each student had chosen.
  - On an iPhone or iPad the app must be on the home screen first; it shows how.
  - The app suggests them once on Home, the invitation email mentions them, and
    Settings > School rules says how many people have them on. The manager guide
    has a new section to explain them to your students.
  - In Open spots, one button turns on the news of every class at once.
  - My profile lists the devices that get them, takes off a lost one and sends a
    test. Logging out or changing the password turns them off; on logging in again,
    the bell at the top is crossed out, and Notices turns them on again.
  - They travel encrypted through the service of the browser's maker (Google,
    Apple, Mozilla or Microsoft). What you write and partners' surnames are left
    out of them, since anyone can read a locked phone. Settings > School rules
    turns them off for the whole school, and Health says if the hosting blocks
    them. If your school has a privacy notice, the manager guide says what to add.
- **Fixes for two people doing the same thing at once, and for big schools.**
  - A spot given back by two managers at once, or by the student and a manager,
    is given back once, and the student is told once not to come.
  - A partner request taken back just as the partner says yes now tells the
    partner that it is off.
  - Deactivating a class while a student's role in it is being changed takes
    that student out too, and renewing a term no longer signs up again someone
    who was leaving the class at that moment.
  - Two recap videos of the same class finished at the same moment leave the
    later one, instead of deleting each other.
  - Copies of the database, putting one back and updates ask the hosting for
    more time, so a big school on slow hosting is not cut half way.
  - Pages that show past terms (My classes, a student's history) read them faster.
- **Who is told what, corrected after a round of trial use.**
  - A teacher added to a weekly class, or taken off it, is told, unless you untick
    the box.
  - When the school declines a partner request, the app asks first and then tells
    the students. A request taken back and sent again is announced again.
  - A class or a holiday cancelled and put back at once: only whoever heard that it
    was off hears that it is on.
  - Moving a weekly class after today's has been held gives the next date as the
    first one, not today.
  - A couple approved while both are already signed up for the next term go on
    together in it, and their first class is never one in a pause.
  - The button in a cancelled or moved class's email or notification opens that
    class, not Home.
- **Open spots from the number you choose.** Settings > School rules says how many
  leaders or followers must be missing for the spots to be offered, from 1 (as
  until now) to 6. With fewer missing, students neither see the spot nor hear
  about it; you still see who is missing.
- **Safer data, after a security and data protection review.**
  - The app saves a copy of the database every day and keeps a week of them.
    Settings > System > Health turns red when the daily copy stops, and amber
    when no copy has been downloaded for 30 days: the copies are on the same
    hosting as the app. The install guide explains how to rebuild the school on
    another hosting from a downloaded copy.
  - Downloading a copy, putting it back or deleting it asks for your password.
  - **Delete personal data**, on a deactivated student, teacher or manager,
    deletes for good what the school keeps about them; their classes stay in
    the statistics as "Deleted person". Settings > School rules can do it by
    itself for students who left years ago (off at first). Putting an older copy
    back does not bring them back.
  - Settings > School rules can require two-step login of every manager: one
    without it only reaches their profile until it is on.
  - The reason of a pause asks for one or two words and no medical details, and
    the manager guide has a new section, "Personal data".
  - Logging in and "Forgot your password?" take the same time whether the email
    is registered or not, and wrong passwords sent at the same instant are
    counted one by one.
  - Emails waiting to be sent are kept encrypted. Only the school's hosting
    account can read the configuration file, the logs and the copies, and
    Health says when that is not so.
  - The install wizard warns when the page is not on https, and the browser,
    not the server, checks that private files cannot be downloaded.
  - Other websites can no longer read the app's answers from a visitor's
    browser, and visits by people who never log in no longer pile up in the
    database.
- On the narrowest phones, the login page, Settings > System and any page that
  shows an event with a very long name no longer slide sideways.
- On a computer, **Contact the school** in the menu always lands on its card in My
  profile, also when the cards above it take a moment to load.
- **Fewer emails blocked or in spam.**
  - Settings > Email has a limit of emails per day too, for providers that count
    by day, and suggests both limits for Gmail, Hostinger, IONOS, OVHcloud and
    Brevo.
  - When the email provider says that its limit is reached, the outbox pauses and
    tries again every hour, instead of giving up on the emails.
  - Invitations sent one by one, test emails and security notices count for the
    limits and show in the outbox.
  - Settings > System > Health says whether the school's domain has SPF and DKIM,
    the records that prove its emails are genuine.
  - The install guide says what to do when the hosting blocks outgoing email.
  - Until a school sets up its email, changing an address or the email settings
    no longer writes long errors in the log.
- **Fixes from a last round of trial use.**
  - A discipline danced alone (type "Individual") can be saved again, and one
    whose classes have couples or partner requests can't become individual.
  - A teacher or a manager whose invitation could not be sent shows as "Not
    invited", with a button to send it.
  - A price with three decimals, such as 40,505, is refused instead of saved as
    forty thousand.
  - Someone who has not chosen a language gets the school's emails in the one
    the app shows them.
  - Two managers with the settings or the same event open no longer undo each
    other's changes: saving a page opened earlier leaves the rest as it is, and
    does not publish an event cancelled meanwhile.
  - Editing the note of a recap video keeps its lines.
  - The result of importing students counts every row left out, and says that the
    invitations are on their way, not sent.
- **Someone else can teach a single date.** From the page of the date, or from a
  teacher's notice that they can't come, choose another teacher or type the name
  of someone without an account. Whoever takes over sees that date in their
  calendar, with who is coming, and gets the emails about it; students see the
  new name; the other weeks stay the same.
- **Small improvements from the same trial use.**
  - When the school cancels a class, by hand or with a holiday, the student's list
    of recoveries says why the notice they gave for it is not one any more.
  - Change of term says who joined a class after being enrolled in the new term,
    where that class is missing.
  - Changing the school's time zone asks first, because the classes already held
    then show at other hours.
  - The install wizard keeps what was typed if the page is loaded again (never
    the passwords or the setup code), and time zones are found by typing a city.
  - The last day of a holiday starts as its first.
  - Settings > System > Health says whether PHP can open ZIP files, needed to add
    a skin from one.
  - In French, zero is written in the singular: "0 élève".
- **Fixes from a fourth round of trial use.**
  - Choosing a class to enrol a student on a phone no longer makes the window
    wider than the screen.
  - Deleting someone's personal data also takes their name out of the emails to
    their partners in the outbox, and they can no longer be given a class, a
    pause or a recovery from a page opened before.
  - Putting an older copy back no longer opens again the classes of students who
    had left, nor gives dates to teachers who had.
  - A substitute whose account is deactivated or deleted gives their dates back
    to the usual teachers, who get an email. The app says which dates first.
  - Once two-step login is required, a manager without it no longer reaches the
    events or the recap videos either.
  - Cancelling an event only cancels it: changes on the form that were not saved
    are no longer saved with it. An event warns when another one is in the same
    room at that time.
  - Deactivating a class with students says that they get no email about it.
  - Taking away a way of paying asks first when students pay that way, and
    choosing another one for new enrolments leaves the current students on theirs.
  - The attendance of each class and student is the second column of Statistics,
    in sight on a laptop, and the dates of a class count its own students.
  - The database copies show their day and time, and Health no longer complains
    about the log file by mistake, nor forgets a copy downloaded over a year ago.
  - With the keyboard, giving notice, opening the whole month or saving a form no
    longer sends you back to the top of the page.
  - The install guide says that without the old `APP_KEY` two-step login is off
    until each person sets it up again.
  - The questions before deactivating someone say their name, the email about a
    class that changes day says what happens to a notice given for it, and other
    texts are clearer.
- **Fixes from a review of the whole app.**
  - Deactivating a class takes its students out of it, after asking: they no
    longer count in the expected income, and can be enrolled in the class that
    replaces it.
  - A student added to a class by mistake and taken out before it was ever held
    leaves no trace: neither in its history nor in the income.
  - "Remove example data" works when the school has made classes of its own with
    the example rooms or disciplines, and keeps those.
  - A class with couples or partner requests can't be moved to a discipline
    danced alone, and a discipline whose couples have all been unlinked can
    become individual.
  - Two managers with the same event, class, student, teacher, room, term or
    discipline open no longer undo each other's changes: saving sends only what
    was changed.
  - A class that is back on before the email about its cancellation or holiday
    leaves the outbox is no longer said to be cancelled.
  - Whoever gives back an open spot is not emailed that it is open.
  - The language picked in the menu stays when the account had another one chosen
    in its profile.
  - An event held at the school asks for its room.
  - **Repeat** in an event adds the days before its last date too, and says when
    the event has them all.
  - The calendar names the right term in the week one starts.
  - A recap video opened without a connection offers to try again, instead of
    saying that it is gone.
  - A database copy made while others delete things keeps every row.
  - The notice of a new version is a short summary that reads well, and the links
    between the guides work on GitHub.
- **Fixes to what the app counts and keeps.**
  - A recovery can no longer be marked as used when the student has none left,
    whatever date is given for it.
  - Absence notices for dates covered by a pause, or after the student left the
    class, no longer give a recovery or use up the term's absences.
  - Changing a class in the evening, or adding a holiday for today, leaves alone
    the class already held that day.
  - Changing a term's dates and deleting a term or a class now say how many
    students, notices and spots go with it, and ask first.
  - Two people pressing the same button at the same moment can no longer enrol
    a student twice, use the same recovery twice or go past the absence limit.
  - An event that could not be loaded no longer shows an empty form that saved
    a second event.
- **More fixes to the records.**
  - Taking a student out of a class twice, or out of a term that is over, no
    longer deletes the classes they were in without asking.
  - Changing a role from a page opened a while ago no longer changes the classes
    already danced, nor counts the student twice.
  - A student who took an open spot and then joins that class, or starts a pause,
    is counted once: the spot is given back.
  - A class added in the evening no longer shows as held that same day.
  - Partners stay linked when an end date is put back to how it was.
  - A database copy that could not be written whole is not kept, and one that is
    damaged is refused before anything is deleted.
  - Changing the `APP_KEY` in `api/.env` no longer locks out whoever uses two-step
    login, nor breaks Settings > System.
  - A recap video that was published is no longer deleted when the connection
    drops at the very end.
- **Fixes to everyday use.**
  - Pressing Enter in the form of a new event saves the draft; it no longer
    publishes it.
  - A role or price that could not be changed, or that you decided not to, goes
    back in the list of the class.
  - A pause added, changed or deleted is still right after looking at another tab
    of the student.
  - Recovery codes work typed without the dash or with spaces, and phones show
    the whole keyboard for them.
  - Emails and open spot alerts go out on hostings that don't let PHP start other
    programs.
  - Partners hear about each pause on its own: deleting one no longer says that
    somebody is back when another pause, a notice or a cancelled class says
    otherwise.
  - Prices can have up to nine digits, for currencies that need them.
  - A student whose price the term no longer offers can be moved to another class.
  - Going back from a student or a class returns to the same week, room, term and
    filters.
  - A class that has started says "happening now", without buttons that no longer
    work.
  - Searching the students for "_" or "%" finds those signs, not everybody.
  - Whoever changes role in a class shows as having changed role, not as having
    left, and a partner on a pause is no longer said to have missed the class.
  - A cancelled date no longer offers to block its open spots.
  - Leaving the page while a recap video is being sent says that it was not
    published.
  - Questions before removing dates name only what is lost ("1 date, 2 absence
    notices").
  - A number that is too low or too high says which is the limit.
  - In German, the headings of the statistics tables no longer overlap.
  - The events page says when there is nothing coming up.
- **Income: confirmed and expected apart.** In a term to come, Statistics >
  Income now also counts the students who haven't renewed yet, until they do or
  you mark them as not going on. The chart and the tables show them apart from
  what is confirmed. Until now the forecast vanished when the first student
  renewed.
- **Fixes to the screens.**
  - **Cancel the event** asks before cancelling it and telling the students.
  - What you type in Settings > Email stays when another section is saved.
  - After an update, a page opened from a tab that was already open loads the new
    version, instead of nothing happening.
  - The switches for emails and for events in the calendar link are only shown
    once their real state is known.
  - Weekly classes in the managers' calendar name the teachers with an account.
  - **Add to my calendar** leaves out the dates of an event that are over.
  - Currencies without cents, such as the yen, no longer show them.
  - Tapping twice to take back a notice no longer shows an error.
- **Easier to use with the keyboard, a screen reader or a pale school colour.**
  - What the keyboard is on has a clear outline, on light and dark surfaces.
  - Links and other text in the school's colour are darkened when the colour is
    too pale to read, such as yellow.
  - The browser's tab says which page is open and the school's name, and opening
    a page takes the keyboard to it.
  - Screen readers say who a button is for (**Note absence: Ana Gil**), which
    field an error belongs to, how many students a search finds and what happened
    on each day of the Progress calendar, all in the school's language.
  - Pages can be printed: without the menus and in light colours.
  - Less movement for people who ask their device for it.
  - An app kept on a phone's home screen has the school's name.
- **Fixes to texts and guides.**
  - Texts with a number say "1 student" and not "1 students".
  - The guides name the settings and buttons as the app does now.
- **Fixes to hosting, database copies and updates.**
  - The install wizard never installs over a database that already holds a
    school, and the guide says what to do when it shows up again.
  - Putting a copy of the database back never mixes up two accounts, and old
    invitation links in it no longer work.
  - Big schools: copies need less memory, and long pictures or texts no longer
    stop one from being put back.
  - Pressing **Update now** twice runs one update, and the copy from before the
    first try is kept.
  - The wizard also checks for the PHP extensions `dom` and `session`.
  - Turning on two-step login logs out the other devices.
- **Fixes to spots, enrolments and dates.**
  - Nobody can end up in two classes at the same time through an open spot, a
    cover, a notice taken back or a new enrolment.
  - A cancelled date can't come back if its room is taken by then.
  - Students who changed role in a class count once in lists and totals.
  - Inactive students can't be marked or enrolled again from an old page.
  - With bundle prices, the price stays the same whichever class is left first.
  - Dates have to be between 2000 and 2099, so a slip in the year is caught.
  - A teacher whose class was taken away can no longer finish uploading a recap
    video to it.
- **Fixes to what people see.**
  - Moving quickly between weeks, terms, years or periods always ends on the one
    chosen last.
  - A page that could not be loaded says so and offers **Try again**, instead of
    looking empty or loading for ever.
  - A switch that could not be saved goes back to how it was.
  - Pages left open overnight move on to the new day, and "in 5 hours" counts
    down.
  - When someone else logs in on the same device, nothing of the person before is
    shown, not even for a moment.
  - Searching for a student works without accents: "alvaro" finds Álvaro.
  - Importing students knows the usual column names in French and German too.
  - When a password or a date is refused, the reason is always on screen.
  - "Log out" works after the session has expired, and says so when it fails.
  - A school that set up its email in Settings can again tell people about a
    holiday when adding it.
  - The teachers' calendar says who teaches each class again.
  - The pencil on a class in the calendar works while the page is still loading.
  - The calendar no longer tells a school that is set up to create rooms first,
    nor says "no classes" while a week loads.
  - The example school has an open spot its student can take on any day of the week;
    on some there was none.
- **Fixes to enrolments, pauses and settings.**
  - Copying enrolments to another term follows the same rules as enrolling one
    by one: nobody ends up in two classes at the same time, and in a term that
    has already started they join from the next date. The app lists who could
    not be enrolled and why.
  - Students on a pause are no longer offered open spots nor emailed about them.
  - A student's partner now also gets an email when a pause changes or is
    deleted.
  - A term can last a year at most, so a slip in the year no longer fills the
    calendar with thousands of dates.
  - Saving the appearance or the recap videos no longer undoes what another
    manager changed in the school rules, nor clears what you had typed there.
  - Going back to the previous version after an update no longer stops at the
    update screen (from this version on).
  - Error messages are always in the language of the screen, and name each field
    as the page does: some still came out in English.
  - Emails about an event no longer list dates that have gone by, and those in
    German no longer lose the first number of a run of days ("1. Februar –
    3. Februar"). Security emails write the date as people read it.
  - After an update, emails always use the new texts: their plain text version
    could stay as it was before.
  - In Spanish, the people who run the school are called "gestor" everywhere:
    some pages, emails and the guides said "responsable".
  - The activity log is also cleaned after a year on hosting without a scheduled
    task.
  - In the Americas, a badge earned with a recovery has the right day, not the
    one before.
- **Fixes to database copies, pauses and the timetable.**
  - Putting back the oldest copy in the list works: it was deleted just before.
  - After putting a copy back, everyone keeps their own password, also when an
    email address has passed from one person to another since.
  - The recap videos added since a copy are kept for 30 days after putting it
    back, in case you undo it.
  - A pause deleted and added again no longer shows an error when the student has
    a partner.
  - Schools in India, Argentina, Ukraine and other places whose time zone
    changed name can choose it, in the install wizard and in Settings.
  - Two managers saving classes, terms or holidays at the same moment no longer
    leave a class with its dates on another day.
  - Two people doing something at the same moment no longer get an error.
  - Moving a class to an earlier hour that has already gone by leaves today's
    class at its old hour, instead of counting it as held.
- **Fixes to records and counts in rare cases.**
  - When a cancelled class is put back on, a student who had taken a spot in
    another class at that hour gives it back, instead of counting in both.
  - A weekly class can't be put in a room where another class was moved for one
    day.
  - A couple you have unlinked stays apart when one of them leaves the class and
    comes back.
  - **Swap their roles** on a page opened a while ago no longer changes the roles
    of two people who are not a couple any more.
  - Income: with a price per class, the dates a student is on a pause for are no
    longer counted. While only one of a couple has renewed, both still count at
    the price for two, so the forecast no longer jumps up.
  - An evening somebody covered before joining the class counts once in the
    statistics.
  - Two managers who deactivate each other at the same moment can no longer
    leave the school without managers.
  - The same thing saved twice at the same moment is saved once, with one email
    to each person, and no longer shows an error.
  - With a slow email server, no email goes out twice.
  - Copying a term's enrolments to the next one no longer fails when a couple has
    somebody without a role, enrolled before their discipline had leaders and
    followers. They are copied, and linking them asks for the role first.
  - A weekly class can't move to another room when one of its dates, with an hour
    of its own, would then share the room with another class.
  - A couple is no longer linked on days when both have the same role, after one
    of them left the class and stayed longer in the end.
- **Fixes to pages, prices and the import.**
  - Prices can be typed with a comma or a point for the cents, whatever the
    browser's language. In an English browser a comma used to be dropped without
    a word: 12,50 was saved as 1250.
  - The import of students says before you press **Import** how many will be
    created, and how many are already in the app, repeated or not valid.
  - **Resend invitation** and **Duplicate** (events) can't be pressed twice by
    mistake.
  - Settings > System asks for the health and the activity each time you open it,
    and keeps the source code address you are typing when another card is saved.
  - Going back to the students, the events or the recaps returns to the same
    filters, also after looking at another page on the way.
  - The install wizard gives the school the language you chose for the wizard,
    unless you pick another.
  - Names of events without spaces no longer make the page wider than the screen,
    and on small phones the button to take a spot fits in its card in every
    language.
- **Smaller fixes to texts and to what is typed.**
  - A holiday can last a year at most, so a wrong year in its last day no longer
    cancels every class for decades.
  - Counts of one are right: "1 student created", "1 class held", and so on, in
    the four languages.
  - The page of a weekly class says that a single date can be moved or cancelled
    from the calendar.
  - Messages in English name every field ("server", not "db.host").
  - Putting back a copy saved before an update does again what the update did to
    the data.
- **Fixes to saving, partners, prices and the import.**
  - While something is being saved, its window can't be closed: **Cancel** looked
    as if it had stopped what was already done.
  - A holiday can't be saved before the app shows which classes it cancels, so
    the emails are never left out by going fast.
  - Nobody hears that their partner is coming after all when, in the ten minutes
    until that email leaves, the class is cancelled, a pause is added or they are
    no longer partners.
  - Two partner requests for the same class can't both be accepted.
  - Putting a copy of the database back no longer stops the calendar links made
    after that copy.
  - When a cancelled class is put back on, a student who has another spot at
    that hour by then no longer gets an email saying that they are expected, and
    the message about freed spots counts only those of other classes.
  - Importing students: a stray quote in a name no longer swallows the rows after
    it.
  - In currencies with three decimals, such as the Kuwaiti dinar, 12.500 is read
    as twelve and a half, not as twelve thousand five hundred.
- **Fixes to the timetable, emails and hosting.**
  - Moving a class or one of its dates to another hour, or making a class active
    again, gives back the spots its students had taken in other classes at that
    hour, and says how many.
  - When a new hour has already gone by today, the app says that today's class
    stays at its old one.
  - Income: in a couple where one renewed with somebody else, the other is
    expected at the price for one. A student who changed role counts as one
    enrolment.
  - Emails about a class or an event that was deleted before they left are no
    longer sent, nor shown as failed.
  - Two people saving at the same moment no longer get an error in the places
    where that could still happen.
  - The guide from one term to the next no longer shows an error when another
    manager deletes a class at that very moment.
  - A full disk can no longer leave the app closed when **Force HTTPS** is turned
    on or off.
  - Badges and timetable changes are brought up to date whatever minute your
    hosting runs the scheduled task at.
  - A student who has just been deactivated can't be added to cover a class.
- **Fixes to the screens on a phone, and to what the app accepts.**
  - A student's page and Settings > System fit the width of a phone in every
    language, and the names in the list of teachers keep the whole line.
  - The link back to the students keeps your search, also after opening the same
    student twice.
  - When the session ends with a window open, the window closes instead of
    covering the login page.
  - A link to something that was deleted says so, instead of asking you to check
    your connection.
  - "Invitation sent on" gives the day in the school's time zone.
  - The email about an event that is left without dates says so, instead of
    announcing new dates and giving none.
  - An email with an unfinished domain, such as "ana@gmailcom", is refused when
    you add a person or import a list.
  - A logo or an event poster that isn't really a picture is refused.
  - "A recovery lasts 1 day" reads right in the four languages.
- **Fixes to logging in, clashes, recoveries and pauses.**
  - After a session ends, logging in again opens the app: the login page could
    stay on screen after the right password.
  - Adding or changing a class says which students and teachers would end up with
    two classes at the same time, and asks before going ahead.
  - A student can no longer withdraw a notice once its recovery is marked as
    used, which left them with a recovery too many. The school still can.
  - The date a recovery is used on can't be later than your last term, so a slip
    in the year is caught, and it shows the year when it isn't this one.
  - The classes a student has left leave out those they can't come to and those
    on a pause.
  - A partner request waiting for the school says which term it is for, and can't
    be sent when the class has no dates left in that term.
  - A student on a pause sees why there are no open spots for them, and until
    when, instead of just an empty list.
  - A student who loses open spots because of a pause gets an email saying which.
  - A term whose name already says its months no longer repeats them.
  - A calendar link with a date that doesn't exist opens the current week.
  - Names can no longer contain invisible characters.
- **Fixes to class changes, partners, absences and emails.**
  - When a form is refused because of one field, such as a room already taken,
    changing another field that settles it lets you save.
  - Moving a class to another day of the week tells you first when it removes a
    date with a time or room of its own, and the email about the change says
    which dates are off.
  - Past terms keep the day, time and room a class had then.
  - Students get an email when you move them to another class, unless you untick
    it, and when you take back an open spot of theirs before the class.
  - Partner requests: nobody can say yes when the class has no dates left or
    both have the same role; a yes can be changed to a no until the school
    approves it; taking a request back tells the other person; and a request left
    unanswered at the end of the term says so instead of disappearing. The email
    to new partners gives the day, time, room, role and first class.
  - A student who can't withdraw an absence notice sees why, and is told
    beforehand when a notice makes up for a recovery already used.
  - Removing an absence asks first when its recovery is already used or someone
    has taken the place.
  - A cancelled date says who was expected, not who is coming, and its notices no
    longer look as if they counted.
  - Cancelling a class already over offers no email.
  - "I'll be away" shows the classes again when one changed while it was open.
  - An event can't end hours before it starts, and **Repeat...** refuses a last
    day before the first.
  - A double click no longer opens and closes a dialog, or records an absence
    and then complains that it is there.
  - Smaller ones: initials with an emoji in the name, "1 taken" instead of a
    plural, notes a teacher made say so, and no security email when only the
    capitals of an email address change.
- **A security review of the whole app.** What changes for you:
  - Two-step login: after five wrong codes the app takes no more for a while,
    even if the password is typed again, and emails the person, since someone
    may know their password. Update soon if your managers use it.
  - Adding a manager asks for your own password, and the other managers get an
    email when one is added or reactivated.
  - Names can no longer contain web addresses or line breaks, so nobody can
    slip a link into an email the school sends about them.
  - A student or teacher who says they can't come, changes their mind and
    changes it again no longer sends an email each time: a change of mind
    waits ten minutes. Password emails always go out first and have room kept
    in the hourly limit.
  - Changing the email in My profile asks for the password before saying
    whether the address is taken. A new password also stops the old link to the
    calendar: ask for a new one in My profile.
  - **Force HTTPS** now covers everything the app sends and receives, not only
    its pages.
  - Database copies and recap videos are never kept by caches between the
    school and the person.
  - The install wizard says so when it could not check that private files are
    closed, instead of showing it as fine.
  - On nginx, copy the new `nginx.conf.example`: some rules changed.
- Fixed: importing a long list of students could run out of time and import
  nobody. Lists of hundreds now take a few seconds.
- **French and German.** The app, its emails and its guides are now also in
  French and German. Each person picks their language, shown with its flag, on
  the login page, in the menu or in their profile, and the school its default
  one in Settings > School rules.
- **You choose who can use two-step login.** Settings > School rules has a switch
  for students and another for teachers, both off to begin with: it is a bit of
  a hassle for them. Managers can always use it, and whoever already has it on
  keeps it. If a student or teacher changes phone and cannot get in, turn it off
  for them on the student's page or in School > Teachers.
- **Choose who links partners.** If your school prefers to do it itself, turn off
  **Students can choose their partner** in Settings > School rules. It is on, as
  until now, unless you change it. Requests already sent carry on.
- **Partner requests on Today.** Managers see who wants to be partners right
  under Needs attention, and approve or decline there without going to
  Enrolments.
- Fixed: on phones, today's classes on Today no longer run off the side of the
  screen.
- **My classes, easier to use.** "I'll be away", "My absences" and the calendar
  are now at the top of the page, under the partner requests. Pointing at a
  date's square shows its day and how it went, and a class says how many dates
  are left only once its term has started.
- Log out has its own colour in the menu and in the profile.
- Fixed: on phones, a section opened from **More** started halfway down
  instead of at its top.
- **Source code link.** The app is open source, so the login page and Settings >
  System can link to its code. A school that changes the code and wants to
  share its version can write its address in Settings > System > Source code.
- **One mode, light or dark, for the whole school.** In Settings > Appearance,
  turn off **Each person chooses light or dark** and pick the mode everyone
  sees: light, dark or same as the device. The switch then disappears from
  people's profile and menu. It stays on until you change it.
- **Safer change of email account.** When someone changes the school's email
  account, the warning to every manager now goes out through the account you
  had. It was going through the new one, where whoever changed it could stop it.
- Emails: people with no language of their own are always written to in the
  school's, whoever invites them. Notes keep their line breaks, Spanish dates
  read "martes 12 de enero", the heading follows the school's name when you
  change it, and phones and watches that show only plain text no longer see
  stray `\` marks.
- **An email when a cancelled class is back on.** Undoing a cancellation now
  asks first and offers to email the students and teachers, with a note.
  Shortening or deleting a holiday offers the same: each person gets one email
  with their classes that take place after all.
- Fixed: database copies and "Update now" failed when the school's MySQL user
  could also see another database.
- Settings > Email accepts a server that needs no user or password, also after
  having used one that did.
- **Change of term**, a guide in four steps: create the new term, mark who
  goes on and remind those who have not said, enrol all of them at once, and
  check the classes that are short of a role, nearly empty or too full. Today
  shows it under Needs attention from four weeks before a term ends (from the
  middle of it, in monthly terms), and it is always in Enrolments and in
  School > Terms.
- **Fill a missing place yourself**: when a date is short of a leader or a
  follower, **Add someone** on its page puts a student there just for that
  day, even before the notice deadline or with open spots turned off. It lists
  first those with the right level and role, and can email the person you add.
- **Find a place in a class**, in Enrolments: choose a level and a role, and
  the classes that need that student come first, then those with room, those
  that would be left uneven and those that are full.
- **Change the time or room of a single date** without touching the weekly
  class, from the date's own page. It checks that the room is free, can email
  the students and teachers what changes, and everyone sees on that date what
  is different and what is usual.
- **The school's phone and email**: add them in Settings > School rules and
  students and teachers find them in My profile, in the menu and where they
  may need to ask. Only people who are logged in see them.
- **"I'll be away"**: a student picks two dates and gives notice for all their
  classes in between at once, seeing which are in time.
- **Teachers can record an absence** a student tells them about before the
  class, and say **"I can't teach this class"**. Managers get an email and see
  it first under Needs attention until they mark it as sorted out; students see
  nothing.
- **Move a student to another class** in one step, from their page: out of
  one and into the other from the next date, in the later terms too, paying
  the same way.
- **Holidays say what they cancel before you save them**: which classes, and
  how many students and teachers. You can send each of them one email with
  their cancelled classes.
- **Mark as left** on a student's page, instead of a box in the form. It says
  what happens, and **Reactivate** brings them back.
- **Students' Home: the next 14 days are now right below the open spots**, and
  can be folded by anyone who doesn't want them there. The first time, a card
  explains how the app works, and all their email switches are together in My
  profile.
- Phones set to large text: Home, My classes and Progress no longer run off the
  side of the screen.
- **Needs attention** on Today comes first on phones, with one line per class
  and today's classes first. Once the school is set up, the list of steps gives
  way to a line that says so.
- Teachers see today's classes first, and how many are coming in words. The
  class page says what to do about someone who is not on the list.
- Enrolling: the role starts from the one the student usually dances instead
  of always follower, each way to pay shows its price, and taking someone out
  of a class always asks first.
- Partner requests: approving before the partner has answered now says so and
  asks first. A pause that runs into the next term emails the partner once
  per class, not once per term.
- Drifting away no longer lists students who joined less than two weeks ago.
- Statistics: attendance by class says under each class how many students it has.
- Calendar: a week before the term says when it starts and takes you there.
- Settings > Appearance reminds you, while you try out colours, that nothing
  is saved yet.
- Installing: the database is tried on its own step, with a plain message
  about which detail to check. The email step is done once an email has really
  been sent.
- **Change a weekly class from a date you choose.** The class form now asks
  **From which date** a new day, time, length or room counts, so you can
  prepare next month's change today and the classes before it stay as they
  are. It says how many students the change affects and can email them and
  the teachers what changes. Students also see it in My classes. A new class
  can start on a later date too.
- **Copy from another term, student by student.** Before copying enrolments
  you now see every student with their classes and a tick each. Once people
  are signing up for the new term, those who have not are listed apart and
  start unticked, so nobody is enrolled without having said yes.
- Students: a new **Not invited** state shows who has never been sent an
  invitation, with a button to invite them all at once. They used to look
  the same as active students.
- Students can read how recoveries work in My absences and Spots: how they
  are earned, that the school agrees each one with them, and that taking an
  open spot does not use one up.
- "I can't come" now names the class, day and time before the student
  confirms, and says when a notice can no longer be taken back.
- Cancelling a class: the buttons now read "Yes, cancel the class" and
  "No, keep it", and the form says what students will see.
- The email to choose a new password, and its button and small print, now
  come in Spanish for schools and people who use the app in Spanish.
- Events: when something is missing, Publish takes you to it and says what
  it is in your language. On phones the date and times no longer run off the
  screen.
- Partner requests stay with a student who changes their email address.
- Pages open at the top, and **Add them to my calendar** goes straight to
  the calendar link.
- **The app is now called Twist and Click**, and has its own logo. The new
  name is in the browser tab, the guides and **Settings > System**, where you
  can see the logo too, and the tab and a phone's home screen show its icon.
  Your school's own name and logo stay where they were, on the login page, in
  the menu and in the emails. The file you download is now called
  `twist-and-click-x.y.z.zip`. Copies of the database made by an earlier
  version cannot be restored in this one, so make a new copy after updating.
- **A new skin, Twist and Click**, with the logo's colours and lettering: dark
  plum, red and yellow on cream. Choose it in **Settings > Appearance**. Your
  school keeps the skin it has until you change it.
- **My classes** for students: a new section with a card for each of their
  classes. There they can say they can't come to the next date, ask for a
  partner and see how many classes they have danced this term. Each class
  opens a page of its own with the dates to come, how the last five went, the
  recap videos and their figures term by term, also for classes they took
  before. On phones it takes the place of Events in the bottom bar, and Events
  moves to More.
- On phones, a student's Home now starts with what needs an answer: after the
  next class come partner requests and the open spot they can take, then
  events, recaps, badges and challenges, their figures and the coming days.
- **Your own skins.** Settings > Appearance now has **Add a skin (ZIP)**, so
  your school can wear its own colours, fonts and corners without waiting for
  a new version of the app. Install as many as you like, try each one on
  before saving, and remove those you no longer want. Whoever looks after your
  hosting can also copy a skin's folder to `api/storage/app/skins`. Updates
  leave them alone. The new guide **Making a skin** shows how to make one with
  a small text file and a folder for its fonts.
- **Recap videos**: teachers and managers can add a short video to a class once
  it has ended, and its students watch it later in a new **Recaps** section,
  also those who missed the class. Turn it on in **Settings > Recaps**, where
  you also choose how long videos stay (60 days at first, or with no expiration
  date) and how much space they may take (5 GB at first). The videos stay on
  your own hosting, and the app makes them smaller before sending them. Before
  you turn it on, read **Recap videos** in the manager's guide about permission
  from the people on camera. On your own server with nginx, see the last part
  of the installation guide.
- **Students with a partner.** In classes with leaders and followers you can
  now enrol two students together, or join two who are already in the class,
  from Enrolments or the student's page. It goes class by class, so someone
  can have one partner in Lindy hop, another in Balboa and none in the rest.
  Each row shows who dances with whom, the class list on the day does too,
  and copying to a new term keeps the couples who go on.
- When a student can't come, their partner gets an email and sees it in the
  app. The partner is still expected in class. Students can switch these
  emails off in My profile, and nobody is told the reason for a pause.
- Students can ask for a partner themselves, with the partner's email. The
  partner accepts in the app and you approve it at the top of Enrolments.
- **Prices for couples.** In School > Terms > Prices, set what two partners
  pay together for a class (72 € a month instead of 40 € each, say). Each one
  owes half, and Statistics > Income counts it. Leave it empty and nothing
  changes.
- Student page: change each class right there, without going to Enrolments.
  Pick the role, and how they pay when the term has more than one price, or
  press the calendar button to correct the first and last day.
- Enrolments: an open class now shows its students in their own card on a
  shaded panel, so they stand apart from the classes around them. Each row
  has the student's initials and, in classes with leaders and followers, a
  stripe in the role's colour from the balance bar (blue for leaders, purple
  for followers, grey for both).
- Enrolments: changing a student's role and then back again before their next
  class no longer leaves them in the class twice, once as having left.
- Dates and times that may be left empty, such as a student's last day in a
  class, now have an X beside them to clear them in one click. Clearing them
  with the keyboard works too: the form kept saying "Check this value" once
  the field was empty.
- Small dropdowns inside a list, such as how a student pays in Enrolments,
  now open as wide as their longest option ("Por periodo entero" was cut
  off), and an option too long even then ends in "…".
- Students: a new **Not renewed** tab lists who was dancing until the end of
  the term before but has no class in the term you are looking at (with the
  disciplines filter going by what they took then). Hover a discipline badge
  to see the levels too ("Lindy hop · Intermediate 2"). Tick students, or
  use everyone the filters show, to email them a reminder to sign up for the
  term with a note of yours, send the invitation again to those without a
  password, or download them as a CSV spreadsheet.
- Students: clicking a student right after typing in the search box always
  opens their page. Before, the search could go out at that moment and leave
  you on the list.
- Student page, Levels: for a style with many levels, the small level
  meter no longer runs under the level's name, and for a style with a single
  level it no longer leaves a wider gap before the name.
- Students: the list now has pages of 25 instead of a Show more button, and
  a column with each student's disciplines as small coloured badges with
  their initials (hover one for its name). Pick another term at the top to
  see the classes, absences and disciplines of that term: with next term and
  the No classes tab, you see who has not signed up yet. Filter by one or
  more disciplines, or open the new Enrolled tab. Opening a student and
  coming back keeps the page, filters and order you had; Clear filters
  starts over.
- Logging in no longer fails with "too many attempts" when several people at
  the same place (the school's wifi, for example) open the app within a
  minute. Each limit now counts only its own action: browsing the app no
  longer uses up a manager's test emails, invitations or backups either.
- Progress, for students: the badges they pinned to their profile now sit in
  a box at the top of Badges, each with a button to take it off, and their
  rows in the list are tinted with a "Pinned" tag. The pin button is filled
  when a badge is pinned.
- Progress, for students: in the last 12 weeks, a day with two or three
  classes splits into one stripe per class in its style's colour, so the
  calendar shows how many classes and which styles at a glance.
- Events: a new Events section for socials, parties, practices, workshops,
  festivals and the like. Add a poster, one date or many (Repeat fills in
  weekly, fortnightly or monthly dates), a room or a place elsewhere with a
  map link, a price, and the link to your own sign-up form or ticket page.
  Students and teachers see them in Events, the next ones on Home, in their
  calendar link and with a dot for new ones; managers see them on the
  Calendar and Today. Students get an email only when you tick it, and can
  turn these emails off. The three example schools come with events.
- On phones, the students' bottom bar is now Home, Spots, Events, Progress
  and More (My absences and My profile are under More).
- On phones, the bottom bar is a shade lighter than the dark cards and has a
  thin light edge, so it no longer blends into them when you scroll. With the
  Bosque skin, the current tab is lime.
- Discipline colours: in Setup > Disciplines, each discipline can keep the
  colour your school already uses for it. Pick one of the ready-made colours,
  choose any other or type its code (#RRGGBB), or leave it on Automatic as
  before. The colour tints its classes on the calendar, Today, the student
  pages and the income chart. The Bosque Swing example school has a colour
  chosen for each style.
- Skins: Settings > Appearance offers three looks for the whole app, each
  with its own fonts, colours and corners: Escenario (the usual one), Bosque
  and Cabaret. Nothing else changes, and a school colour still goes on top
  if you pick one.
- Bundles: a term's prices can include bundles by number of classes a week
  (for example 1 class 45 €, 2 classes 80 €, 3 classes 110 € a month), and
  Statistics > Income counts them.
- The example school is now called Swingeando, and the install wizard offers
  two more: Bosque Swing (50 students, a price per term) and Cabaret Swing
  (100 students, priced with bundles), each with its own skin. All three are made up.
- Drifting away: Today lists the students who may be about to quit (missed
  their last classes, coming much less than before, not in the next term
  yet, or not back this term), with a button to email or call them and
  **I got in touch** to take them off the list for a month.
- Pauses for an injury or a long trip, on the student's page: on those dates
  the student is off their class lists, their spot opens for others, and
  nothing counts for or against them (absence limit, runs of weeks, badges).
- Teachers get an email when one of their classes is cancelled, and a
  calendar link with the classes they teach in My profile.
- Challenges: goals the whole school, or one class, reaches together, made in
  School > Challenges. Students see the total and their own part; nobody is
  ranked.
- Students can set a goal for the term on their Progress page, and near the
  end of each term make a picture of their term to share or keep.
- Progress for students: a new Progress page shows each student, like a gym
  app would, the classes they danced this term, this year or ever, their time
  on the floor and the styles and roles they dance, in a dark panel that
  changes with the period they pick; and under it what never changes with the
  period: a calendar of the last 12 weeks, classes per week, their levels and
  their personal bests.
- My levels: students see, on their Progress page and in My profile, their
  level in each style and, where they dance with a partner, in each role on
  its own (advanced as a leader, beginner as a follower), as a staircase of
  the style's levels with the levels they went through before. It comes
  from the classes they are in, so there is nothing to fill in.
- A student's page, for managers, is tidier: Details opens with their levels
  at a glance and shows only what is current (classes of this term and the
  next, this term's absences, recoveries, contact and pauses); a new History
  tab keeps the earlier terms with their classes and absences and the levels
  they went through; and their badges have a tab of their own.
- Students and teachers see their pages as wide as the managers' on a
  computer, with a side column where it helps. On a phone nothing moves.
- Achievements: students earn badges by themselves for coming to class,
  dancing weeks in a row, covering open spots, giving notice in time, trying
  styles, moving up a level and staying with the school. Sixteen badges, no
  points and no rankings; only each student and the school see them. Giving
  notice in time never costs anything: it pauses a run instead of ending it.
  Badges already earned arrive with their real dates. Switch everything, or
  each group of badges, on or off in Settings > School rules (on to start
  with). Each student can also hide theirs in My profile.
- The school's own badges: make badges in School > Badges (student of the
  month, festival crew...) and give them to a student or a whole class.
- The example school now has a year of classes behind it, so there is
  progress and badges to look at.
- Teacher accounts: teachers see the class calendar (all of it, or only their
  classes, as the school chooses) and mark students who didn't come without
  giving notice. Classes are given teacher accounts in the class form; teacher
  names typed before can each become an account in School > Teachers.
- Prices and income: each term has prices per weekly class, charged for the
  whole term, per quarter, month or week, or per class date, and can offer
  several (say 50 € a month or 140 € a quarter, cheaper at once), each student
  paying the one picked when enrolling them. Classes can have their own
  prices. Statistics > Income shows what the school should take in
  month by month (split by dance discipline, with the students as a line
  above the bars), by quarter and by discipline, with a forecast for terms nobody has enrolled in yet. The currency is in Settings > School rules.
- Dark mode is easier to read with every school colour: the menu, the phone
  bottom bar and the top of each screen now stand out clearly from the page,
  menus and dialogs sit visibly above the cards, and buttons and links in the
  school colour stay readable even with very dark or grey colours. Grey-blue
  school colours no longer turn reddish.
- Faster: the app opens sooner (less to download before the first screen),
  Statistics, the students who may be drifting away and challenge progress
  are counted once and kept until an absence, enrolment, class or date
  changes, and moving between Today, Calendar and Events no longer loads the
  events again each time. New installs keep their cache in files; an
  existing school can do the same by changing `CACHE_STORE=database` to
  `CACHE_STORE=file` in `api/.env`.
- Faster with many students and classes: Today loads in fewer steps, a
  class's statistics are kept like the rest of Statistics, the calendar and
  dashboards look up dates faster, and Setup > Badges sends only the latest
  students for each badge (**Show more** brings the rest). The students list
  draws 50 at a time, with a **Show more** button at the end.

## 1.0.0

The first version: calendar, students, absences and recoveries, statistics and
emails for a dance school.

- First version: school setup, calendar, students and enrolments, absences and
  recoveries, open spots, statistics, email outbox, database copies and the
  install health panel.
- Safer logins: limits per account, a check against leaked passwords and an
  optional two-step login with an authenticator app.
