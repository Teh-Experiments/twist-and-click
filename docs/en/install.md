# Installing and updating Twist and Click

This guide is for the person setting up Twist and Click for a school. You do not
need to code or use a command line: everything happens in your hosting panel
and in the browser. Allow about 30 minutes.

Menu names vary a little between hosting companies (cPanel, Plesk, Hostinger,
IONOS, SiteGround…). This guide uses cPanel's, the most common; other panels
use similar names.

## What you need

- **A hosting plan with PHP and MySQL.** Almost every web hosting plan has
  them. You need PHP 8.3 or newer and MySQL 8 or MariaDB 10.6 or newer.
- **An address for the app**: its own subdomain, for example
  `classes.myschool.com`, or a subfolder of the school's website, for example
  `myschool.com/classes`. Both work; the app finds its folder by itself. A
  subdomain is safer: in a subfolder the app shares the browser's security
  boundary with the rest of the website, so a hole in, say, an old WordPress
  plugin there could reach the app as a logged-in manager.
- **The `twist-and-click-x.y.z.zip` file** of the version you are installing.
- **An email account** for the school (for example `classes@myschool.com`) to
  send invitations to students. You can set it up at the end.

## 1. Choose the PHP version

In your hosting panel, find **Select PHP Version** or **MultiPHP Manager**
(in Plesk: **PHP Settings**). Choose **8.3** or newer for your domain and
save. If the panel lists PHP's extensions there, turn on **zip** and
**sodium**: the app only needs the first to add a skin from a ZIP file, and the
second to tell you when a new version is out.

## 2. Create the app's address

Under **Domains** or **Subdomains**, create the subdomain (for example
`classes`). The panel suggests a folder for it, for example
`public_html/classes.myschool.com`. Note that folder's name: the app goes
there.

**Using a subfolder instead?** Only if the rest of the website is kept up to
date (see above). Skip the subdomain: create the folder (for
example `classes`) inside the school website's folder, usually
`public_html/classes`, and upload the app there. The address is then
`myschool.com/classes`.

Turn on the security certificate (HTTPS) as well. In cPanel it is usually
under **SSL/TLS Status** or **Let's Encrypt**, and it often switches on by
itself within a few minutes. Wait for it before running the wizard: over
plain `http://` the passwords you type there would travel unprotected, and
the wizard says so.

## 3. Create the database

Under **MySQL Databases** (or the **MySQL Database Wizard**):

1. Create a new database, for example `dance`.
2. Create a user with a long password. Use the panel's password generator.
3. Add the user to the database with **ALL PRIVILEGES**.

Write down these four details exactly as the panel shows them:

| Detail | Example | Note |
| --- | --- | --- |
| Host | `localhost` | Nearly always `localhost`. Some hosts give another, such as `mysql.myschool.com`. |
| Database name | `account_dance` | Many panels put your account name in front. Copy the full name. |
| User | `account_dance` | Also with the prefix. |
| Password | | The one you generated. |

## 4. Upload the files

1. In the panel, open the **File Manager** and go into the folder from step 2.
2. Click **Upload** and upload `twist-and-click-x.y.z.zip`.
3. Select the zip, click **Extract** and extract it into that same folder.
4. Delete the zip; it is no longer needed.

The folder must now contain, among others, `index.html`, an `api` folder, a
`guides` folder and an `.htaccess` file. Files starting with a dot are hidden:
in the File Manager's **Settings**, tick **Show Hidden Files** to see them.

> If you prefer an FTP program such as FileZilla, unzip the file on your
> computer and upload everything inside it, including the `.htaccess` files.

## 5. Run the install wizard

Open your address in a browser, for example `https://classes.myschool.com`.
The install wizard opens:

1. **Check the server.** Every line must be green. If one is red, see
   [Common problems](#common-problems), fix it and click **Check again**.

   Then the wizard asks for a **setup code**, so that only someone with
   access to your hosting can install the app. In the File Manager, open the
   folder `api/storage/app`, open the file whose name starts with
   `install-code` (with **View** or **Edit**), copy the code on the line
   below the one that says "setup code" and paste it in the wizard. The file
   has a random name and shows nothing if someone opens its address in a browser;
   it is deleted once the app is installed.
2. **Database.** Type the four details from step 3. The port is `3306`
   unless your host says otherwise. **Next** tries the connection: when
   something is wrong, it says which detail to check.
3. **School and first manager.** The school's name, time zone and language,
   and your manager name, email and password. Passwords in the app need at
   least 8 characters with lowercase and uppercase letters, a number and a
   symbol; the form ticks off each rule as you type. To find your time zone,
   type part of a city's name.

   If the page is loaded again halfway, the wizard keeps what you typed until
   you close the tab, but asks again for the setup code and the passwords.

   If you tick **Add an example school**, the app is filled with disciplines,
   rooms, a timetable, example students and some absences, so you can try
   it. Pick which one: Swingeando (24 students, monthly or quarterly prices),
   Bosque Swing (50 students, a price per term) or Cabaret Swing (100
   students, bundles by classes a week). Each brings its own look, which you
   can change in **Settings > Appearance**. One button in **Settings >
   System** removes them when you want to start for real.

Click **Install**. It takes a few seconds (up to a minute with the example
school). Then log in with the email and password you chose.

The wizard only appears once. It saved the configuration in the file
`api/.env`: do not delete or share it, it holds the database password.

## 6. Check security

**Settings > System > Health** runs these checks for you and shows each one
green or red. The steps below say what each means and how to fix it.

1. **HTTPS.** Open the address with `https://` and check that it loads.
   Then, in **Settings > System**, turn on **Force HTTPS** so nobody connects
   unencrypted. The app writes this into its `.htaccess` and puts it back
   after every update. (If your panel has its own **Force HTTPS** option, in
   cPanel under **Domains**, that works too.)

2. **Private files.** Open `https://your-address/api/.env` in the browser. You
   must see the app or an error, never text containing `DB_PASSWORD`. If you
   see that text, your hosting ignores `.htaccess` files: do not use the app
   and contact your hosting company.

3. **Secret files.** The app keeps `api/.env`, the logs and the database
   copies readable by your hosting account only, so another customer of the
   same server cannot read them from the disk. If the line **Secret files on
   the server** is not green, it says what to do.

4. **Database copies.** The line stays amber until a manager downloads a
   copy: they are saved on the same hosting as the app. See **Database copies
   and moving to another host**, below.

5. **Two-step login for managers.** A manager sees and can copy the whole
   school's data. Turn it on in **My profile**; with more than one manager,
   also turn on **Require it for managers** in **Settings > School rules**.

6. **Only if the app sits behind a CDN or proxy** such as Cloudflare (most
   schools can skip this). The app limits failed logins per visitor, and by
   default it does not believe the visitor address a proxy forwards, because
   anyone could fake it. Behind such a service every visitor would then look
   like the same one. Add a line to `api/.env` with the service's addresses,
   comma separated, for example `DANCE_TRUSTED_PROXIES=173.245.48.0/20,103.21.244.0/22`
   (Cloudflare publishes its list).

## 7. Set up email

Without email the app works, but students do not get the invitation to create
their password and nobody can reset a forgotten password.

1. In the hosting panel, under **Email Accounts**, create an account, for
   example `classes@myschool.com`. Click **Connect Devices** or **Configure
   Mail Client** to see its details: the **outgoing (SMTP) server**, the
   **port** (usually 465) and the username (usually the full address).
2. In the app, go to **Settings > Email**, type those details and the
   account's password, then your own manager password (asked every time, so
   that someone at an unattended computer cannot redirect the school's
   email), and click **Save**. If you later change the server or the user,
   type the email account's password again too.
3. Click **Send test email**. An email arrives at your manager address. If it
   does not appear within a few minutes, check the spam folder.

If you get an error, check the server and the password, or try port `587`.
You can also use an account from another email provider that allows SMTP.

If the error says that the server did not answer and the details are right, your
hosting may be blocking the emails that go out. Some do, above all with virtual
servers (VPS). Look in its panel for a firewall that blocks ports `465` and
`587`, or ask its support to open them.

> If someone technical prefers to set it in `api/.env` (the `MAIL_` values),
> that works too: the app uses that file while the Settings form is empty.

### Sending limits and spam

Email providers limit how many emails an account sends, and block it for a
while when it goes past. In **Settings > Email**, set **Emails per hour, at
most** and **Emails per day, at most** a little below your provider's limit, to
leave room for the emails you send by hand. For the providers in this table the
app suggests the numbers itself:

| Account | Allows (December 2026) |
| --- | --- |
| Free Gmail | 500 a day |
| Google Workspace | 2,000 a day |
| Hostinger Business Starter | 1,000 a day |
| Hostinger Business Standard or Premium | 3,000 a day |
| IONOS | 50 an hour in the first week, 500 after a month |
| OVHcloud (MX Plan) | about 200 an hour |
| Brevo, free plan | 300 a day |

For any other, look for "sending limits" in your provider's help.

So that your emails are not refused or put in spam, your domain has to vouch for
them with two records, **SPF** and **DKIM**. Most hosting companies add them
themselves; in cPanel you find them under **Email Deliverability**. **Settings >
System > Health** says whether your domain has them.

## 8. Add the scheduled task

The news of open spots, by notification or email, and the outbox (cancellations, group
invitations) are sent by a task the server runs on its own.
In the hosting panel, open **Cron Jobs** and add one that runs **every
minute** (or every five, if the hosting does not allow less) with this
command, changing the path to the folder from step 2:

```
php /home/youruser/public_html/classes.myschool.com/api/artisan schedule:run
```

Some panels need the full path to PHP, for example `/usr/local/bin/php`.
**Settings > System** says when the task last ran. Without it, the app still
sends them while people are using it, but later.

## 9. Get started

- If you installed the example school, remove it in **Settings > System**
  before adding your real students.
- The [Manager's guide](manager.md) explains how to set up the school, the
  timetable, the students and the enrolments.

## Updating to a new version

An update deletes nothing: students, classes and settings stay. Do it at a
quiet time, because the app cannot be used for a few minutes.

### 1. Save your configuration

In the File Manager, download `api/.env` and keep it somewhere private. The
app copies the database by itself right before updating (step 3); to keep
another copy on your computer, click **Make a copy now** in **Settings >
System > Database copies** and download it.

### 2. Upload the new version

Only download new versions from the address the app links to in **Settings >
System**: that notice only appears when the version file carries the
publisher's signature. For technical people: every zip comes with a
`.minisig` signature, which `minisign -Vm twist-and-click-<version>.zip -p
minisign.pub` checks against the `minisign.pub` file of the version you have
installed now.

1. In the File Manager, go into the app's folder.
2. Upload the new zip and extract it into that same folder. When asked, choose
   to **overwrite** the existing files.
3. Delete the zip.

The zip contains neither `api/.env` nor anything in `api/storage`, so your
configuration and data stay as they were. Do not delete those two.

The new version replaces `.htaccess`. If **Force HTTPS** was on, the app
writes it back by itself as soon as someone uses it.

### 3. Update the database

Open the app and log in as a manager. If the new version brings database
changes, you will see the **A new version is here** screen: click **Update
now**. Before changing anything, the app saves a copy of the database.
Meanwhile, students see a notice that the school is updating.

**Settings > System** shows the installed version number.

### If something goes wrong

In **Settings > System > Database copies**, click **Put this copy back** on
the one marked **Before an update**: the data goes back to how it was. If the
new version does not work at all, also upload and extract the previous
version's zip.

## Database copies and moving to another host

The app saves a copy of the database every day and before every update, in
`api/storage/app/private/backups`. It keeps a week of daily copies, the last
five of the others and the one from before the last update.

Those copies are on the same hosting as the app: if the hosting is lost, they
go with it. So, about once a month, a manager opens **Settings > System >
Database copies**, clicks **Download** on the newest one, types their password
and keeps the file somewhere private (it holds every student's name, email and
phone). **Health** turns amber after 30 days without a download, and red when
the daily copy has stopped.

A copy holds the database and nothing else. To rebuild the school somewhere
else you also need, kept in a safe place:

- `api/.env`, downloaded once. Its `APP_KEY` line is the key that locks the
  saved email password, the two-step login keys and the emails waiting to be
  sent.
- The skins the school added (their ZIP files) and, if you want to keep them,
  the recap videos (`api/storage/app/private/recaps`).

**Moving while the old hosting still works.** Copy every file in the folder,
including `api/.env` and `api/storage`, export the database from the hosting's
database tool (phpMyAdmin) and import it on the new host. If the database
details change, correct the `DB_` values in `api/.env`.

**Starting again from a downloaded copy.**

1. Install the app on the new hosting as in steps 1 to 5, with a new, empty
   database. Use the newest version, never an older one than the school had:
   the app refuses a copy saved by a newer version than itself. Any school
   name and manager will do: the copy replaces them.
2. In the File Manager, open the new `api/.env` and replace its `APP_KEY` line
   with the one from the `api/.env` you kept.
3. Log in and open **Settings > System**. The app saves its first copy, which
   creates the folder `api/storage/app/private/backups`.
4. Upload your copy to that folder, with the name it was downloaded with, and
   reload the page: it is in the list.
5. Click **Put this copy back** on it and type your password.
6. Log in again, now with the email and password you had at the school. The
   manager of step 1 is gone.
7. Add the skins again, then follow steps 6 to 8 (security, email, scheduled
   task). The email account comes with the copy: send a test email.

Without the old `APP_KEY` the school's data is all there, but the app cannot
read the saved email password or the two-step login keys. Type the email
password again in **Settings > Email**; students need a new calendar link.
Two-step login is then off for everybody: until each person sets it up again in
**My profile**, their password is enough to log in. If you are a manager, do it
straight away.

## Optional lines in `api/.env`

The wizard writes there only what is your school's own. Nobody needs the lines
below, but someone technical can add one, each on a line of its own. Changes
count from the next page on.

| Line | What for |
| --- | --- |
| `DANCE_BACKUP_PATH=/home/youruser/copies` | Another folder for the database copies. Outside the website's folder. |
| `DANCE_RECAP_PATH=/home/youruser/videos` | Another folder for the class recap videos. |
| `DANCE_SKINS_PATH=/home/youruser/skins` | Another folder for the skins you add. |
| `DANCE_LEAKED_PASSWORD_CHECK=false` | New passwords are no longer checked against the list of leaked ones. |
| `DANCE_TRUSTED_PROXIES=…` | The addresses of a CDN or proxy in front of the app (step 6). |
| `MAIL_HOST=…`, `MAIL_PORT=587`, `MAIL_USERNAME=…`, `MAIL_PASSWORD=…` | The email account, while the form in **Settings > Email** is empty. |

When you change one of the three folders, move what is in the old one to the
new one.

## Common problems

**A red line under "Check the server".**

- *PHP version*: go back to step 1 and choose 8.3 or newer.
- *PHP extension*: the panel's PHP version page usually has a list of
  extensions; turn on the missing one (for example `pdo_mysql`).
- *Writable folder*: in the File Manager, right-click the folder shown
  (`api/storage`, `api/bootstrap/cache` or `api`), choose **Change
  Permissions** and set `755`. If it is still red, try `775`. Apply it to the
  folders inside `api/storage` too.

**"Could not connect to the database".** Check that the database name and
username include your account prefix, that the user was added to the database
with all privileges, and the host.

**Blank page or "500 Error".** Check the PHP version and that the `.htaccess`
file is in the main folder and in `api`. Error details are in
`api/storage/logs`.

**"Not Found" when reloading a page of the app.** The main folder's
`.htaccess` is missing, or the hosting does not allow `.htaccess` files.
Extract the zip again with **Show Hidden Files** turned on.

**"Private files cannot be downloaded from the web" is red.** Your browser
asked your address for `api/.env` and `api/composer.json` and got them:
your hosting is ignoring `api/.htaccess`, so after installing anyone could
download the database password. Upload the `.htaccess` files again (hidden
files shown), or ask your hosting to allow `.htaccess` files (Apache
`AllowOverride All`). Do not install until the line is green.

**"The setup code is not right".** Copy the code again from the
`install-code-….php` file in `api/storage/app`; letters and numbers only matter, not
dashes or capitals. If the file is not there, reload the install page and it
is created again (`api/storage` must be writable).

**The install page shows up again.** The file `api/storage/app/installed.json`
is missing, usually because the `api/storage` folder was deleted. Restore your
backup. Without one, the school is still in the database:

- If `api/.env` is still there, create an empty file called `installed.json` in
  `api/storage/app` and reload the page.
- If `api/.env` is gone too, install into a new, empty database, then import a
  copy of the old one over it from your hosting's database tool (phpMyAdmin).

The wizard never installs over a database that already holds a school.

**I forgot the manager password.** Use **Forgot your password?** on the login
page. It needs email set up, which is why it is best done right after
installing.

**I lost my phone** (two-step login). Log in with one of the recovery codes
saved when turning it on, then turn two-step login off and on again in **My
profile** with the new phone. Without recovery codes, a manager can turn it off
for a student (on their page) or a teacher (in **School > Teachers**). For a
manager, another manager cannot: whoever runs the hosting opens its terminal (SSH, or
the hosting panel's terminal) and runs, with the manager's email:

```
php /home/youruser/public_html/classes.myschool.com/api/artisan two-factor:off manager@myschool.com
```

That manager then logs in with their password alone and can turn it on again.

**"Notifications on phones" is amber in Health.** Notifications leave your
hosting for the services of Google, Apple, Mozilla and Microsoft, and yours
blocks that way out. Ask your hosting to allow outgoing HTTPS connections (port
443) to `fcm.googleapis.com`, `*.push.apple.com`,
`*.push.services.mozilla.com` and `*.notify.windows.com`. Meanwhile that news
goes by email. Notifications also need the app to be open with `https`.

**Skins.** Those the school adds in **Settings > Appearance** are folders in
`api/storage/app/skins`. You can also copy a skin's folder there yourself. The
database copies do not include them. The guide **Making a skin** explains what
goes in one.

**Recap videos.** They are kept in `api/storage/app/private/recaps`, which
cannot be opened from the web. To keep them elsewhere, such as a bigger disk,
write the folder in `api/.env` as `DANCE_RECAP_PATH=/path/to/folder` and give
it write permission. The database copies do not include them: copy that folder
too if you want to keep them. Making a video smaller needs the app open with
https and an up-to-date Chrome, Edge or Safari; elsewhere the original is sent
if it is an H.264 video of up to 200 MB.

**Your own server with nginx.** For technical people: the zip includes
`nginx.conf.example` with the configuration equivalent to the `.htaccess`
files.
