# Twist and Click installieren und aktualisieren

Diese Anleitung ist für die Person, die Twist and Click für eine Schule
einrichtet. Du musst weder programmieren noch eine Kommandozeile benutzen: Alles
passiert in der Verwaltung deines Webhostings und im Browser. Plane etwa
30 Minuten ein.

Die Namen der Menüs unterscheiden sich je nach Hosting-Anbieter ein wenig
(cPanel, Plesk, Hostinger, IONOS, SiteGround…). Diese Anleitung verwendet die von
cPanel, dem verbreitetsten, mit dem englischen Namen in Klammern, weil viele
Verwaltungen auf Englisch sind; andere verwenden ähnliche Namen.

## Was du brauchst

- **Ein Webhosting mit PHP und MySQL.** Fast jedes Webhosting-Paket hat beides.
  Du brauchst PHP 8.3 oder neuer und MySQL 8 oder MariaDB 10.6 oder neuer.
- **Eine Adresse für die App**: eine eigene Subdomain, zum Beispiel
  `kurse.meineschule.de`, oder einen Unterordner der Website der Schule, zum
  Beispiel `meineschule.de/kurse`. Beides funktioniert; die App findet ihren
  Ordner selbst. Eine Subdomain ist sicherer: In einem Unterordner teilt sich die
  App die Schutzgrenze des Browsers mit dem Rest der Website, und eine Lücke in
  einem alten WordPress-Plugin zum Beispiel könnte die App mit den Rechten einer
  eingeloggten Verwaltungsperson erreichen.
- **Die Datei `twist-and-click-x.y.z.zip`** der Version, die du installierst.
- **Ein E-Mail-Konto** der Schule (zum Beispiel `kurse@meineschule.de`), um den
  Teilnehmenden Einladungen zu schicken. Du kannst es am Ende einrichten.

## 1. Die PHP-Version wählen

Suche in der Verwaltung deines Hostings **PHP-Version auswählen** (Select PHP
Version) oder **MultiPHP Manager** (in Plesk: **PHP-Einstellungen**). Wähle für
deine Domain **8.3** oder neuer und speichere. Zeigt die Verwaltung dort die
Erweiterungen von PHP, aktiviere **zip** und **sodium**: Die App braucht die
erste nur, um ein Design aus einer ZIP-Datei hinzuzufügen, und die zweite nur,
um dir zu sagen, dass es eine neue Version gibt.

## 2. Die Adresse der App anlegen

Lege unter **Domains** oder **Subdomains** die Subdomain an (zum Beispiel
`kurse`). Die Verwaltung schlägt dafür einen Ordner vor, zum Beispiel
`public_html/kurse.meineschule.de`. Merk dir den Namen dieses Ordners: Dort kommt
die App hin.

**Lieber ein Unterordner?** Nur, wenn der Rest der Website aktuell gehalten wird
(siehe oben). Überspringe die Subdomain: Lege den Ordner (zum Beispiel `kurse`) im
Ordner der Schulwebsite an, meist `public_html/kurse`, und lade die App dort hoch.
Die Adresse ist dann `meineschule.de/kurse`.

Schalte auch das Sicherheitszertifikat (HTTPS) ein. In cPanel findest du es meist
unter **SSL/TLS-Status** (SSL/TLS Status) oder **Let's Encrypt**, und oft schaltet
es sich innerhalb weniger Minuten von selbst ein. Warte darauf, bevor du den
Assistenten startest: Über einfaches `http://` würden die Passwörter, die du dort
eingibst, ungeschützt übertragen, und der Assistent weist dich darauf hin.

## 3. Die Datenbank anlegen

Unter **MySQL-Datenbanken** (MySQL Databases) oder mit dem **Assistenten für
MySQL-Datenbanken** (MySQL Database Wizard):

1. Lege eine neue Datenbank an, zum Beispiel `tanz`.
2. Lege einen Benutzer mit einem langen Passwort an. Nimm dafür den
   Passwortgenerator der Verwaltung.
3. Füge den Benutzer mit **ALLEN RECHTEN** (ALL PRIVILEGES) zur Datenbank hinzu.

Schreib dir diese vier Angaben genau so auf, wie die Verwaltung sie zeigt:

| Angabe | Beispiel | Hinweis |
| --- | --- | --- |
| Server | `localhost` | Fast immer `localhost`. Manche Anbieter nennen einen anderen, etwa `mysql.meineschule.de`. |
| Name der Datenbank | `konto_tanz` | Viele Verwaltungen stellen deinen Kontonamen voran. Kopiere den ganzen Namen. |
| Benutzer | `konto_tanz` | Ebenfalls mit dem vorangestellten Kontonamen. |
| Passwort | | Das, das du erzeugt hast. |

## 4. Die Dateien hochladen

1. Öffne in der Verwaltung den **Dateimanager** (File Manager) und geh in den Ordner
   aus Schritt 2.
2. Klick auf **Hochladen** (Upload) und lade `twist-and-click-x.y.z.zip` hoch.
3. Markiere die ZIP-Datei, klick auf **Extrahieren** (Extract) und entpacke sie in
   denselben Ordner.
4. Lösche die ZIP-Datei; sie wird nicht mehr gebraucht.

Der Ordner muss jetzt unter anderem `index.html`, einen Ordner `api`, einen Ordner
`guides` und eine Datei `.htaccess` enthalten. Dateien, die mit einem Punkt
beginnen, sind versteckt: Setze in den **Einstellungen** (Settings) des
Dateimanagers das Häkchen bei **Versteckte Dateien anzeigen** (Show Hidden Files),
um sie zu sehen.

> Wenn du lieber ein FTP-Programm wie FileZilla benutzt, entpacke die Datei auf
> deinem Computer und lade alles darin hoch, auch die `.htaccess`-Dateien.

## 5. Den Installationsassistenten starten

Öffne deine Adresse im Browser, zum Beispiel `https://kurse.meineschule.de`. Der
Installationsassistent öffnet sich:

1. **Server prüfen.** Alle Zeilen müssen grün sein. Wenn eine rot ist, sieh unter
   [Häufige Probleme](#haufige-probleme) nach, behebe es und klick auf **Erneut
   prüfen**.

   Dann fragt der Assistent nach einem **Installationscode**, damit nur jemand mit
   Zugang zu deinem Hosting die App installieren kann. Öffne im Dateimanager den
   Ordner `api/storage/app` und darin die Datei, deren Name mit `install-code`
   beginnt (mit **Anzeigen** oder **Bearbeiten**, View oder Edit), kopiere den Code
   aus der Zeile unter der mit „setup code“ und füge ihn im Assistenten ein. Die
   Datei hat einen zufälligen Namen und zeigt nichts an, wenn jemand ihre Adresse im Browser
   öffnet; sie wird gelöscht, sobald die App installiert ist.
2. **Datenbank.** Gib die vier Angaben aus Schritt 3 ein. Der Port ist `3306`, wenn
   dein Anbieter nichts anderes sagt. **Weiter** testet die Verbindung: Wenn etwas
   nicht stimmt, steht dort, welche Angabe du prüfen sollst.
3. **Schule und erstes Verwaltungskonto.** Name, Zeitzone und Sprache der Schule
   sowie dein Name, deine E-Mail und dein Passwort. Passwörter in der App brauchen
   mindestens 8 Zeichen mit Klein- und Großbuchstaben, einer Zahl und einem
   Sonderzeichen; das Formular hakt jede Regel beim Tippen ab. Um deine
   Zeitzone zu finden, tippe einen Teil des Namens einer Stadt.

   Wird die Seite zwischendurch neu geladen, behält der Assistent, was du
   eingetippt hast, bis du den Tab schließt. Nur den Installationscode und die
   Passwörter fragt er noch einmal ab.

   Wenn du **Beispielschule hinzufügen** ankreuzt, füllt sich die App mit
   Tanzstilen, Räumen, einem Stundenplan, erfundenen Teilnehmenden und ein paar
   Abwesenheiten, damit du sie ausprobieren kannst. Wähle, welche: Swingeando (24
   Teilnehmende, Preise pro Monat oder Quartal), Bosque Swing (50 Teilnehmende, ein
   Preis pro Kursblock) oder Cabaret Swing (100 Teilnehmende, Pakete nach Kursen
   pro Woche). Jede bringt ihr eigenes Aussehen mit, das du unter **Einstellungen >
   Darstellung** ändern kannst. Ein Knopf unter **Einstellungen > System** entfernt
   die Daten, wenn du richtig anfangen willst.

Klick auf **Installieren**. Das dauert ein paar Sekunden (mit der Beispielschule bis
zu einer Minute). Danach loggst du dich mit der E-Mail und dem Passwort ein, die du
gewählt hast.

Der Assistent erscheint nur einmal. Er hat die Konfiguration in der Datei `api/.env`
gespeichert: Lösche sie nicht und gib sie nicht weiter, darin steht das Passwort der
Datenbank.

## 6. Die Sicherheit prüfen

**Einstellungen > System > Zustand der Installation** führt diese Prüfungen für dich
durch und zeigt jede grün oder rot. Hier steht, was jede bedeutet und wie du sie in
Ordnung bringst.

1. **HTTPS.** Öffne die Adresse mit `https://` und prüfe, ob sie lädt. Schalte dann
   unter **Einstellungen > System** die Option **HTTPS erzwingen** ein, damit sich
   niemand unverschlüsselt verbindet. Die App schreibt das in ihre `.htaccess` und
   stellt es nach jedem Update wieder her. (Wenn deine Hosting-Verwaltung selbst
   HTTPS erzwingen kann, in cPanel unter **Domains**, geht das auch.)

2. **Private Dateien.** Öffne `https://deine-adresse/api/.env` im Browser. Du musst
   die App oder einen Fehler sehen, niemals einen Text mit `DB_PASSWORD`. Wenn du
   diesen Text siehst, ignoriert dein Hosting die `.htaccess`-Dateien: Benutze die App
   nicht und wende dich an deinen Anbieter.

3. **Geheime Dateien.** Die App lässt `api/.env`, die Protokolle und die Kopien der
   Datenbank nur von deinem Hosting-Konto lesen, damit ein anderer Kunde desselben
   Servers sie nicht von der Festplatte lesen kann. Ist die Zeile **Geheime Dateien
   auf dem Server** nicht grün, steht dort, was zu tun ist.

4. **Kopien der Datenbank.** Die Zeile bleibt gelb, bis jemand aus der Verwaltung
   eine Kopie herunterlädt: Sie liegen auf demselben Hosting wie die App. Siehe
   **Kopien der Datenbank und Umzug zu einem anderen Hosting** weiter unten.

5. **Zwei-Schritt-Login der Verwaltung.** Wer verwaltet, sieht alle Daten der
   Schule und kann sie kopieren. Schalte ihn unter **Mein Profil** ein; bei mehr
   als einer Person in der Verwaltung schalte außerdem **Für die Verwaltung
   vorschreiben** unter **Einstellungen > Regeln der Schule** ein.

6. **Nur wenn die App hinter einem CDN oder Proxy liegt**, etwa Cloudflare (die
   meisten Schulen können das überspringen). Die App begrenzt fehlgeschlagene Logins
   pro Besucheradresse und glaubt der von einem Proxy weitergegebenen Adresse
   standardmäßig nicht, weil jeder sie fälschen könnte. Hinter so einem Dienst sähen
   dann alle wie dieselbe Person aus. Trage in `api/.env` eine Zeile mit den Adressen
   des Dienstes ein, durch Kommas getrennt, zum Beispiel
   `DANCE_TRUSTED_PROXIES=173.245.48.0/20,103.21.244.0/22` (Cloudflare veröffentlicht seine
   Liste).

## 7. E-Mail einrichten

Ohne E-Mail funktioniert die App, aber die Teilnehmenden bekommen keine Einladung, um
ihr Passwort festzulegen, und niemand kann ein vergessenes Passwort zurücksetzen.

1. Lege in der Hosting-Verwaltung unter **E-Mail-Konten** (Email Accounts) ein Konto
   an, zum Beispiel `kurse@meineschule.de`. Klick auf **Geräte verbinden** (Connect
   Devices) oder **E-Mail-Programm einrichten** (Configure Mail Client), um seine
   Daten zu sehen: den **Postausgangsserver (SMTP)**, den **Port** (meist 465) und den
   Benutzernamen (meist die vollständige Adresse).
2. Geh in der App zu **Einstellungen > E-Mail**, gib diese Daten und das Passwort des
   Kontos ein, dann dein eigenes Passwort (es wird jedes Mal abgefragt, damit niemand
   an einem unbeaufsichtigten Computer die E-Mails der Schule umleiten kann), und
   klick auf **Speichern**. Wenn du später den Server oder den Benutzer änderst, gib
   auch das Passwort des E-Mail-Kontos noch einmal ein.
3. Klick auf **Test-E-Mail senden**. An deiner eigenen Adresse kommt eine E-Mail an.
   Wenn sie nach ein paar Minuten nicht da ist, sieh im Spam-Ordner nach.

Wenn ein Fehler erscheint, prüfe den Server und das Passwort oder versuch es mit Port
`587`. Du kannst auch ein Konto bei einem anderen E-Mail-Anbieter benutzen, der SMTP
erlaubt.

Wenn der Fehler sagt, dass der Server nicht geantwortet hat, und die Angaben
stimmen, blockiert dein Hosting vielleicht ausgehende E-Mails. Manche tun das, vor
allem bei virtuellen Servern (VPS). Such in seinem Panel nach einer Firewall, die
die Ports `465` und `587` sperrt, oder bitte den Support, sie zu öffnen.

> Wenn jemand mit technischer Erfahrung es lieber in `api/.env` einstellt (die Werte
> mit `MAIL_`), geht das auch: Die App benutzt diese Datei, solange das Formular in den
> Einstellungen leer ist.

### Versandgrenzen und Spam

E-Mail-Anbieter begrenzen, wie viele E-Mails ein Konto verschickt, und sperren es
eine Zeit lang, wenn es mehr sind. Stelle unter **Einstellungen > E-Mail** die
**E-Mails pro Stunde, höchstens** und **E-Mails pro Tag, höchstens** etwas unter die
Grenze deines Anbieters, damit Platz für die E-Mails bleibt, die du selbst schreibst.
Für die Anbieter in dieser Tabelle schlägt die App die Zahlen selbst vor:

| Konto | Erlaubt (Dezember 2026) |
| --- | --- |
| Kostenloses Gmail | 500 pro Tag |
| Google Workspace | 2.000 pro Tag |
| Hostinger Business Starter | 1.000 pro Tag |
| Hostinger Business Standard oder Premium | 3.000 pro Tag |
| IONOS | 50 pro Stunde in der ersten Woche, 500 nach einem Monat |
| OVHcloud (MX Plan) | etwa 200 pro Stunde |
| Brevo, kostenloser Tarif | 300 pro Tag |

Bei allen anderen suche in der Hilfe deines Anbieters nach „Versandlimit“.

Damit deine E-Mails nicht abgelehnt werden oder im Spam landen, muss deine Domain mit
zwei Einträgen für sie bürgen: **SPF** und **DKIM**. Die meisten Hosting-Anbieter
tragen sie selbst ein; in cPanel findest du sie unter **Email Deliverability**
(E-Mail-Zustellbarkeit). **Einstellungen > System > Zustand der Installation** sagt
dir, ob deine Domain sie hat.

## 8. Die geplante Aufgabe hinzufügen

Die Neuigkeiten zu freien Plätzen, als Mitteilung oder E-Mail, und der Postausgang (Absagen, Einladungen an viele)
werden von einer Aufgabe verschickt, die der Server von selbst ausführt. Öffne in der
Hosting-Verwaltung **Cron-Jobs** (Cron Jobs) und lege einen an, der **jede Minute**
läuft (oder alle fünf Minuten, wenn das Hosting nicht weniger erlaubt), mit diesem
Befehl. Ersetze den Pfad durch den Ordner aus Schritt 2:

```
php /home/deinbenutzer/public_html/kurse.meineschule.de/api/artisan schedule:run
```

Manche Verwaltungen brauchen den vollständigen Pfad zu PHP, zum Beispiel
`/usr/local/bin/php`. Unter **Einstellungen > System** steht, wann die Aufgabe zuletzt
gelaufen ist. Ohne sie verschickt die App sie trotzdem, während jemand sie
benutzt, aber später.

## 9. Loslegen

- Wenn du die Beispielschule installiert hast, entferne sie unter **Einstellungen >
  System**, bevor du deine echten Teilnehmenden hinzufügst.
- Die [Anleitung für die Verwaltung](manager.md) erklärt, wie du die Schule, den
  Stundenplan, die Teilnehmenden und die Anmeldungen einrichtest.

## Auf eine neue Version aktualisieren

Ein Update löscht nichts: Teilnehmende, Kurse und Einstellungen bleiben. Mach es zu
einer ruhigen Zeit, denn die App ist ein paar Minuten lang nicht benutzbar.

### 1. Deine Konfiguration sichern

Lade im Dateimanager `api/.env` herunter und bewahre die Datei an einem privaten Ort
auf. Die App kopiert die Datenbank direkt vor dem Update selbst (Schritt 3); wenn du
eine weitere Kopie auf deinem Computer haben willst, klick unter **Einstellungen >
System > Kopien der Datenbank** auf **Jetzt eine Kopie erstellen** und lade sie
herunter.

### 2. Die neue Version hochladen

Lade neue Versionen nur von der Adresse herunter, auf die die App unter
**Einstellungen > System** verweist: Dieser Hinweis erscheint nur, wenn die
Versionsdatei die Signatur des Herausgebers trägt. Für Leute mit technischer
Erfahrung: Zu jeder ZIP-Datei gibt es eine `.minisig`-Signatur, die der Befehl
`minisign -Vm twist-and-click-<version>.zip -p minisign.pub` mit der Datei
`minisign.pub` der gerade installierten Version prüft.

1. Geh im Dateimanager in den Ordner der App.
2. Lade die neue ZIP-Datei hoch und entpacke sie in denselben Ordner. Wenn du gefragt
   wirst, wähle, dass vorhandene Dateien **überschrieben** werden (overwrite).
3. Lösche die ZIP-Datei.

Die ZIP-Datei enthält weder `api/.env` noch etwas aus `api/storage`, deine
Konfiguration und deine Daten bleiben also, wie sie waren. Lösche diese beiden nicht.

Die neue Version ersetzt `.htaccess`. Wenn **HTTPS erzwingen** eingeschaltet war,
schreibt die App es von selbst wieder hinein, sobald jemand sie benutzt.

### 3. Die Datenbank aktualisieren

Öffne die App und logge dich mit einem Verwaltungskonto ein. Wenn die neue Version die
Datenbank ändert, siehst du den Bildschirm **Eine neue Version ist da**: Klick auf
**Jetzt aktualisieren**. Bevor sich etwas ändert, speichert die App eine Kopie der
Datenbank. In der Zwischenzeit sehen die Teilnehmenden einen Hinweis, dass die Schule
gerade aktualisiert wird.

Unter **Einstellungen > System** steht die Nummer der installierten Version.

### Wenn etwas schiefgeht

Klick unter **Einstellungen > System > Kopien der Datenbank** bei der Kopie mit dem
Vermerk **Vor einem Update** auf **Diese Kopie zurückspielen**: Die Daten sind dann
wieder wie vorher. Wenn die neue Version gar nicht funktioniert, lade auch die
ZIP-Datei der vorherigen Version hoch und entpacke sie.

## Kopien der Datenbank und Umzug zu einem anderen Hosting

Die App speichert jeden Tag und vor jedem Update eine Kopie der Datenbank, in
`api/storage/app/private/backups`. Sie behält die täglichen Kopien einer Woche, die
letzten fünf der übrigen und die von vor dem letzten Update.

Diese Kopien liegen auf demselben Hosting wie die App: Geht das Hosting verloren,
sind sie auch weg. Deshalb öffnet jemand aus der Verwaltung etwa einmal im Monat
**Einstellungen > System > Kopien der Datenbank**, klickt bei der neuesten auf
**Herunterladen**, gibt das eigene Passwort ein und bewahrt die Datei an einem
privaten Ort auf (sie enthält Namen, E-Mail-Adressen und Telefonnummern aller
Teilnehmenden). Der **Zustand der Installation** wird gelb, wenn 30 Tage lang
keine heruntergeladen wurde, und rot, wenn die tägliche Kopie ausbleibt.

Eine Kopie enthält die Datenbank und sonst nichts. Um die Schule woanders wieder
aufzubauen, brauchst du außerdem, sicher aufbewahrt:

- `api/.env`, einmal heruntergeladen. Die Zeile `APP_KEY` darin ist der Schlüssel,
  der das gespeicherte E-Mail-Passwort, die Schlüssel des Zwei-Schritt-Logins und
  die wartenden E-Mails schützt.
- Die Designs, die die Schule hinzugefügt hat (ihre ZIP-Dateien), und, wenn du sie
  behalten willst, die Recap-Videos (`api/storage/app/private/recaps`).

**Umziehen, solange das alte Hosting noch läuft.** Kopiere alle Dateien des
Ordners, auch `api/.env` und `api/storage`, exportiere die Datenbank mit dem
Datenbankwerkzeug des Hostings (phpMyAdmin) und importiere sie beim neuen
Anbieter. Wenn sich die Angaben zur Datenbank ändern, korrigiere die Werte mit
`DB_` in `api/.env`.

**Mit einer heruntergeladenen Kopie neu anfangen.**

1. Installiere die App beim neuen Hosting wie in den Schritten 1 bis 5, mit einer
   neuen, leeren Datenbank. Nimm die neueste Version, nie eine ältere als die
   bisherige der Schule: Die App lehnt eine Kopie ab, die mit einer neueren
   Version als ihrer eigenen gespeichert wurde. Schulname und Verwaltungskonto
   sind egal: Die Kopie ersetzt sie.
2. Öffne im Dateimanager die neue `api/.env` und ersetze ihre Zeile `APP_KEY`
   durch die aus der `api/.env`, die du aufbewahrt hast.
3. Logge dich ein und öffne **Einstellungen > System**. Die App speichert ihre
   erste Kopie und legt dabei den Ordner `api/storage/app/private/backups` an.
4. Lade deine Kopie in diesen Ordner hoch, mit dem Namen, unter dem sie
   heruntergeladen wurde, und lade die Seite neu: Sie steht in der Liste.
5. Klick bei ihr auf **Diese Kopie zurückspielen** und gib dein Passwort ein.
6. Logge dich noch einmal ein, jetzt mit der E-Mail-Adresse und dem Passwort, die
   du in der Schule hattest. Das Verwaltungskonto aus Schritt 1 gibt es nicht mehr.
7. Füge die Designs wieder hinzu und folge dann den Schritten 6 bis 8 (Sicherheit,
   E-Mail, geplante Aufgabe). Das E-Mail-Konto kommt mit der Kopie: Schick eine
   Test-E-Mail.

Ohne den alten `APP_KEY` sind alle Daten der Schule da, aber die App kann das
gespeicherte E-Mail-Passwort und die Schlüssel des Zwei-Schritt-Logins nicht mehr
lesen. Gib das E-Mail-Passwort unter **Einstellungen > E-Mail** neu ein; die
Teilnehmenden brauchen einen neuen Kalenderlink. Der Zwei-Schritt-Login ist dann
für alle aus: Bis ihn jede Person unter **Mein Profil** neu einrichtet, reicht
ihr Passwort zum Einloggen. Als Verwaltung solltest du das sofort tun.

## Optionale Zeilen in `api/.env`

Der Assistent schreibt dort nur hinein, was zu deiner Schule gehört. Niemand
braucht die Zeilen hier unten, aber jemand mit technischen Kenntnissen kann
welche ergänzen, jede in einer eigenen Zeile. Änderungen gelten ab der nächsten
Seite.

| Zeile | Wofür |
| --- | --- |
| `DANCE_BACKUP_PATH=/home/deinbenutzer/kopien` | Ein anderer Ordner für die Kopien der Datenbank. Außerhalb des Ordners der Website. |
| `DANCE_RECAP_PATH=/home/deinbenutzer/videos` | Ein anderer Ordner für die Recap-Videos der Kurse. |
| `DANCE_SKINS_PATH=/home/deinbenutzer/designs` | Ein anderer Ordner für die Designs, die du hinzufügst. |
| `DANCE_LEAKED_PASSWORD_CHECK=false` | Neue Passwörter werden nicht mehr mit der Liste der geleakten verglichen. |
| `DANCE_TRUSTED_PROXIES=…` | Die Adressen eines CDN oder Proxys vor der App (Schritt 6). |
| `MAIL_HOST=…`, `MAIL_PORT=587`, `MAIL_USERNAME=…`, `MAIL_PASSWORD=…` | Das E-Mail-Konto, solange das Formular in **Einstellungen > E-Mail** leer ist. |

Wenn du einen der drei Ordner änderst, verschiebe in den neuen, was im alten liegt.

## Häufige Probleme

**Eine rote Zeile bei „Server prüfen“.**

- *PHP-Version*: Geh zurück zu Schritt 1 und wähle 8.3 oder neuer.
- *PHP-Erweiterung*: Die Seite mit der PHP-Version hat meist eine Liste von
  Erweiterungen; schalte die fehlende ein (zum Beispiel `pdo_mysql`).
- *Beschreibbarer Ordner*: Klick im Dateimanager mit der rechten Maustaste auf den
  genannten Ordner (`api/storage`, `api/bootstrap/cache` oder `api`), wähle
  **Berechtigungen ändern** (Change Permissions) und setze `755`. Wenn die Zeile immer
  noch rot ist, versuch `775`. Mach dasselbe mit den Ordnern in `api/storage`.

**„Keine Verbindung zur Datenbank“.** Prüfe, ob der Name der Datenbank und der
Benutzer den vorangestellten Kontonamen enthalten, ob er mit allen
Rechten zur Datenbank hinzugefügt wurde, und den Server.

**Leere Seite oder „Fehler 500“.** Prüfe die PHP-Version und ob die Datei `.htaccess`
im Hauptordner und in `api` liegt. Einzelheiten zu Fehlern stehen in
`api/storage/logs`.

**„Not Found“ beim Neuladen einer Seite der App.** Im Hauptordner fehlt die
`.htaccess`, oder das Hosting erlaubt keine `.htaccess`-Dateien. Entpacke die ZIP-Datei
noch einmal, während versteckte Dateien angezeigt werden.

**„Private Dateien können nicht aus dem Web heruntergeladen werden“ ist rot.** Dein
Browser hat deine Adresse nach `api/.env` und `api/composer.json` gefragt und
sie bekommen: Dein Hosting ignoriert `api/.htaccess`, und nach der Installation könnte
jeder das Passwort der Datenbank herunterladen. Lade die `.htaccess`-Dateien noch
einmal hoch (mit angezeigten versteckten Dateien) oder bitte deinen Anbieter,
`.htaccess`-Dateien zu erlauben (in Apache `AllowOverride All`). Installiere erst, wenn
die Zeile grün ist.

**„Der Installationscode stimmt nicht“.** Kopiere den Code noch einmal aus der Datei
`install-code-….php` in `api/storage/app`; es zählen nur Buchstaben und Zahlen, nicht
Bindestriche oder Großschreibung. Wenn die Datei nicht da ist, lade die
Installationsseite neu, dann wird sie wieder angelegt (`api/storage` muss beschreibbar
sein).

**Die Installationsseite erscheint wieder.** Die Datei `api/storage/app/installed.json`
fehlt, meist weil der Ordner `api/storage` gelöscht wurde. Spiele deine Sicherung
zurück. Ohne Sicherung ist deine Schule immer noch in der Datenbank:

- Wenn `api/.env` noch da ist, lege in `api/storage/app` eine leere Datei namens
  `installed.json` an und lade die Seite neu.
- Wenn auch `api/.env` fehlt, installiere in eine neue, leere Datenbank und
  importiere dann mit dem Datenbank-Werkzeug deines Hostings (phpMyAdmin) eine
  Kopie der alten darüber.

Der Assistent installiert nie über eine Datenbank, in der schon eine Schule ist.

**Ich habe das Passwort für die Verwaltung vergessen.** Benutze **Passwort vergessen?**
auf der Login-Seite. Dafür muss E-Mail eingerichtet sein, deshalb machst du das am
besten gleich nach der Installation.

**Ich habe mein Handy verloren** (Zwei-Schritt-Login). Logge dich mit einem der
Wiederherstellungscodes ein, die du beim Einschalten gespeichert hast, und schalte den
Zwei-Schritt-Login dann unter **Mein Profil** mit dem neuen Handy aus und wieder ein.
Ohne Wiederherstellungscodes kann die Verwaltung ihn für Teilnehmende (auf ihrer Seite)
oder Lehrkräfte (unter **Schule > Lehrkräfte**) ausschalten. Für ein Verwaltungskonto
kann das kein anderes Verwaltungskonto: Wer das Hosting betreut, öffnet dessen Terminal
(SSH oder das Terminal der Hosting-Verwaltung) und führt diesen Befehl mit der E-Mail
des Verwaltungskontos aus:

```
php /home/deinbenutzer/public_html/kurse.meineschule.de/api/artisan two-factor:off verwaltung@meineschule.de
```

Danach reicht für dieses Konto das Passwort zum Einloggen, und der Zwei-Schritt-Login
lässt sich wieder einschalten.

**„Mitteilungen auf dem Handy“ ist im Zustand der Installation gelb.** Mitteilungen gehen von
deinem Hosting zu den Diensten von Google, Apple, Mozilla und Microsoft, und deines
sperrt diesen Weg. Bitte dein Hosting, ausgehende HTTPS-Verbindungen (Port 443) zu
`fcm.googleapis.com`, `*.push.apple.com`, `*.push.services.mozilla.com` und
`*.notify.windows.com` zu erlauben. Bis dahin gehen diese Neuigkeiten per E-Mail
raus. Mitteilungen brauchen außerdem, dass die App mit `https` geöffnet wird.

**Designs.** Die, die die Schule unter **Einstellungen > Darstellung** hinzufügt, sind
Ordner in `api/storage/app/skins`. Du kannst den Ordner eines Designs auch selbst dorthin
kopieren. Die Kopien der Datenbank enthalten sie nicht. Die Anleitung [Ein Design
erstellen](skins.md) erklärt, was hineingehört.

**Recap-Videos.** Sie liegen in `api/storage/app/private/recaps`, einem Ordner, der sich
nicht aus dem Web öffnen lässt. Wenn sie woanders liegen sollen, etwa auf einer größeren
Festplatte, trage den Ordner in `api/.env` als `DANCE_RECAP_PATH=/pfad/zum/ordner` ein und
gib ihm Schreibrechte. Die Kopien der Datenbank enthalten sie nicht: Kopiere auch diesen
Ordner, wenn du sie behalten willst. Um ein Video zu verkleinern, muss die App mit https
in einem aktuellen Chrome, Edge oder Safari geöffnet sein; sonst wird das Original
geschickt, wenn es ein H.264-Video mit höchstens 200 MB ist.

**Dein eigener Server mit nginx.** Für Leute mit technischer Erfahrung: Die ZIP-Datei
enthält `nginx.conf.example` mit der Konfiguration, die den `.htaccess`-Dateien
entspricht.
