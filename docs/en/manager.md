# Manager's guide

This guide explains how to use Twist and Click as a school manager: what to set
up first, the day-to-day work and what students see. To install or update the
app, see the [Install guide](install.md).

## First steps

On a computer the menu is on the left: day-to-day screens at the top
(**Today**, **Calendar**, **Students**, **Enrolments**, **Events**,
**Statistics**) and the
**Setup** group below (**School**, **Settings**). On a
phone, the bar at the bottom has **Today**, **Calendar** and **Students**, and
the rest is under **More**.

Set up the school in this order, because each step uses the one before:

1. **School**: disciplines with their levels, rooms, terms and holidays.
2. **Calendar**: the classes that repeat every week (**New class**).
3. **Students**: add them and send them the invitation.
4. **Enrolments**: put each student in their classes for the term.

If you installed the example school, look at how it is set up, then remove it
in **Settings > System > Remove example data**.

On every screen, if you go away or close a window with changes you haven't
saved, the app asks first; **Keep editing** leaves everything as it was.
**Cancel** closes the window without asking. If **Save** finds something
missing, it takes you to it.

## School

**Disciplines and levels.** A discipline is a dance style, for example Lindy
hop or Tango. It can be:

- **Partnered**: students dance as _leader_, _follower_ or both. The app counts
  how many of each role every class has.
- **Individual**: no roles, for example Solo jazz. If you make it partnered
  later, its students have no role yet: the app asks you first, and
  **Enrolments** marks those classes until you say who leads and who follows.

Each discipline has its levels. Drag them into order from easiest to hardest:
the order matters for open spots. Each discipline shows its weekly classes and
students this term, and each level its students. Click a discipline or a level
to change it; **Delete** is inside that form.

**Rooms.** Two classes cannot be in the same room at the same time. Each room
is a card with its capacity, how many weekly classes and hours a week it holds,
and its fullest class this term against the capacity ("15 of 20 places taken").
**See in the calendar** opens the calendar on that room.

**Terms.** A term is how long an enrolment lasts: monthly, bimonthly or
quarterly. Weekly classes become dated sessions for every week of the term.
Terms cannot overlap, and a term can last a year at most. The current term comes
first, with how far it has got ("Week 12 of 14 · 12 days left"), then the next
ones and then, folded away, the past ones. Each card shows its weeks, class
dates, dates off for holidays and students enrolled. A yellow notice warns when
there are days between two terms that no term covers: there are no classes on
those days.

**Students per class**, in the form of a term, folds out the list of classes to
say how many students each one takes in that term. Leave a class empty to use
its room's capacity, shown in grey. The number can be lower or higher than the
room's. A new term starts with the numbers of the latest one. It never stops
you: you can enrol more students than that, and **Enrolments** says how many are
over the limit.

The **Prices** button on a term's card sets what each weekly class a student is
enrolled in costs, in one or more **ways to pay**: **for the whole term**, **per
quarter**, **per month**, **per week** or **per class** (each class date;
holidays and cancelled dates are not charged). So each school charges its own
way, and can offer, say, 50 € a month or 140 € a quarter, cheaper for paying at
once. Someone in for part of a month or quarter pays their share. With more than
one way to pay, you choose the one new enrolments get. The same dialog lets
classes that cost something else (a 90-minute class, say) have their own price
for each way to pay. A new term copies the prices of the one before. With prices
set, **Statistics > Income** works out what the school should take in. The currency
is chosen in **Settings > School rules**.

**Bundles** price by how many classes a week a student takes, as many schools
do: for example Single (1 class) 45 € a month, Double (2 classes) 80 € and Full
(3 classes) 110 €. Add them under **Bundles** in the same dialog, with a price
for each way to pay except per class: a bundle is for so many classes a week,
not for each date. A student in more classes than the biggest bundle gets the
biggest one plus the bundles that fit the rest (5 classes = Full + Double), and
classes no bundle covers cost the normal price. Classes with a price of their
own stay outside the bundles.

**Couples** can pay less than two people on their own. Under **Couples: two
partners together**, in the same dialog, type what the two pay together for one
class, for each way to pay: 72 € a month, say, instead of 40 € each. Each one
owes half. Leave it empty if couples pay the same as everyone else. A class
with a price of its own can have its own price per couple too; without one,
each of the two pays that class's price. A class danced as a couple at this
price does not count towards a bundle. The price applies while they are
partners in **Enrolments**, so if they start or stop halfway, only the days
they are together cost less.

**A single class** has a price too, for someone who isn't enrolled and comes
once, such as a visitor from another city. It is in the same dialog, and a class
that costs something else can have its own. If you leave it empty, it is the
price per class (each date), when you offer it.

**Holidays.** There is no class on holidays: their sessions show as cancelled,
and come back by themselves if you remove the holiday. Each holiday shows its
dates, how many days it lasts, its term and how many classes it cancels. Classes
already held are never cancelled. The next ones come first; past ones are folded
away. When you add or change one, the form says before you save which classes it
cancels and how many students and teachers that touches. Keep the box ticked and
each of them is told once, with all their cancelled classes. If you shorten or
delete a holiday, you can say in the same way which classes take place after
all. The last day fills itself in with the first; change it for a longer
holiday. A date you had moved to another time or room keeps that room, in case
you delete the holiday. To free it, open the date and choose **Cancel this date
for good** in its menu.

**Teachers.** Each teacher gets an account and an email to create their
password. Choose what they see: **Only their classes** or **The whole
calendar** (for someone who stands in for others). Either way they can mark
who didn't come on the dates they see. Each teacher shows their classes;
give a class its teachers by ticking them in the class form (see Calendar).
Deactivated teachers cannot log in. Teacher names typed on classes before
there were accounts are listed under **Teacher names without an account**:
**Make an account** turns one into a teacher who takes over those classes.

**Badges.** The school's own badges, handed out by you (see **Progress and
badges**).

To change a room, term or holiday, click its card; a term's card also has an
**Edit** button. **Delete** is inside that form. When shorter term dates, or
deleting a term, would take students, absence notices or taken spots with them,
the app says how many and asks first; shorter term dates also ask about any date
with a time, room or teacher of its own. If you did it by mistake, put the old
dates back: the classes you had cancelled come back cancelled, and so do the
absence notices. A date with a time, room or teacher of its own comes back as
every week.

## Calendar

The calendar shows each week's real classes, with a colour per discipline,
the start and end time, the room and teachers, how many of those enrolled are
coming, and a warning when a role is missing. With more than one room, the tabs
at the top show one room at a time. On a phone it shows one day at a time: pick
the day in the row at the top.

**Weekly classes.** The calendar is also where the timetable is set up. Click
**New class**, or a day's **+**, and choose the discipline, level, room, day,
time, length and teachers (tick their accounts, or type a name only for a
teacher without one). The class repeats every week in every term, from the
date in **From which date** (the week you are looking at, or today). The
pencil on a class edits that weekly class: the change applies every week.

- **Changing the day, time, length or room from a date.** Choose in **From which
  date** when the change starts; the dates before it stay as they are. The rest
  (level, teachers, open spots) changes today, and the dates already held keep
  the level and teachers they had. The form says how many students it affects
  and, if you leave the box ticked, they and the teachers with an account are
  told, with the before and after. Students also see the change in **My
  classes**.
- **Changing who teaches it every week.** Tick or untick teachers in the same
  form. The ones who join or leave the class are told, unless you untick the box.
- Each class can have one change waiting for its date. When you edit the class
  again the form shows it, with **Remove the change** to leave the class as it
  was.
- To change the time, room or teacher of a single date, cancel it or block its
  open spots, open it. It can't be moved to another day. A clock beside the time
  marks the dates that have another time, room or teacher.
- If changing the day or time would remove dates that already have absences,
  taken open spots or a time, room or teacher of their own, the app tells you
  how many and asks before going ahead.
- If saving a class would leave a student or a teacher with two classes at the
  same time, the app tells you who and in which class, and asks before going
  ahead. You can save it anyway and sort it out later.
- **Deactivating** a class removes its future dates but keeps its history. Its
  students leave it, so they stop counting in the expected income and can join
  the class that replaces it: the app says how many they are and asks first.
  The app doesn't tell them: tell them yourself.
  Inactive classes are in the folded **Inactive classes** list under the week,
  where you can edit or reactivate them. A reactivated class starts empty: enrol
  its students again. A class that has already been held cannot be deleted:
  deactivate it.
- **Never open free spots in this class** stops students from other classes
  filling gaps in it.
- On days no term covers yet, the weekly classes are shown with a dashed
  outline and no dates, so you can prepare the timetable before adding the
  term. When the next term exists already, the calendar says when it starts and
  takes you to that week.

**A class date.** Clicking a class opens that date: the status, three figures
(coming, leaders / followers and open spots) beside the attendees in two
columns, _leaders_ and _followers_, with whoever covers an open spot inside
their role. Those who said they cannot come are listed apart, under **Not
coming**. On a wide screen **Edit the weekly class** and **Block open spots**
are buttons at the top; on smaller screens they are under **More**, with the
rest:

- **Edit the weekly class** (every week, from the date you choose).
- **Change time or room, this day only**: the other weeks stay as they are.
  Students and teachers see on that date what changed and what is usual, and
  with the box ticked they are told the old and the new. If the room is
  taken at that time, it tells you by which class. **Back to the usual** undoes
  it. If you change the weekly class later, that date keeps its own, unless the
  class moves to another day of the week: then it is removed, and the app asks
  you first.
- **Change who teaches it, this day only**: tick the teachers of that date, or
  type the name of someone without an account. The list says who teaches another
  class at that time and who said they can't come. Students see the new name.
  Whoever takes over sees that date in their calendar, with who is coming, even
  if they only see their own classes, and is told about its changes. With the
  box ticked, the teachers it changes for are told. **Back to the usual** undoes
  it. If that teacher is later deactivated, their dates go back to the usual
  teachers, who are told. If the usual teacher had said they can't come, that
  date is under **Needs attention** again.
- **Cancel this class** (for example when a teacher is ill), or **Undo the
  cancellation**. You can add a note and keep **Tell the students and teachers
  of this class** ticked, so those enrolled (and whoever took an open spot) and
  the class's teachers with an account get the news with the note. The same goes
  for undoing it: they are told that the class takes place after all. A student
  of the class who had taken a spot in another one at that hour meanwhile gives
  it back, and the app tells you. If the date is already over, nobody is told.
- **Block open spots** on that date only.

**When someone is missing.** If a partnered date is short of _leaders_ or
_followers_, their column says how many, with **Add someone**. The students with
the right level and role come first; you can also see the rest, with the reason
they were not in the first list. Those who are on a pause or in another class at
that time can't be chosen. Whoever you add is on the list at once, only for that
day, so talk to them first; with the box ticked the app tells them too. This
works before the notice deadline too, and with open spots turned off or blocked.
They show with an **Added by the school** tag, count as an open spot covered,
and you (or they) can release the place. If you release it before the class,
they are told.

**Someone who comes to one class only.** For a dancer visiting from another
city, for example, click **Add a visitor** on the class date and type their
name, their role in partnered classes and, if you like, a note. They need no
account. They show with a **Visitor** tag and count on that day only, in the
balance of _leaders_ and _followers_ and so in the open spots too. The number of
people shows them apart from your students: "11 of 12 coming, plus 1 visiting".
In the week calendar that is a map pin with **+1** beside the figure. If a
student of that class has the same name, the app asks whether it is somebody
else before it adds them. The class can go over its limit (the room's capacity,
or its own number in **Students per class**): the app says by how many, and
never stops you. You can write them down after the class as well. Their visit
appears in the statistics of the class, not in the attendance of the students.
**Remove** takes them off. The app doesn't write to visitors: if you cancel or
change a date, change the weekly class or add a holiday, it reminds you of whom
to tell yourself.

**What a visitor pays** is the price of a single class, set in the term's
**Prices**. You can type another one when you add them, or click the amount
beside their name later; 0 is free. If the class has no such price, you have to
type what they pay. Teachers neither see nor set prices: when one of them adds a
visitor to a class without a price, you see **No price** beside the name, and
**Statistics > Income** tells you too. The expected income counts what visitors
pay in the month they come; nobody pays for a cancelled class.

**When a teacher can't teach it**, they say so from their page of the class. You
are told, and it shows under **Needs attention** and on the date's page, with
their note. Students don't see it. **Choose who teaches it** puts someone else
for that day only, and the notice counts as sorted out. You can also cancel the
class, or talk to them and press **Mark as sorted out**.

## Students

Click **New student** and type their name, email and, if you like, phone and
language. With **Email an invitation to create a password** the student gets a
link to create their password (email must be set up in **Settings**). If the
invitation does not arrive, resend it from the student's page.

The list shows 25 students a page. Its figures (classes, absences and the
disciplines, as coloured badges with their initials; hover one for its name
and levels, such as "Lindy hop · Intermediate 2") are for one term: the
current one, or the one you pick at the top. Next to it, **All disciplines**
narrows the list to students in classes of the disciplines you tick. The tabs
split the list: **Enrolled**, **No classes**, **Not renewed**, **Not
invited** (no invitation sent yet; only there when someone is), **Pending
invitation** and **Inactive**. To see who has not signed up for next term yet,
pick that term and open **No classes**; **Not renewed** keeps only those who
were dancing until the end of the term before, and the disciplines filter
then goes by what they took in it (their badges from then are faded). The
list remembers what you chose when you open a student and come back;
**Clear filters** starts over.

Above the list are actions for the students it shows, or only for those you
tick (on a computer, each row has a box; the one in the heading ticks the
whole page). **Remind to sign up** writes to those with no class in the list's
term, with a note of yours if you like (an early-bird price, a date to
answer by), asking them to tell the school if they want to keep dancing.
**Invite** sends the first invitation to everyone who has not had one.
**Resend invitation** sends the invitation again to those who have not
created a password yet. **Export CSV** downloads them as a spreadsheet with
their contact details, status, disciplines and levels, and figures.

The student's page has tabs. **Details** is what matters now: at the top
their **levels** at a glance (a line per style and, in it, their level as a
leader and as a follower, the same they see in **My levels**), their classes
of the term running and of the next one, this term's absences and their
recoveries, and beside them their contact details, invitation and pauses.
**Statistics** shows, for a term or all terms, their attendance, absences (in
time and late), open spots covered and recoveries available; their attendance
class by class and week by week; the open spots they covered; and how much of
the school's absence limit they have used ("3 of 5"), if you set one.
**Badges**, if you have achievements on, has their badges and their run.
**History** keeps what is over: the levels each of their roles went through
and every earlier term, the latest first, with the classes they were in, their
absences (folded) and a link to that term's statistics.

When someone leaves the school, press **Mark as left** on their page. They leave
all their classes from the next date, so they no longer count in rosters,
balances or statistics, any open spots they had taken are released, they come
off the waiting lists, and they cannot log in or be enrolled. Their history is
kept. If they come back, press **Reactivate** and enrol them in their classes
again.

**Pauses** (on the student's page) are for an injury or a long trip: give the
first day, the last one if you know it, and a reason only managers see. On
those dates the student is off their class lists, their spot opens for
others, and nothing counts for or against them: no recovery is earned, the
absence limit, runs of weeks and badges skip those dates, and they cannot
give notice for them (their calendar says **On a pause**). If they had taken
open spots on those dates, they lose them and are told which. Change
or delete a pause at any time.

**Import** adds many students at once from a spreadsheet saved as CSV (Excel
and Google Sheets can do it), with their name, email and, if you like, phone.
The app guesses which column is which (you can change it), shows what it will
add and skips rows with mistakes or emails that already exist.
You can then email the invitations to everyone imported.

## Enrolments

Choose the term and open a class to see who is enrolled and in which role. **Add
student** enrols someone. Partnered classes with different numbers of _leaders_
and _followers_ are shown in red. When a class has a limit (its room's capacity,
or its own number in **Students per class** in the form of the term), it shows
its places taken ("8 of 40 places"), marked when it is full. You can always add
more students: it then says how many are over ("42 students, 2 over the limit of
40").

**When someone asks for a class**, use **Find a place in a class** above the
list: choose their level and role. The classes short of that role come first,
then those with room, those with room where someone would be left without a
partner, and the full ones. A class without a limit never counts as full. **Show
all** goes back to the weekdays.

**When the class is full**, there is a **Waiting list**. Each class has its own,
under its students, and it is not tied to a term: whoever waits is there both if
someone leaves during this term and if a place is left for the next one.

In partnered classes the places are half for _leaders_ and half for _followers_,
so a class can be full for one role only. In a class for 20 with 10 followers
and 8 leaders, followers can join the waiting list while leaders still have
places. If the number is odd, either role can take the extra place. Classes
without roles are full when they reach their limit.

- Students put themselves on it from **My classes**, with **Wait for a full
  class**. **Add to the waiting list** does it for them, also in a class with
  places left: for instance, for one leader too many.
- When a place opens, **Needs attention** on Today says so, with how many are
  waiting, and takes you to the class. Nobody gets the place by themselves.
- You decide who gets it. The list goes from the first who came to the last, with
  the role and the day each joined. **Give a place** enrols them from the class's
  next date in the term you choose, and takes them off the list. With **Tell the
  student** ticked, they are told that they have a place, and when and where the
  class is.
- For the next term, whoever is in the class until the end of this one still
  has their place, unless you marked them as **Not going on** in **Change of
  term** or they are only in other classes of the new term. The list says how
  many of the places are kept for them.
- A place given for the next term says nothing about the student's other classes:
  mark in **Change of term** whether they go on, as with everybody else. If the
  new class takes the place of the one they had, mark **Not going on**: the place
  stays.
- **Take off the list** (the cross) tells nobody. Enrolling someone in the class
  in any other way takes them off too.

Above the classes, **Only with a waiting list** leaves the ones someone waits
for. A class without a limit is never full, so students can't join its list and
nothing says when it has a place.

If you would rather decide who goes on the lists, turn off **Students can join
waiting lists** in **Settings > School rules**. Only you add people then.
Whoever is on a list already stays on it and can still leave it.

Each enrolment has a first and a last day, which by default are the term's.
Someone who joins halfway starts on the day you add them (or the next class
day if today's class has already started). Someone you remove leaves from the
class's next date, while past dates keep the roster they had. Changing a
student's role mid-term works the same way. Click the calendar button on an
enrolment (**Dates in the class**) to change them by hand. The role, the dates
and the way to pay can also be changed on the student's page, on each class.
When you enrol someone, the role starts from the one they usually dance; when
that is not known, you choose it.

**Moving to another class.** To move someone from one class to another, press
**Move to another class** (the two arrows) on that class in their page and
choose the new one. They leave one and join the other from the next date of
each, paying the same way. When they are in the old class in later terms too,
they move there as well unless you untick it. Their partner stays where they
were. With **Tell the student** ticked, they are told the new class, its day, time
and room, and their first date.

When the term has more than one way to pay, each student in the list shows
theirs under their name (**Per quarter**, say) and you can change it there.
Each way to pay shows what that class costs.
Enrolling from a student's page, you pick it in **Pays**; someone added from the
class list starts with the term's default. Copying from another term, each
student keeps theirs if the new term offers it.

**Couples.** In partnered classes you can enrol two people together, or join
two who are already there. It is for one class only: the same student can have
another partner in another class, or go alone.

- To add both at once, press **With a partner** under the search box and choose
  the second person. From a student's page, **Partner (optional)** does the same.
- To join someone already in the class, press the people button on their row.
  If the partner is not in the class yet, they are enrolled too.
- Each one shows **With** and their partner's name. Press it, or the
  people button, to **Swap their roles** or **Unlink** them; unlinked, both
  stay in the class.
- Two partners cannot both be leaders or both followers. Changing the role of
  one offers to swap the two.
- When you take one out, tick the box to take their partner out too. Otherwise
  the partner stays, on their own, and is told.
- Changes count from the class's next date; the dates already held keep the
  couples they had. **Copy from another term** keeps a couple when both go on.

Each one keeps their own enrolment: their dates, way to pay, absences and
recoveries. For what a couple pays, see **Couples** in School.

**Partner requests.** Students can ask for a partner themselves, from **My
classes**, with the partner's email. The partner says yes or no in the app, and
then it is up to you: the requests are on **Today**, under **Needs attention**,
and at the top of **Enrolments**. **Approve** joins them and enrols whoever is
not in the class yet, and both are told; **Decline** asks you first, and then
tells them that the school has not approved the pair. While the partner has not
answered, the button says **Approve without their answer** and asks you first:
use it if they told you in person. When no student has that email, only you see
it; the student who asked is only told if you decline it. Until you approve it,
whoever said yes can change to no, and whoever asked can take the request back:
the other one is told, also when the partner says no. When someone leaves the
class, what they had asked for there goes too. If the term ends first, the
request expires and the student who asked sees it on their Home.

If you would rather link partners yourself, turn off **Students can choose their
partner** in **Settings > School rules**. Students can no longer ask, and you
link couples as above. Requests already sent can still be answered and approved.

**Bulletin board.** In their menu, students can look for someone to enrol in a
class with, or for people to practise with outside the classes: one person,
several, or other couples if they already have a partner, in styles danced with a
partner or alone. A post is made only by choosing options (the class, or the
style, level, days, times and what for, such as creating a choreography), so
nobody can write a message and there is nothing for you to supervise. The others
see a first name and what was chosen. When someone presses **I'm interested**,
the student who posted gets their name and says yes or no, to as many people as
they like. With a yes, the interested one gets that student's email address, and
they arrange it between them; without it, nobody gets any address. The board
enrols nobody: when two people have decided, they tell you. Posts for a class go
when its term ends, and those to practise after 60 days. To do without the board,
turn off **Students can use the bulletin board** in **Settings > School rules**.

**Change of term.** The button of that name, here and in **School > Terms**,
opens a guide from the term that ends to the next one. **Needs attention** on
Today links to it from four weeks before the end (from the middle of the term,
in shorter ones) until the new term has run for a week, while something is left
to do. It has four steps; the ones that are done fold to a line with a tick, and
you can open any of them again:

1. **The new term.** Create it here if it doesn't exist yet. It starts with the
   prices and students per class of the last one.
2. **Who goes on?** Mark each student **Going on** or **Not going on** from what
   they tell you; press again to take the mark back. Whoever is in a class of
   the new term already counts as going on, unless that place came from a waiting
   list and they have other classes to go on with. **Send a reminder** writes to those
   without an answer, and each one shows the day of their last reminder.
   Someone marked as not going on gets no more. Students see none of this.
3. **Enrol those going on.** One press enrols everyone marked who is not in the
   new term yet: same classes, role, partner and way to pay. It says before
   which classes would go over their limit, and by how many. Someone whose class
   is not taught any more has to be enrolled in another by hand. If someone
   could not be enrolled, for example because two of their classes are now at
   the same time, the app lists them and says why.
4. **Check the classes.** Those short of a role, with fewer than 4 students or
   with more students than their limit, and the partner requests to answer, each with
   a link to it. Also who joined another class after you enrolled them in the new
   term: that class is not in their new term until you enrol them in it.

To copy the enrolments of a term without the marks, pick the new one and use
**Copy from another term**. You see the active students who were still in a
class at the end of the term before, with their classes and a tick each, and
only those you tick are enrolled. When the new term is empty everyone starts
ticked. When people have already signed up, those who are not in it yet are
listed apart and unticked, so you don't enrol someone who hasn't confirmed. In a
term that has already started, they join from each class's next date. Whoever
could not be enrolled, for example because two of their classes are now at the
same time, is listed with the reason. Then adjust who joins and who leaves.

## Absences and recoveries

Students give notice from their calendar with **I can't attend**. If they give
notice in time, they earn a **recovery**. Choose the deadline in **Settings >
School rules** (**Notice hours for a recovery**, 2 to 24 before the class).

- A notice given in time can be withdrawn until the deadline. Once its recovery
  is marked as used, only you can remove it. The same goes when they used a
  recovery before earning it: their next notice in time makes up for it, and the
  app says so beforehand.
- A late notice is recorded but gives no recovery.
- You can record or remove an absence at any time in the list of attendees of a
  class date, with **Note absence** and **Remove absence** (for example when a
  student phones you). The app asks first when the student gave the notice
  themselves, when they have already used its recovery, when someone has taken
  their place, or when it couldn't be noted again as it was: it was in time and
  would now count as late, or the class is cancelled.
- Before a class, teachers can record the absence of a student who tells them in
  person. It counts as if the student gave notice at that moment.
- With **I'll be away**, a student picks two dates and gives notice for all their
  classes in between in one go. They see which are in time and can untick some.
  They are ordinary notices and count towards the maximum per term. For an
  injury or a long trip, a pause is usually better.

**When someone has a partner in that class**, the partner is told and sees it
in the app, and hears again if the notice is withdrawn. The partner is still
expected, and gives their own notice if they would rather not come. For a pause,
they are told the dates and never the reason, and hear again if the dates change
or the pause is deleted. Marking who didn't come tells nobody.

The app keeps count of the recoveries earned and used. When a student makes one
up (for example by coming to another class), you mark it as used on the
student's page, with the date (until the end of the last term you have added)
and a note. A mark can be undone. Students see their recoveries but cannot mark
them. How recoveries are made up is up to the school.

When the school cancels a class, by hand or with a holiday, nobody misses it: a
notice given in time for it stops being a recovery. The list of recoveries says
so, with the class and the reason, until a month after it.

**Time to use a recovery** in **Settings > School rules** sets how long a
recovery lasts, counted from the missed class (1 to 12 weeks). It is off
(**No limit**) until you choose. A recovery not used in that time is lost.
Students see the rule, the last day of each recovery and, when less than two
days are left, a warning to talk to the school.

**Maximum absences per term** in **Settings > School rules** limits how many
absences a student can report in one term, across all their classes. It is off
(**No limit**) until you choose a number. Students who reach it see why they
can no longer report; you can still record absences yourself.

## Open spots

In partnered classes, once the notice deadline has passed and a class has fewer
_leaders_ than _followers_ (or the other way round), **open spots** open for the
missing role. Students of the same discipline at that level or a higher one, who
dance that role in one of their classes and are not on a pause, can see them.
The first to take a spot gets it, and can release it if their plans change.

- Turn them on or off for the whole school in **Settings > School rules**.
- There you also choose from how many missing they are offered: with **2 leaders
  or followers**, a class short of just one opens nothing and nobody is told, but
  you still see who is missing and can add someone yourself. Once the first spot
  is taken, the rest stay open.
- Block them for one class (in the weekly class form) or one date (in the
  date's **More** menu).
- On the session page, whoever covers a spot is highlighted with an **Open
  spot** tag next to the students of the same role, with their level (and
  whether it is above the class's level). You can release their spot there.
  **Today** also shows them on each class card.
- Whoever covers a spot counts as coming: with 12 enrolled, one who can't come
  and one covering, you read **12/12**, and that one of them is from an open
  spot. In the week calendar a lightning bolt beside the figure says so. When
  open spots bring more people than are enrolled, you see only how many come.
- Students can ask, class by class or for all at once, to be **told when a spot
  opens** in a class they could cover (under **Open spots**; off by default):
  with a notification on their phone, by email or both. These need the scheduled
  task described in the installation guide. Someone who comes too late is told
  that the spot has gone.
- The example school includes a class starting in a few hours with open spots
  and one already covered, so you can see how it works.

## Today

This is the first screen after logging in. On a phone it goes in this order:

- **Needs attention**: classes whose teacher can't come, classes short of a role
  or with students who have none, late absence notices, open spots nobody has
  taken, classes with a place that someone on the waiting list wants, pending
  invitations, and email not being set up. Each class takes one line, today's
  first, and **Show all** opens the rest. Click a line to go and sort it out.
  When there is nothing, it says so.
- **Partner requests**, when there are any: approve or decline them right there.
  See **Partner requests** in Enrolments.
- **Today**: a card per class with how many are coming, the balance of _leaders_
  and _followers_, its status and who covers open spots. Once the class is over,
  the card says so and how many came.
- **Drifting away**: students who may be about to quit, each with why: they
  missed their last 3 classes or more, they have come to far fewer of their
  classes in the last 4 weeks than in the 4 before, they are not in the next
  term yet when it starts within 14 days (once a quarter of the students are in
  it), or they were in the last term and not in this one. Email or call them
  from there; **I got in touch** takes them off the list for a month, and
  **Undo** in the message that follows puts them back. Students
  on a pause are not listed, nor is anyone with an answer in **Change of term**
  for not being in the next one.
- **Next days**: the following seven days, one line per class; a holiday takes
  a single line.

Click a class to open its page.

## Statistics

Statistics has two tabs: **Attendance** and **Income**.

Choose a term to see attendance, absences (in time and late) and open spots
taken. The **Attendance by week** chart shows how the term is going, with
the open spots taken each week as bars; hover over a point to see the figures.

Below it, every list is the same kind of table: attendance by class (weakest
first, with its day and time), **Student attendance** (most absences first, with
the open spots each student took) and **Students enrolled by term**,
which for partner classes also counts this term's leaders and followers (and
those who dance both). In every table:

- The **#** column is the ranking. Students with the same figure share the
  number (1, 2, 2, 4).
- Click a column heading to sort by it; click it again to reverse the order.
- Every class, student and date is a link: a class opens its own statistics,
  a student their statistics and a date that class date.
- The list of students shows the first ten; **Show all** shows every student
  with their attendance.
- **Download CSV** gives you the data to open in Excel or similar.

A class's statistics show the term date by date, every student enrolled with
their own attendance, and who came from other classes to cover open spots.

Once a class date has started, its page adds **How it went**: its attendance
next to the class's average for the term and its place among the term's
dates, absences in time and late, the leaders and followers who came, the open
spots that opened, were taken and stayed empty, and a small chart of the
term's dates with this one marked: click another date on it to open that
date. **Previous date** and **Next date** at the top also step through the
class.

The student's **Statistics** tab has the same weekly chart, with the open spots
they covered as bars.

**Income** shows what students should pay in a year, from each term's prices
and who is enrolled. The app takes no payments: this is a forecast for
planning, not bookkeeping.

- At the top: the year's expected total, the monthly average and this month.
- **Income by month**: each price counts in the month it covers. A price for
  the term or per quarter is spread over its days, so it counts in each of its
  months; a price per class counts in the month of each date, without the dates
  a student is on a pause for. Someone who joins or leaves mid-term pays for the
  part they are enrolled.
  Above it, a line on its own scale shows the students enrolled each month, to
  see whether income moves with students or with prices.
  Each bar is split by discipline, one colour each; hovering shows each
  discipline's amount.
- **By discipline** ranks the disciplines by what they bring in over the year,
  to see which is the most profitable.
- In a term that has not started, what is **confirmed** (who is enrolled already)
  and what is **not confirmed yet** are always apart. Not confirmed yet are the
  students of the term before who haven't renewed, counted as if they kept their
  class: hatched on top of the bars, a dashed line above the students' one, and a
  column of their own in the tables. As they renew they move to confirmed; whoever
  you mark **Not going on** in **Change of term** is not counted. Once the term
  starts, only who is enrolled counts.
- Below: income by term and by class (the one that brings in most first). Each
  term shows its prices, how many pay each way, how many couples there are, its
  students and their enrolments: a student in three classes is 1 student with 3
  enrolments. While only one of a couple has renewed, both count at the
  price for two, until you mark the other as not going on. A notice
  points out enrolments in terms without a price, which are left out.
- Each student counts at their way to pay: someone paying the quarter at once
  counts at that price, spread over the quarter's months.
- **Visitors** count as confirmed income on the day they come. Each term says how
  many came and what they bring, and each class how many; they are not among its
  students. A notice points out those without a price.
- **Students who bring in the most**: the ten who should pay the most in the year
  or in the term you pick (a term counts whole, also its days in another year),
  with their enrolments and attendance. Each of a couple counts half. **May be
  leaving** marks whoever seems to be drifting away now, and says why. **Give a
  badge** (the star) hands them one of the school's own; they see the badge and your note,
  never this list or what they bring in. Only managers see it, not teachers.
- **Download CSV** gives the year's months and classes.

## Progress and badges

Every student has a **Progress** page, like a gym app's, in two parts. The
dark panel at the top is the period they pick (this term, this year or ever):
how many classes they danced, their time on the floor, which styles and roles
they dance and, for a term, the term before beside it. Under it is **Your
journey**, which does not change with the period: a calendar of the last 12
weeks and the classes per week (each style in its colour, named beside
them), **My levels** and their personal bests. It always talks about what
was danced, never about what was missed. This page is always there, also
with achievements switched off.

**My levels** tells each student where they stand in each style and, where
they dance with a partner, in each role on its own: someone can be advanced
as a leader and just starting as a follower. Each role shows the style's
levels as a staircase filled up to theirs, since when they are in it and the
levels they went through before. The level comes from the classes you have
them in: for each role it is the highest of their classes of today, and who
dances **both roles** in a class counts in the two. A style they no longer
dance stays there, with the highest level they reached and the note **Not
dancing it now**. Open spots they cover in another level do not count. They
also see it, in short, in **My profile**.

**Achievements** add badges students earn by themselves. There are no points
and no rankings: nobody is compared with anybody, and only each student and
the school see the badges. There are six groups:

- **Showing up**: classes danced (1, 10, 25, 50, 100, 250 and 500) and solid
  terms (dancing 9 in 10 classes of a term of 8 or more).
- **Steady**: weeks in a row dancing (4, 8, 12, 26 and 52) and full months.
- **Team player**: covering open spots, always giving notice in time during a
  term, and making up classes.
- **Exploring**: a second and a third style, dancing as leader and as
  follower, and a few surprise badges that are not announced.
- **Growing**: starting a higher level in a style.
- **Loyalty**: terms and years at the school.

**Giving notice in time never costs anything.** A week with no class
(holidays, between terms) does not count. A week missed with notice in time
**pauses** the run: it neither grows nor ends, for up to three such weeks in
a row. Only missing without notice or giving late notice ends it. Covering a
spot or using a recovery that week saves it, and a class missed with notice
in time and made up in the same month or term counts as danced for the full
month and the solid term.

Badges are never taken away, even if an absence is corrected later. The
first time a student comes in, they get the ones they had already earned at
once, with their real dates. No emails or reminders are sent: the
celebration shows inside the app, once.

What you decide:

- **Settings > School rules > Achievements and badges**: one switch for
  everything and one per group. Switching it off removes everything about
  achievements for students; what they earned is kept and comes back if you
  switch it on again.
- **School > Badges**: the school's own badges, which you hand out (student
  of the month, festival crew...). Choose a name, description, picture and
  colour, and give it to a student or a whole class, with a few words if you
  like. **Take back** takes it from someone; deleting the badge takes it from
  everyone. At the top you see how many students earned a badge in 30 days
  and how many are on 4 weeks in a row or more.
- **A student's page > Badges**: their badges and their run, and **Give
  a badge**.

Each student can switch off **Show achievements** in **My profile** if they
would rather not; you still see their badges.

## Challenges and goals

**Challenges** (in **School > Challenges**) are goals the whole school, or
one class, reaches together, such as "1,000 classes together in January".
Choose a name, the classes to dance together, the dates and who takes part.
Classes danced, open spots covered and, for the whole school, recoveries
used all count. Students see the total and their own part on their Home and
Progress pages from a week before it starts to two weeks after it ends.
Nobody is ranked.

On their **Progress** page each student can set a **goal** for the term (how
many classes they want to dance); the ring then fills up towards it. Only
they see it.

Near the end of each term (from two weeks before to a month after), their
Home offers **their term in a picture**: an image in the school's colours
with their classes, time on the floor, favourite style, longest run and
badges, to share or keep. It is drawn on their phone: nothing is sent
anywhere.

## Events

**Events** is for everything beyond the weekly classes: socials, parties,
practices, workshops, festivals, open classes, talks and shows. Students and
teachers see them in their own **Events** section and the next ones on their
Home.

**Add event** opens a page with the form on the left and, on the right, the
card students will see. An event has:

- a **name**, a **type** (it gives the icon and colour), a **short line** and
  a **description** (web addresses in it become links);
- a **poster**: any PNG, JPEG or WebP image, even a phone photo; it is made
  smaller on your computer before it is sent. Without one, the card shows the
  type's colour and icon;
- its **dates**: one day, several days, or a run of days such as a weekend
  festival (**Last day**), each with optional times (the end can be after
  midnight, up to 12 hours later; if it lasts longer, set the last day), a note
  such as "Guest DJ", and **This date is cancelled**. With no dates, students
  see **Dates to be announced**. **Repeat...** adds dates every week, every two
  weeks or every month on the same weekday (the second Friday, the last
  Sunday...) until a day you choose; they are ordinary dates you can then move
  or remove one by one;
- the **place**: one of the school's rooms, or somewhere else with its name,
  address and a map link (without one, students get a map search for the
  address);
- the **price** as you want it to read ("5 € in advance, 8 € at the door"),
  **who it is for** and **with** (DJ, band, teachers);
- the **sign-up or tickets link**: your own form or ticket page. Students sign
  up there; the button says **Sign up**, **Tickets** or **More info**. One
  more link with its own name (a timetable PDF, a playlist) is optional.

A new event is a **draft** that only managers see. **Publish** shows it to
students and teachers; **Cancel the event** keeps it on their list marked as
cancelled; **Publish again** brings it back. **Duplicate** copies an event
(without its dates) as a new draft, and **Delete** removes it for everyone.

While you fill in the dates, the page warns (without stopping you) when a date
is a school holiday or the room has a class or another event at that time.

Students are told only when you tick **Tell students about it** before
publishing, cancelling or changing dates. Each student can turn these notices
off in **My profile**.

Events also show on the **Calendar** (in the room you are looking at; those
elsewhere under **All rooms**), on **Today** and in the students' and
teachers' **calendar link** (each person can leave them out in **My
profile**). Publishing, cancelling and deleting events are in the
**Activity**. Students see past events for 30 days after their last date.

## Class notes

Teachers and managers can write what a class covered, on its date: the steps,
the music, what to practise. Open the class date (from **Calendar** or
**Today**) once the class has started and press **Write notes**. **Edit the
notes** changes them, and deletes them from the same window. Notes can have up
to 2,000 letters; if yours are longer, the form says by how many and keeps your
text until you shorten it. If two people write at once, the app tells the second
one instead of losing the first one's text.

The students on the class list of that date read them in their **Recaps**
section, also those who missed it, and so does whoever took an open spot. There
is nothing to switch on, no email is sent, and notes have no last day.

## Recap videos

Teachers and managers can add one short video to a class date once the class
has ended, with what was covered. The students of that class watch it in their
**Recaps** section, to review it or to catch up when they missed it. It is
optional: turn it on in **Settings > Recaps**, and a date without a video looks
the same as always.

To add one, open the class date (from **Calendar** or **Today**) and press
**Add a video**. Choose a video from the phone or computer, add notes if they
help ("Swingout from closed, then the new turn") and press **Publish**. The
app makes the video smaller in that same phone or computer and then sends it:
keep the page open until it finishes. If the connection drops, it goes on where
it stopped. A video can be up to 5 minutes long. The same place shows the video
afterwards, with **Replace the video** and **Delete the video**. If the date has
notes, they stay when the video goes.

- **Who watches it**: the students on the class list of that date, also those
  who gave notice or were on a pause, and those who took an open spot.
  Teachers see the ones of the classes they see, and managers all of them.
- **How long it stays**: 60 days after the class, or 30, 90 or 180 if you
  choose so. Then it is deleted. With **No expiration date** the videos stay
  until someone deletes them. A change counts for the videos already there too:
  if you go back to a number of days, the older ones are deleted.
- **Space**: a 3-minute video takes about 60 MB of your hosting. You set how
  much all of them may take; when it is full no more can be added, and nothing
  is deleted early.
- **Copies**: the database copies do not include the videos. If you put a copy
  back and a video is no longer there, students do not see it and you do, marked,
  to replace or delete it. The videos added since that copy are kept for 30 days,
  so putting the newer copy back shows them again.

**People on camera.** The school is responsible for having permission from
everyone in a video. The safest is to film only the teachers. Decide the rules
with your teachers before turning this on, ask for consent in writing, and take
special care with minors, whose parents or guardians must agree. There is no
download button, but nobody can stop a student from recording their screen.

## Settings

Settings has six sections:

- **School rules**: name, phone and email for questions (seen by students and
  teachers once logged in, nobody else), time zone, default language, currency, notice hours, maximum
  absences per term, time to use a recovery, open spots, whether students
  can choose their partner, join waiting lists and use the bulletin board, notifications on phones, who may or must use two-step login, after how
  long the data of students who left is deleted (see **Personal data**), and
  achievements (see **Progress and badges**). If you change the time zone, classes to come
  keep their hours and those already held show at others: the app says so first.
- **Recaps**: the switch for recap videos, how long they stay, the space they
  may take and take now, and the list of videos from the largest down, to
  delete some (see **Recap videos**). Turning them off hides them, it does not
  delete them, and class notes go on as always.
- **Appearance**: the school's skin (the whole look: fonts, colours and
  corners; it changes nothing else), the school's logo (PNG, JPEG or WebP; it
  is shrunk automatically) and the accent colour of buttons and links, or the
  skin's own colours. Everyone sees them
  on the login page and in the menu. What you choose is tried out on
  your screen, and a bar at the bottom reminds you it is a **preview, not
  saved**: click **Save** to apply it or **Cancel** to leave it as it was. **Add a
  skin (ZIP)** installs more skins, as many as you like, and the bin on a card
  removes one you added. The guide **Making a skin** explains how to make your
  own. Turn off **Each person chooses light or dark** to set one mode for the
  whole school, managers included: light, dark or same as the device. Turn it
  on again and each person gets back the mode they had picked.
- **Email**: the email account, with a button to send a test email, the
  most emails per hour and per day and the **Outbox**. Emails to many people
  (cancelled class, open spots, group invitations) go out a few at a time, never
  above those limits, which email providers usually set (the install guide has
  a table). If the provider still says that its limit is reached, the outbox
  pauses and tries again every hour; nothing is lost in the meantime, except
  notices that are no longer of use. **Try now** ends the pause. The outbox shows those
  waiting, those sent and those that failed with the server's answer; **Retry
  failed ones** puts them back in the queue. Notices that would arrive after
  the class starts are not sent (**Too late**).
- **Managers**: the people who manage the school. Add one with their name and
  email, and your own password, and they get an invitation; deactivate one who
  leaves. **Delete personal data** then removes what the school keeps about
  them (see **Personal data**).
- **System**: **Health** (the app checks its own install: HTTPS, private
  files, scheduled task, email, whether your domain has SPF and DKIM, folders, secret files, database copies, disk space, PHP version and its zip extension, whether your hosting lets notifications out, and managers'
  two-step login, green when fine; **Copy diagnostic info** copies versions and the latest errors,
  without student data, to paste in an email to whoever helps you), the
  installed version, the guides, the **Source code** link (see below), **Force HTTPS**, the **database copies** (one is saved every day and before
  every update; you can make another, download it or put it back, each with
  your password; see below), the
  **Activity** (logins, wrong passwords and changes to copies, email, HTTPS,
  passwords and managers, with the address they came from, kept a year;
  every manager also gets an email when a copy is downloaded, the email
  account changes or a manager is added or reactivated) and, if you loaded it, the example school.
  An account that asks the app for more than 600 things in a minute has to
  wait for the next one, and Activity says so in red: someone may be copying
  the school's data with a program. Nobody using the app gets near that.

**Database copies.** The app saves one every day and before every update. It
keeps a week of daily copies, the last five of the others and the one from
before the last update. They are on the same hosting as the app, so about once
a month click **Download** on the newest one and keep the file somewhere
private: it holds every student's details. **Health** turns amber after 30 days
without a download, and red if the daily copy stops. Downloading a copy,
putting it back or deleting it asks for your password, so an unlocked computer
is not enough. The installation guide explains how to rebuild the school on
another hosting from a copy.

**New versions.** The app never installs a new version by itself. Once a day it
checks whether one is out, and **Settings > System** tells managers. If your
school prefers not to, turn off **Check once a day whether a new version is
out** there: the app then neither checks nor tells you. It is better to leave it
on, because new versions also bring security fixes. How to install one is in
**Updating to a new version**, in the installation guide.

**Source code.** Twist and Click is open source, under the MIT licence: your
school can use it, change it and share it, and it doesn't have to publish its
changes. The login page and **Settings > System** link to its code; without an
address the link is not shown. If you, or someone who helps you, change the
code and you would like to share your version, publish it (on GitHub, for
example) and write its address in **Settings > System > Source code**. Anyone
who gets a copy of the code must also get the licence, the `LICENSE` file.

Everyone can change their name, language, password and theme (light, dark or
same as the device) in **My profile**: on a computer, in the menu under their
name at the bottom left; on a phone, in the menu at the top right
(students and managers also have it under **More**). The theme is not there
when the school sets one mode for everyone.

The app, its emails and these guides are in Spanish, English, French and German.
Each person uses the language they choose, and the default one is for whoever has
not chosen.

**Two-step login** (in **My profile**) asks for a 6-digit code from an
authenticator app on the phone (Google Authenticator, Microsoft Authenticator,
1Password...) after the password, so a stolen password is not enough to get
in. It is recommended for every manager, and **Health** warns while a manager
has it off. To make it a rule, turn it on yourself and then turn on **Require
it for managers** in **Settings > School rules**: a manager who has not turned
it on yet only reaches **My profile** until they do, and none of them can turn
it off again. When turning it on, save the recovery codes it shows: each one
works once instead of the app code if the phone is lost. If both are lost,
see **I lost my phone** in the installation guide. After five wrong codes the
app takes no more for a quarter of an hour and emails that person: if it was not
them, they should change their password, which also lifts the block.

Students and teachers don't have it at first. To let them use it, turn on
**Allow it for students** or **Allow it for teachers** in **Settings > School
rules**; whoever wants it then turns it on in **My profile**, and nobody has
to. It is a bit of a hassle: each person needs an app at hand to log in, and
someone who changes phone and has no recovery codes left is locked out until
you turn it off for them. To do that, click **Turn off two-step login** on the
student's page, or beside the teacher in **School > Teachers**; make sure first
that it is really them asking. If you stop allowing it, whoever has it on keeps
it until they, or you, turn it off.

## Personal data

The school decides what it keeps about people and for how long; the app gives
it the means. About each person it stores their name, email and phone, their
dance role, classes, attendance, absences, pauses, recoveries and badges, the
partner requests they made, the waiting lists they are on, their posts on the
bulletin board and those they were interested in. It is all in the school's own database, on
the school's hosting: nothing goes to the makers of the app. Only notifications,
if someone turns them on, pass through another company (see below).

- **No medical details.** A pause's reason is for the school's own use: one or
  two words such as "Injury" or "Trip" are enough.
- **Someone asks what the school keeps about them.** Their page shows it:
  details, classes, statistics and history.
- **Someone asks for their data to be deleted.** Deactivate them (**Mark as
  left** on a student's page, **Deactivate** beside a teacher or a manager),
  click **Delete personal data** and type your password. Their name, email,
  phone, notes and requests are deleted for good, and the account can never be
  used again. The classes they took and their attendance stay in the statistics
  as "Deleted person", in the language of whoever reads them. It cannot be
  undone.
- **Students who left long ago.** In **Settings > School rules > Personal
  data**, choose after how many years the app deletes them by itself. It is off
  at first. It counts from their last term and from when they were marked as
  left, and never touches teachers or managers.
- **Visitors to a single class.** Only their name, role, note and what they pay
  are kept, on that class date. The name and the note are deleted by the same
  rule as the data of students who left, counted from the day they came; the
  visit still counts, without a name. **Remove** on the class date deletes it
  all at once.
- **Notifications on phones.** They are off until each person turns them on in
  their browser. The browser then gives the school an address at the service of
  its maker (Google, Apple, Mozilla or Microsoft), and the school keeps it with
  the name of the browser ("Chrome · Android"). Each notification reaches the
  phone through that service, encrypted: the service can't read it, but does
  see that your school sent something to that phone, and when. The list in
  **Notices** is deleted after 30 days. If you have a
  privacy notice, mention it there. **Settings > School rules** turns them off
  for the whole school.
- **Copies.** A database copy made earlier still holds what was deleted, until
  newer ones replace it (a week for the daily ones). Delete the older copies in
  **Settings > System**, and the ones you downloaded, if it must go at once.
  Putting an older copy back does not bring a deleted person back.
- **Activity** records that someone's data was deleted, and by whom, but not
  whose.

## How people are told

When this guide says that someone is told, they get a notification on their
phone or computer, an email or both. Each person chooses in **My profile >
Notifications**, for each kind of news:

- **Students**: changes to their classes, open spots, their partners (with the
  news of the bulletin board), events and
  reminders to sign up. News of partners and events can also be turned off.
- **Teachers**: changes to the classes they teach.
- **Managers**: teachers who can't come, or who can after all.

Until they turn on notifications on a device, everything comes by email. Once
they do, changes to classes and teachers who can't come arrive both ways, unless
they take one off; open spots, partners and events only as a notification; and
reminders by email. If a phone can't be reached, the news goes by email.

The bell at the top opens **Notices**, with all they were told in the last 30
days, whichever way it went. A dot on it marks new ones. The note you write when
you cancel or move a class is there in full: the notification only says that
there is one, because anyone can read a locked phone. For the same reason it
names partners by their first name only.

### Getting everyone on it

The more people turn on notifications, the fewer emails your school sends and
the sooner an open spot is taken. The app suggests it once on **Home**, and the
invitation email of students and teachers mentions it. **Settings > School rules**
says how many have them on. If you want to explain it in class:

- **On Android**: open the school's page in the browser, press **Turn on
  notifications** on Home or in **My profile**, and choose **Allow**.
- **On an iPhone or iPad** (iOS 16.4 or later): the page has to be on the home
  screen first. **See how** shows it step by step: share, **Add to Home Screen**,
  open the app from there, log in and press **Turn on notifications**.
- **On a computer**: the same as on Android, in Chrome, Edge, Firefox or Safari.

Each device is turned on by itself. **Send a test**, in **My profile**, shows
whether it works. Logging out turns them off on that device: on logging in
again, the bell at the top is crossed out, and the page it opens turns them back
on. If someone pressed **Block** by mistake, they have to allow the notifications
of that page again in the settings of their browser or phone.

## What teachers see

- **Home**: today's classes first, with **Mark who didn't come** once a class
  has started, then the next 7 days and the last 7 days.
- **Calendar**: the week of the classes they see, with who is coming. Their
  own are outlined when they see the whole calendar.
- **A class date**: who is coming by role and who gave notice, names only (no
  emails or phone numbers), with each one's partner. Once the class has started,
  **Didn't come** marks a student who missed it without notice: it counts as a
  late absence (no recovery) and shows as **Didn't come, no notice** in your
  view of that date. **Undo** takes a mistaken mark back; a notice the student
  or the school gave stays. Before the class, **Note absence** notes who told
  them they won't come.
- **Add a visitor**, on the dates they see: someone who comes to that class only.
  They can remove the ones they added; you can remove any.
- **I can't teach this class**, on their own classes that have not started: tells
  you, with a note if they like. **I can teach it after all** takes it back,
  until you choose someone else.
- **Class notes**: **Write notes** on a class that has started, also from
  **Home** on the same day (see **Class notes**).
- **Recap videos**, if the school uses them: **Add a video** on a class that
  has ended, also from **Home** on the same day.
- **Events**: the school's events, read only, and the next ones on Home.
- **My profile**: a **calendar link** with the classes they teach (and the
  school's events, unless they switch them off), for their
  phone or computer calendar, how they want to be told when one of their
  classes is cancelled, changes time or room or is taught by someone else, and
  the school's phone and email.

## What students see

- **Home**: their next class with the **I can't attend** button and the
  deadline to give notice in time, a banner when an open spot is there for
  them, their classes for the next 14 days (and the full month one tap away;
  anyone who doesn't want them there can fold them), their recoveries and their
  classes. The first time, a card explains how it works. With achievements on, also their weeks
  in a row, their badges and a celebration when they earn a new one.
- **Partners**: with a partner in a class, Home shows who, and says so when
  they can't come. They only see their partner's name and whether they are
  coming. In **My classes**, **Add my partner** asks for one by email, and
  requests from others wait on Home for a yes or no. The school has the last
  word, and can turn asking off.
- **Waiting lists**, in **My classes**, when a class is full or has no places left
  for one role: **Wait for a full class** puts them on its list and **Leave the list** takes them off. They
  don't see who else is waiting or how many.
- **Bulletin board**: where they look for people to enrol with, to practise with
  or to create a choreography, by choosing options. A dot on the menu, and a card on Home, say that someone
  is interested in their post. Once someone says yes to them, that person's
  email address is at the top of the board, for up to a month after the post
  ends.
- **Events**: what is coming up, events with dates to be announced and,
  folded, those of the last 30 days. A dot on the menu marks new ones. Each
  event has its poster, dates, place with a map link, price, the school's
  sign-up or tickets button and **Add to my calendar**. The next three in
  the coming month are also on Home, and their dates in the 14-day list.
- **Recaps**, once there are any: the videos and notes of their past classes, newest
  first, with a filter by class and another for the classes they missed. A dot
  on the menu marks new ones, and **Home** shows those of the last 7 days.
- **Open spots**: the spots they can take right now and the ones they have
  taken or the school gave them for one day. The number on the tab says how many
  there are. Below, they choose which classes they want to hear about when a spot
  opens, and whether by notification, by email or both.
- **I'll be away**, on Home, My classes and My absences: one notice for all their
  classes between two dates.
- **My absences**: the recoveries they have left (with their last day, if
  they expire), the ones used, the school's absence limit if there is one,
  upcoming notices and past ones by month, marked **In time** or **Late**,
  with a link to the recap when there is one.
- **Progress**: the classes they danced, their activity calendar, styles,
  **My levels** (their level in each style and each role) and personal bests, and every badge with what is left to the next
  one (see **Progress and badges**), their goal for the term and the
  school's challenges (see **Challenges and goals**).
- **My profile**: **My levels**, their badges (they choose up to 5 to show first) and the
  **Show achievements** switch, and a **calendar link** to add their classes to the phone or
  computer calendar (on Android it is added from a computer, and the card says how).
  It updates by itself; **New link** replaces it if it was
  shared by mistake. They also choose there whether the link
  carries the events. **Notifications** turns them on or off on that phone or
  computer, lists their other devices, sends a test and has how to be told each
  kind of news (see **How people are told**). **Contact the school** shows the phone and
  email you set in Settings.

On a phone, the bar at the bottom has **Home**, **Classes**, **Spots** and
**Stats** (the Progress page); **Events**, **Recaps**, **My absences**, **My profile** and
**Contact the school** are under **More**.

The app works on phones in the browser, with nothing to download from an app
store. Whoever wants it beside their other apps presses **Install the app**, in
the menu behind their initials at the top or under **More**. On Android the
browser usually asks and does the rest; on an iPhone, and in some Android
browsers, the app shows the steps. **Home** also suggests it once. An iPhone
needs it there to get notifications.
