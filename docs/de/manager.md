# Anleitung für die Verwaltung

Diese Anleitung erklärt, wie du mit Twist and Click eine Schule verwaltest: was
du zuerst einrichtest, was jeden Tag anfällt und was die Teilnehmenden sehen.
Wie du die App installierst oder aktualisierst, steht in der
[Installationsanleitung](install.md).

## Erste Schritte

Am Computer ist das Menü links: oben die Bildschirme für jeden Tag (**Heute**,
**Kalender**, **Teilnehmende**, **Anmeldungen**, **Events**, **Statistik**) und
darunter die Gruppe **Einrichtung** (**Schule**, **Einstellungen**). Auf dem
Handy hat die untere Leiste **Heute**, **Kalender** und **Teilnehmende**, der
Rest steht unter **Mehr**.

Richte die Schule in dieser Reihenfolge ein, denn jeder Schritt baut auf dem
vorigen auf:

1. **Schule**: Tanzstile mit ihren Levels, Räume, Kursblöcke und freie Tage.
2. **Kalender**: die Kurse, die sich jede Woche wiederholen (**Neuer Kurs**).
3. **Teilnehmende**: Füge sie hinzu und schick ihnen die Einladung.
4. **Anmeldungen**: Trage alle in ihre Kurse des Kursblocks ein.

Wenn du die Beispielschule installiert hast, sieh dir an, wie sie eingerichtet
ist, und entferne sie dann unter **Einstellungen > System > Beispieldaten
entfernen**.

Auf jedem Bildschirm gilt: Wenn du weggehst oder ein Fenster mit ungespeicherten
Änderungen schließt, fragt die App vorher; **Weiter bearbeiten** lässt alles, wie
es war. **Abbrechen** schließt das Fenster ohne Frage. Fehlt beim **Speichern**
etwas, bringt sie dich dorthin.

## Schule

**Tanzstile und Level.** Ein Tanzstil ist zum Beispiel Lindy Hop oder Tango. Er
kann so sein:

- **Paartanz**: Die Teilnehmenden tanzen als _Leader_, _Follower_ oder beides.
  Die App zählt für jeden Kurs, wie viele es von jeder Rolle gibt.
- **Solo**: ohne Rollen, zum Beispiel Solo Jazz. Machst du daraus später einen
  Paartanz, haben die Teilnehmenden noch keine Rolle: Die App fragt vorher nach,
  und **Anmeldungen** markiert diese Kurse, bis du sagst, wer führt und wer
  folgt.

Jeder Tanzstil hat seine Level. Zieh sie in die richtige Reihenfolge, vom
leichtesten zum schwersten: Die Reihenfolge ist für die freien Plätze wichtig.
Jeder Tanzstil zeigt seine wöchentlichen Kurse und seine Teilnehmenden in diesem
Kursblock, und jedes Level seine Teilnehmenden. Klick auf einen Tanzstil oder
ein Level, um es zu ändern; **Löschen** ist in diesem Formular.

**Räume.** Zwei Kurse können nicht gleichzeitig im selben Raum sein. Jeder Raum
ist eine Karte mit seiner Kapazität, wie viele wöchentliche Kurse und Stunden
pro Woche er hat, und seinem vollsten Kurs in diesem Kursblock im Vergleich zur
Kapazität („15 von 20 Plätzen belegt“). **Im Kalender ansehen** öffnet den
Kalender mit diesem Raum.

**Kursblöcke.** Ein Kursblock ist der Zeitraum, für den eine Anmeldung gilt:
monatlich, zweimonatlich oder vierteljährlich. Aus wöchentlichen Kursen werden
Termine mit Datum für jede Woche des Kursblocks. Kursblöcke dürfen sich nicht
überschneiden, und ein Kursblock dauert höchstens ein Jahr. Der aktuelle steht
zuerst, mit seinem Stand („Woche 12 von 14 · noch 12 Tage“), dann kommen die
nächsten und eingeklappt die vergangenen. Jede Karte zeigt ihre Wochen,
Kurstermine, die Termine, die wegen freier Tage ausfallen, und die angemeldeten
Personen. Ein gelber Hinweis warnt, wenn zwischen zwei Kursblöcken Tage liegen,
die kein Kursblock abdeckt: An diesen Tagen finden keine Kurse statt.

**Teilnehmende pro Kurs** klappt im Formular eines Kursblocks die Liste der
Kurse auf. Dort legst du fest, wie viele Teilnehmende jeder Kurs in diesem
Kursblock aufnimmt. Bleibt ein Kurs leer, gilt die Kapazität seines Raums, die
grau angezeigt wird. Die Zahl kann kleiner oder größer sein als die des Raums.
Ein neuer Kursblock beginnt mit den Zahlen des letzten. Das Limit hält dich nie
auf: Du kannst mehr Personen anmelden, und unter **Anmeldungen** steht, wie
viele über dem Limit sind.

Mit dem Knopf **Preise** auf der Karte eines Kursblocks legst du fest, was jeder
wöchentliche Kurs kostet, in dem jemand angemeldet ist, mit einer oder mehreren
**Zahlungsweisen**: **für den ganzen Kursblock**, **pro Quartal**, **pro
Monat**, **pro Woche** oder **pro Termin** (jeder Kurstermin; freie Tage und
abgesagte Termine werden nicht berechnet). So rechnet jede Schule auf ihre Art
ab und kann zum Beispiel 50 € im Monat oder 140 € im Quartal anbieten, günstiger
für alle, die auf einmal zahlen. Wer nur einen Teil eines Monats oder Quartals
dabei ist, zahlt seinen Anteil. Bei mehreren Zahlungsweisen wählst du, welche
neue Anmeldungen bekommen. Im selben Dialog können Kurse, die etwas anderes
kosten (etwa ein Kurs von 90 Minuten), für jede Zahlungsweise ihren eigenen
Preis haben. Ein neuer Kursblock übernimmt die Preise des vorherigen. Mit
Preisen berechnet **Statistik > Einnahmen**, was die Schule einnehmen sollte.
Die Währung wählst du unter **Einstellungen > Regeln der Schule**.

**Pakete** richten den Preis danach, wie viele Kurse pro Woche jemand macht, wie
es viele Schulen tun: zum Beispiel Einzel (1 Kurs) für 45 € im Monat, Doppel (2
Kurse) für 80 € und Voll (3 Kurse) für 110 €. Füge sie unter **Pakete** im
selben Dialog hinzu, mit einem Preis für jede Zahlungsweise außer pro Termin:
Ein Paket gilt für so viele Kurse pro Woche, nicht für jeden Termin. Wer mehr
Kurse macht, als das größte Paket hat, zahlt das größte und dazu die Pakete, die
zum Rest passen (5 Kurse = Voll + Doppel); Kurse, die kein Paket abdeckt, kosten
den normalen Preis. Kurse mit eigenem Preis bleiben außerhalb der Pakete.

**Paare** können weniger zahlen als zwei einzelne Personen. Trage unter **Paare:
zwei Personen zusammen** im selben Dialog ein, was die beiden zusammen für einen
Kurs zahlen, für jede Zahlungsweise: zum Beispiel 72 € im Monat statt 40 € pro
Person. Beide zahlen davon die Hälfte. Lass das Feld leer, wenn Paare dasselbe
zahlen wie alle anderen. Auch ein Kurs mit eigenem Preis kann einen eigenen
Paarpreis haben; ohne ihn zahlen beide den Preis dieses Kurses. Ein Kurs, der zu
diesem Preis als Paar getanzt wird, zählt nicht für ein Paket. Der Preis gilt,
solange die beiden unter **Anmeldungen** verbunden sind. Wenn sie mittendrin
anfangen oder aufhören, sind also nur die gemeinsamen Tage günstiger.

Auch ein **einzelner Termin** hat einen Preis, für alle, die nicht angemeldet
sind und einmal kommen, zum Beispiel ein Gast aus einer anderen Stadt. Er steht
im selben Dialog, und ein Kurs, der etwas anderes kostet, kann seinen eigenen
haben. Bleibt das Feld leer, gilt der Preis pro Termin, wenn du ihn anbietest.

**Freie Tage.** An freien Tagen findet kein Kurs statt: Die Termine erscheinen
als abgesagt und kommen von selbst zurück, wenn du den freien Tag löschst. Jeder
Eintrag zeigt seine Daten, wie viele Tage er dauert, seinen Kursblock und wie
viele Termine ausfallen. Termine, die schon stattgefunden haben, fallen nie aus.
Die nächsten stehen zuerst; vergangene sind eingeklappt. Wenn du einen
hinzufügst oder änderst, sagt dir das Formular vor dem Speichern, welche Termine
ausfallen und wie viele Teilnehmende und Lehrkräfte das betrifft. Lass das
Häkchen gesetzt, dann bekommen alle eine einzige Nachricht mit ihren
ausgefallenen Terminen. Wenn du freie Tage verkürzt oder löschst, kannst du auf
dieselbe Weise Bescheid geben, welche Termine doch stattfinden. Der letzte Tag
füllt sich von selbst mit dem ersten aus; ändere ihn, wenn es mehr Tage sind.
Ein Termin, den du auf eine andere Zeit oder in einen anderen Raum verschoben
hattest, behält diesen Raum, falls du den freien Tag löschst. Um ihn
freizugeben, öffne den Termin und wähle im Menü **Diesen Termin endgültig
absagen**.

**Lehrkräfte.** Jede Lehrkraft bekommt ein Konto und eine E-Mail, um ihr
Passwort festzulegen. Wähle, was sie sieht: **Nur eigene Kurse** oder **Der
ganze Kalender** (für alle, die Vertretungen machen). In beiden Fällen kann sie
bei den Terminen, die sie sieht, markieren, wer nicht da war. Bei jeder
Lehrkraft stehen ihre Kurse; einem Kurs gibst du seine Lehrkräfte, indem du sie
im Kursformular ankreuzt (siehe Kalender). Deaktivierte Lehrkräfte können sich
nicht einloggen. Namen, die vor der Einführung der Konten in Kurse eingetragen
wurden, stehen unter **Namen von Lehrkräften ohne Konto**: **Konto anlegen**
macht aus einem Namen eine Lehrkraft, die diese Kurse übernimmt.

**Abzeichen.** Die eigenen Abzeichen der Schule, die du selbst vergibst (siehe
**Fortschritt und Abzeichen**).

Um einen Raum, einen Kursblock oder freie Tage zu ändern, klick auf die Karte;
die eines Kursblocks hat auch einen Knopf **Bearbeiten**. **Löschen** ist in
diesem Formular. Wenn kürzere Daten oder das Löschen eines Kursblocks
Teilnehmende, Abmeldungen oder belegte freie Plätze mitnehmen, sagt dir die App,
wie viele, und fragt vorher; bei kürzeren Daten fragt sie auch nach Terminen mit
eigener Uhrzeit, eigenem Raum oder eigener Lehrkraft. War es ein Versehen, trag
die alten Daten wieder ein: Abgesagte Termine kommen abgesagt zurück, und auch
die Abmeldungen sind wieder da. Ein Termin mit eigener Uhrzeit, eigenem Raum oder
eigener Lehrkraft kommt wie jede Woche zurück.

## Kalender

Der Kalender zeigt die tatsächlichen Termine jeder Woche, mit einer Farbe pro
Tanzstil, Beginn und Ende, Raum und Lehrkräften, wie viele der Angemeldeten
kommen, und einer Warnung, wenn eine Rolle fehlt. Bei mehreren Räumen zeigen die
Tabs oben jeweils einen Raum. Auf dem Handy siehst du einen Tag auf einmal:
Wähle den Tag in der Reihe oben.

**Wöchentliche Kurse.** Im Kalender richtest du auch den Stundenplan ein. Klick
auf **Neuer Kurs** oder auf das **+** eines Tages und wähle Tanzstil, Level,
Raum, Tag, Uhrzeit, Dauer und Lehrkräfte (kreuze ihre Konten an, oder tippe nur
dann einen Namen ein, wenn eine Lehrkraft kein Konto hat). Der Kurs wiederholt
sich jede Woche in jedem Kursblock, ab dem Datum unter **Ab welchem Datum** (die
Woche, die du gerade ansiehst, oder heute). Der Stift an einem Kurs bearbeitet
diesen wöchentlichen Kurs: Die Änderung gilt für jede Woche.

- **Tag, Uhrzeit, Dauer oder Raum ab einem Datum ändern.** Wähle unter **Ab
  welchem Datum**, wann die Änderung beginnt; die Termine davor bleiben, wie sie
  sind. Der Rest (Level, Lehrkräfte, freie Plätze) ändert sich heute; vergangene
  Termine behalten das Level und die Lehrkräfte, die sie hatten. Das Formular
  sagt dir, wie viele Teilnehmende das betrifft, und wenn du das Häkchen gesetzt
  lässt, bekommen sie und die Lehrkräfte mit Konto eine Nachricht mit Vorher und
  Nachher. Die Teilnehmenden sehen die Änderung auch unter **Meine Kurse**.
- **Ändern, wer ihn jede Woche gibt.** Setze oder entferne im selben Formular die
  Häkchen bei den Lehrkräften. Wer neu dazukommt oder den Kurs abgibt, bekommt
  Bescheid, außer du entfernst das Häkchen.
- Für jeden Kurs kann eine Änderung auf ihr Datum warten. Wenn du den Kurs
  wieder bearbeitest, zeigt das Formular sie an, mit **Änderung entfernen**,
  damit der Kurs bleibt, wie er war.
- Um Uhrzeit, Raum oder Lehrkraft eines einzelnen Termins zu ändern, ihn
  abzusagen oder seine freien Plätze zu sperren, öffne ihn. Auf einen anderen
  Tag lässt er sich nicht verlegen. Eine kleine Uhr neben der Uhrzeit markiert
  Termine mit anderer Uhrzeit, anderem Raum oder anderer Lehrkraft.
- Wenn durch einen neuen Tag oder eine neue Uhrzeit Termine wegfallen würden,
  für die es schon Abwesenheiten, übernommene freie Plätze oder eine eigene
  Uhrzeit, Lehrkraft oder einen eigenen Raum gibt, sagt dir die App, wie viele
  es sind, und fragt vorher nach.
- Wenn jemand durch das Speichern eines Kurses zwei Kurse zur selben Zeit hätte,
  ob Teilnehmende oder Lehrkräfte, sagt dir die App, wer das ist und in welchem
  Kurs, und fragt vorher nach. Du kannst trotzdem speichern und es später
  klären.
- Einen Kurs zu **deaktivieren** entfernt seine künftigen Termine, behält aber
  seinen Verlauf. Seine Teilnehmenden werden ausgetragen: Sie zählen nicht mehr zu
  den erwarteten Einnahmen und können in den Kurs, der ihn ersetzt. Die App sagt
  dir, wie viele es sind, und fragt vorher nach. Die App informiert sie nicht:
  Sag ihnen selbst Bescheid. Inaktive Kurse stehen in der
  eingeklappten Liste **Inaktive Kurse** unter der Woche, wo du sie bearbeiten
  oder reaktivieren kannst. Ein reaktivierter Kurs ist leer: Melde alle wieder an.
  Ein Kurs, der schon stattgefunden hat, lässt sich nicht löschen: Deaktiviere ihn.
- **In diesem Kurs nie freie Plätze anbieten** verhindert, dass Teilnehmende
  anderer Kurse dort Lücken füllen.
- An Tagen, die noch kein Kursblock abdeckt, erscheinen die wöchentlichen Kurse
  mit gestricheltem Rand und ohne Datum, damit du den Stundenplan vorbereiten
  kannst, bevor du den Kursblock anlegst. Wenn es den nächsten Kursblock schon
  gibt, sagt der Kalender, wann er beginnt, und bringt dich zu dieser Woche.

**Ein Termin.** Ein Klick auf einen Kurs öffnet diesen Termin: den Status, drei
Zahlen (wer kommt, Leader / Follower und freie Plätze) und daneben die
Teilnehmenden in zwei Spalten, _Leader_ und _Follower_, wobei alle, die einen
freien Platz übernehmen, bei ihrer Rolle stehen. Wer gesagt hat, dass er oder
sie nicht kann, steht getrennt unter **Kommen nicht**. Auf einem breiten
Bildschirm sind **Wöchentlichen Kurs bearbeiten** und **Freie Plätze sperren**
Knöpfe oben; auf kleineren Bildschirmen stehen sie unter **Mehr**, zusammen mit
dem Rest:

- **Wöchentlichen Kurs bearbeiten** (jede Woche, ab dem Datum, das du wählst).
- **Uhrzeit oder Raum ändern, nur an diesem Tag**: Die anderen Wochen bleiben,
  wie sie sind. Teilnehmende und Lehrkräfte sehen bei diesem Termin, was sich
  geändert hat und was üblich ist, und mit gesetztem Häkchen bekommen sie eine
  Nachricht mit dem alten und dem neuen Stand. Wenn der Raum zu dieser Zeit belegt
  ist, steht dort, von welchem Kurs. **Zurück zum Üblichen** macht es
  rückgängig. Wenn du später den wöchentlichen Kurs änderst, behält dieser
  Termin seine eigenen Angaben, außer der Kurs wechselt auf einen anderen
  Wochentag: Dann fällt der Termin weg, und die App fragt vorher nach.
- **Ändern, wer unterrichtet, nur an diesem Tag**: Setz das Häkchen bei den
  Lehrkräften dieses Termins oder gib den Namen von jemandem ohne Konto ein. Die
  Liste zeigt, wer zu dieser Zeit einen anderen Kurs unterrichtet und wer
  gemeldet hat, nicht zu können. Die Teilnehmenden sehen den neuen Namen. Wer
  übernimmt, sieht den Termin im eigenen Kalender, mit allen, die kommen, auch
  wenn dort sonst nur die eigenen Kurse stehen, und bekommt die Nachrichten
  dazu. Mit gesetztem Häkchen bekommen die betroffenen Lehrkräfte Bescheid.
  **Zurück zum Üblichen** macht es rückgängig. Wird diese Lehrkraft später
  deaktiviert, gehen ihre Termine an die üblichen Lehrkräfte zurück, die
  Bescheid bekommen. Hatte die übliche Lehrkraft gesagt, dass sie nicht kann,
  steht der Termin wieder unter **Braucht Aufmerksamkeit**.
- **Diesen Termin absagen** (zum Beispiel, wenn eine Lehrkraft krank ist) oder
  **Absage rückgängig machen**. Du kannst eine Notiz hinzufügen und das Häkchen
  bei **Teilnehmende und Lehrkräfte dieses Kurses informieren**
  gesetzt lassen. Dann bekommen die Angemeldeten (und wer einen freien Platz
  übernommen hatte) und die Lehrkräfte des Kurses mit Konto eine Nachricht mit
  der Notiz. Dasselbe gilt, wenn du die Absage rückgängig machst: Sie erfahren, dass
  der Termin doch stattfindet. Hatte jemand aus dem Kurs inzwischen einen Platz
  in einem anderen Kurs zur selben Zeit übernommen, wird dieser wieder frei, und
  die App sagt es dir. Ist der Termin schon vorbei, wird niemand informiert.
- **Freie Plätze sperren**, nur für diesen Termin.

**Wenn jemand fehlt.** Wenn bei einem Termin eines Paartanzkurses _Leader_ oder
_Follower_ fehlen, steht in ihrer Spalte, wie viele, mit **Jemanden
hinzufügen**. Zuerst kommen die Teilnehmenden mit passendem Level und passender
Rolle; du kannst auch die übrigen sehen, mit dem Grund, warum sie nicht in der
ersten Liste standen. Wer eine Pause macht oder zu dieser Zeit in einem anderen
Kurs ist, lässt sich nicht auswählen. Wen du hinzufügst, steht sofort auf der
Liste, nur für diesen Tag. Sprich also vorher mit der Person; mit gesetztem
Häkchen gibt ihr auch die App Bescheid. Das geht auch vor Ablauf der Abmeldefrist
und bei ausgeschalteten oder gesperrten freien Plätzen. Die Person ist mit **Von
der Schule hinzugefügt** gekennzeichnet, zählt als übernommener freier Platz,
und du (oder sie selbst) kannst den Platz wieder freigeben. Gibst du ihn vor
dem Termin frei, bekommt die Person Bescheid.

**Jemand kommt nur zu einem Termin.** Zum Beispiel, wenn jemand aus einer
anderen Stadt zu Besuch ist: Klick beim Termin auf **Gast hinzufügen** und gib
den Namen, bei Paartanz die Rolle und, wenn du magst, eine Notiz ein. Ein Konto
ist nicht nötig. Die Person erscheint mit dem Schild **Gast** und zählt nur an
diesem Tag mit, beim Verhältnis von _Leadern_ und _Followern_ und damit auch bei
den freien Plätzen. Bei der Zahl der Leute steht sie getrennt von deinen
Teilnehmenden: „11 von 12 kommen, dazu 1 zu Gast“. Im Wochenkalender ist das
eine Kartennadel mit **+1** neben der Zahl. Heißt jemand aus dem Kurs genauso,
fragt die App vor dem Hinzufügen, ob es jemand anderes ist. Der Termin darf über
das Limit des Kurses hinausgehen (die Kapazität des Raums oder die eigene Zahl
unter **Teilnehmende pro Kurs**): Die App sagt dir, um wie viele, hindert dich
aber nie daran. Du kannst Gäste auch nach dem Termin eintragen. Der Besuch steht
in der Statistik des Kurses, aber nicht in der Anwesenheit der Teilnehmenden.
**Entfernen** nimmt die Person von der Liste. Die App schreibt Gästen nicht:
Wenn du einen Termin absagst oder änderst, den wöchentlichen Kurs änderst oder
einen freien Tag hinzufügst, erinnert sie dich daran, wem du selbst Bescheid
sagen musst.

**Was ein Gast zahlt**, ist der Preis für einen einzelnen Termin aus den
**Preisen** des Kursblocks. Du kannst beim Hinzufügen einen anderen eingeben
oder später auf den Betrag neben dem Namen klicken; 0 heißt kostenlos. Hat der
Kurs keinen solchen Preis, musst du eingeben, was die Person zahlt. Lehrkräfte
sehen keine Preise und legen auch keine fest: Trägt eine von ihnen einen Gast
bei einem Kurs ohne Preis ein, siehst du **Kein Preis** neben dem Namen, und
auch **Statistik > Einnahmen** weist dich darauf hin. Die erwarteten Einnahmen
zählen, was Gäste zahlen, im Monat ihres Besuchs; für einen abgesagten Termin
zahlt niemand.

**Wenn eine Lehrkraft nicht unterrichten kann**, sagt sie es auf ihrer Seite des
Termins. Du bekommst Bescheid, und es erscheint unter **Braucht
Aufmerksamkeit** und auf der Seite des Termins, mit ihrer Notiz. Die
Teilnehmenden sehen es nicht. Mit **Wählen, wer unterrichtet** übernimmt jemand
anderes nur diesen Tag, und die Meldung gilt als geklärt. Du kannst den Termin
auch absagen oder es besprechen und auf **Als geklärt markieren** klicken.

## Teilnehmende

Klick auf **Neue Person** und gib Namen, E-Mail und, wenn du magst, Telefon und
Sprache ein. Mit **Einladung per E-Mail schicken, um ein Passwort festzulegen**
bekommt die Person einen Link, um ihr Passwort festzulegen (E-Mail muss unter
**Einstellungen** eingerichtet sein). Wenn die Einladung nicht ankommt, schick
sie von der Seite der Person aus noch einmal.

Die Liste zeigt 25 Personen pro Seite. Ihre Zahlen (Kurse, Abwesenheiten und die
Tanzstile, als farbige Kürzel mit ihren Anfangsbuchstaben; fahr mit der Maus
darüber, um Namen und Level zu sehen, etwa „Lindy Hop · Intermediate 2“) gelten
für einen Kursblock: den aktuellen oder den, den du oben wählst. Daneben
begrenzt **Alle Tanzstile** die Liste auf Personen in Kursen der Tanzstile, die
du ankreuzt. Die Tabs teilen die Liste auf: **Angemeldet**, **Ohne Kurse**,
**Nicht verlängert**, **Nicht eingeladen** (noch keine Einladung verschickt; der
Tab ist nur da, wenn es solche Personen gibt), **Einladung offen** und
**Inaktiv**. Um zu sehen, wer sich noch nicht für den nächsten Kursblock
angemeldet hat, wähle diesen Kursblock und öffne **Ohne Kurse**; **Nicht
verlängert** behält nur die, die bis zum Ende des vorigen Kursblocks getanzt
haben, und der Filter nach Tanzstilen richtet sich dann danach, was sie dort
gemacht haben (ihre Kürzel von damals sind blasser). Die Liste merkt sich deine
Auswahl, wenn du eine Person öffnest und zurückkommst; **Filter zurücksetzen**
beginnt von vorn.

Über der Liste stehen Aktionen für alle, die sie zeigt, oder nur für die, die du
ankreuzt (am Computer hat jede Zeile ein Kästchen; das in der Kopfzeile kreuzt
die ganze Seite an). **An Anmeldung erinnern** schreibt allen, die im Kursblock
der Liste keinen Kurs haben, wenn du magst mit einer Notiz von dir (ein
Frühbucherpreis, ein Datum für die Antwort), und bittet sie, der Schule zu
sagen, ob sie weitertanzen wollen. **Einladen** schickt die erste Einladung an
alle, die noch keine bekommen haben. **Einladung erneut senden** schickt sie
noch einmal an die, die noch kein Passwort festgelegt haben. **CSV exportieren**
lädt sie als Tabelle herunter, mit Kontaktdaten, Status, Tanzstilen und Levels
sowie den Zahlen.

Die Seite einer Person hat Tabs. **Daten** zeigt, was jetzt wichtig ist: oben
ihre **Level** auf einen Blick (eine Zeile pro Tanzstil und darin ihr Level als
Leader und als Follower, dieselben, die sie unter **Meine Level** sieht), ihre
Kurse im laufenden und im nächsten Kursblock, die Abwesenheiten dieses
Kursblocks und ihre Nachholtermine, und daneben Kontaktdaten, Einladung und
Pausen. **Statistik** zeigt für einen Kursblock oder für alle ihre Anwesenheit,
Abwesenheiten (rechtzeitig und zu spät), übernommene freie Plätze und verfügbare
Nachholtermine; ihre Anwesenheit Kurs für Kurs und Woche für Woche; die freien
Plätze, die sie übernommen hat; und wie viel von der Abwesenheitsgrenze der
Schule verbraucht ist („3 von 5“), falls du eine festgelegt hast. **Abzeichen**
zeigt, wenn die Erfolge eingeschaltet sind, ihre Abzeichen und ihre Serie.
**Verlauf** bewahrt auf, was vorbei ist: die Level, die jede ihrer Rollen
durchlaufen hat, und alle früheren Kursblöcke, der neueste zuerst, mit den
besuchten Kursen, den Abwesenheiten (eingeklappt) und einem Link zur Statistik
dieses Kursblocks.

Wenn jemand die Schule verlässt, klick auf der Seite der Person auf **Als
ausgetreten markieren**. Sie verlässt ab dem nächsten Termin alle ihre Kurse und
zählt damit nicht mehr in Listen, beim Ausgleich der Rollen oder in der
Statistik. Freie Plätze, die sie übernommen hatte, werden freigegeben, sie
verlässt die Wartelisten und kann sich weder einloggen noch angemeldet werden.
Ihr Verlauf bleibt erhalten. Wenn sie zurückkommt, klick auf **Reaktivieren**
und melde sie wieder in ihren Kursen an.

**Pausen** (auf der Seite der Person) sind für eine Verletzung oder eine lange
Reise: Gib den ersten Tag an, den letzten, wenn du ihn kennst, und einen Grund,
den nur die Verwaltung sieht. An diesen Tagen steht die Person nicht auf ihren
Kurslisten, ihr Platz wird für andere frei, und nichts zählt für oder gegen sie:
Sie bekommt keinen Nachholtermin, die Abwesenheitsgrenze, die Wochenserien und
die Abzeichen überspringen diese Tage, und sie kann sich für sie nicht abmelden
(in ihrem Kalender steht **Pause**). Hatte sie an diesen Tagen freie Plätze
übernommen, verliert sie sie und erfährt, welche. Du
kannst eine Pause jederzeit ändern oder löschen.

**Importieren** fügt viele Personen auf einmal aus einer als CSV gespeicherten
Tabelle hinzu (Excel und Google Sheets können das), mit Namen, E-Mail und, wenn
du magst, Telefon. Die App errät, welche Spalte was ist (du kannst es ändern),
zeigt, was sie hinzufügen wird, und überspringt Zeilen mit Fehlern oder mit
E-Mails, die es schon gibt. Danach kannst du allen Importierten die Einladungen
per E-Mail schicken.

## Anmeldungen

Wähle den Kursblock und öffne einen Kurs, um zu sehen, wer mit welcher Rolle
angemeldet ist. **Person hinzufügen** meldet jemanden an. Paartanzkurse mit
ungleich vielen _Leadern_ und _Followern_ sind markiert. Wenn ein Kurs ein Limit
hat (die Kapazität seines Raums oder seine eigene Zahl unter **Teilnehmende pro
Kurs** im Formular des Kursblocks), zeigt er seine belegten Plätze („8 von 40
Plätzen“) und kennzeichnet, wenn er voll ist. Du kannst immer mehr Personen
hinzufügen: Dann steht dort, wie viele es zu viel sind („42 Personen, 2 über dem
Limit von 40“).

**Wenn jemand nach einem Kurs fragt**, benutze **Platz in einem Kurs finden**
über der Liste: Wähle Level und Rolle der Person. Zuerst kommen die Kurse, in
denen diese Rolle fehlt, dann die mit Platz, dann die mit Platz, in denen jemand
ohne Partner:in bliebe, und zuletzt die vollen. Ein Kurs ohne Limit gilt nie als
voll. **Alle anzeigen** führt zurück zu den Wochentagen.

**Wenn der Kurs voll ist**, gibt es eine **Warteliste**. Jeder Kurs hat seine
eigene, unter seinen Teilnehmenden, und sie gehört zu keinem bestimmten Kursblock:
Wer wartet, steht dort, egal ob jemand in diesem Kursblock aufhört oder im nächsten
ein Platz frei ist.

In Paartanzkursen ist die Hälfte der Plätze für _Leader_ und die andere Hälfte
für _Follower_, ein Kurs kann also nur für eine Rolle voll sein. In einem Kurs
für 20 mit 10 Followern und 8 Leadern können sich Follower auf die Warteliste
setzen, während es für Leader noch Plätze gibt. Ist die Zahl ungerade, kann den
zusätzlichen Platz jede der beiden Rollen bekommen. Kurse ohne Rollen sind voll,
wenn sie ihr Limit erreichen.

- Die Teilnehmenden tragen sich unter **Meine Kurse** mit **Auf einen vollen Kurs
  warten** ein. **Auf die Warteliste setzen** macht das für sie, auch in einem Kurs
  mit freien Plätzen: zum Beispiel, wenn es schon einen Leader zu viel gibt.
- Wird ein Platz frei, steht das unter **Braucht Aufmerksamkeit** auf Heute, mit
  der Zahl der Wartenden, und führt dich zum Kurs. Niemand bekommt den Platz
  automatisch.
- Du entscheidest, wer ihn bekommt. Die Liste beginnt mit der Person, die zuerst
  da war, und zeigt bei allen die Rolle und den Tag, an dem sie dazukamen. **Platz
  geben** meldet die Person ab dem nächsten Termin des Kurses in dem Kursblock an,
  den du wählst, und nimmt sie von der Liste. Ist **Der Person Bescheid
  geben** angekreuzt, sagen wir ihr, dass sie einen Platz hat, und wann und wo der
  Kurs ist.
- Im nächsten Kursblock behalten alle ihren Platz, die bis zum Ende von diesem im
  Kurs sind, außer du hast sie unter **Blockwechsel** mit **Hört auf** markiert oder
  sie sind im neuen Kursblock nur in anderen Kursen. Die Liste sagt, wie viele der
  Plätze für sie freigehalten werden.
- Ein Platz für den nächsten Kursblock sagt nichts über die anderen Kurse der
  Person: Markiere unter **Blockwechsel**, ob sie weitermacht, wie bei allen anderen.
  Ersetzt der neue Kurs den bisherigen, wähle **Hört auf**: Der Platz bleibt.
- **Von der Liste nehmen** (das Kreuz) gibt niemandem Bescheid. Wer auf einem
  anderen Weg im Kurs angemeldet wird, verlässt die Liste ebenfalls.

Über den Kursen lässt **Nur mit Warteliste** die übrig, auf die jemand wartet.
Ein Kurs ohne Limit ist nie voll: Die Teilnehmenden können sich dort nicht auf
die Liste setzen, und nichts meldet, dass ein Platz frei ist.

Wenn du lieber selbst entscheidest, wer auf die Listen kommt, schalte
**Teilnehmende können sich auf Wartelisten setzen** unter **Einstellungen > Regeln
der Schule** aus. Dann fügst nur du Personen hinzu. Wer schon auf einer Liste steht,
bleibt dort und kann sie weiterhin verlassen.

Jede Anmeldung hat einen ersten und einen letzten Tag, normalerweise die des
Kursblocks. Wer mittendrin dazukommt, fängt an dem Tag an, an dem du die Person
hinzufügst (oder am nächsten Kurstag, wenn der heutige Termin schon begonnen
hat). Wen du entfernst, verlässt den Kurs ab dessen nächstem Termin; vergangene
Termine behalten ihre damalige Liste. Die Rolle mitten im Kursblock zu ändern,
funktioniert genauso. Klick auf den Kalenderknopf einer Anmeldung (**Zeitraum im
Kurs**), um die Tage von Hand zu ändern. Rolle, Tage und Zahlungsweise lassen
sich auch auf der Seite der Person ändern, bei jedem Kurs. Wenn du jemanden
anmeldest, ist die Rolle vorausgewählt, die die Person sonst tanzt; ist sie
nicht bekannt, wählst du sie.

**In einen anderen Kurs wechseln.** Um jemanden von einem Kurs in einen anderen
zu bringen, klick auf der Seite der Person bei diesem Kurs auf **In anderen Kurs
wechseln** (die zwei Pfeile) und wähle den neuen. Sie verlässt den einen und
kommt in den anderen, jeweils ab dem nächsten Termin, mit derselben
Zahlungsweise. Wenn sie auch in späteren Kursblöcken im alten Kurs ist, wechselt
sie dort ebenfalls, außer du nimmst das Häkchen weg. Die Person, mit der sie
tanzt, bleibt, wo sie war. Ist **Der Person Bescheid geben** angekreuzt,
bekommt sie eine Nachricht mit dem neuen Kurs, Tag, Uhrzeit, Raum und ihrem ersten
Termin.

Wenn der Kursblock mehrere Zahlungsweisen hat, steht in der Liste unter jedem
Namen die eigene (zum Beispiel **Pro Quartal**), und du kannst sie dort ändern.
Bei jeder Zahlungsweise steht, was dieser Kurs kostet. Wenn du von der Seite
einer Person aus anmeldest, wählst du sie unter **Zahlt**; wer aus der Kursliste
hinzugefügt wird, beginnt mit der Standard-Zahlungsweise des Kursblocks. Beim
Kopieren aus einem anderen Kursblock behalten alle ihre eigene, wenn der neue
Kursblock sie anbietet.

**Paare.** In Paartanzkursen kannst du zwei Personen zusammen anmelden oder zwei
verbinden, die schon da sind. Das gilt nur für einen Kurs: Dieselbe Person kann
in einem anderen Kurs mit jemand anderem tanzen oder allein kommen.

- Um beide auf einmal hinzuzufügen, klick unter dem Suchfeld auf **Mit
  Partner:in** und wähle die zweite Person. Auf der Seite einer Person macht
  **Partner:in (optional)** dasselbe.
- Um jemanden zu verbinden, der schon im Kurs ist, klick in der Zeile auf den
  Knopf mit den zwei Personen. Wenn die andere Person noch nicht im Kurs ist,
  wird sie ebenfalls angemeldet.
- Bei beiden steht **Mit** und der Name der anderen Person. Klick darauf oder
  auf den Knopf mit den zwei Personen, um die **Rollen zu tauschen** oder die
  beiden zu **trennen**; danach bleiben beide im Kurs.
- Zwei, die zusammen tanzen, können nicht beide Leader oder beide Follower sein.
  Wenn du bei einer Person die Rolle änderst, bietet dir die App an, die Rollen
  der beiden zu tauschen.
- Wenn du eine Person herausnimmst, setze das Häkchen, um auch die andere
  herauszunehmen. Sonst bleibt sie allein im Kurs und bekommt Bescheid.
- Änderungen zählen ab dem nächsten Termin des Kurses; schon vergangene Termine
  behalten ihre Paare. **Aus anderem Kursblock kopieren** behält ein Paar, wenn
  beide weitermachen.

Alle behalten ihre eigene Anmeldung: Tage, Zahlungsweise, Abwesenheiten und
Nachholtermine. Was ein Paar zahlt, steht bei den Paaren unter Schule.

**Partneranfragen.** Die Teilnehmenden können unter **Meine Kurse** selbst nach
einer Partnerin oder einem Partner fragen, mit der E-Mail der Person. Diese sagt
in der App ja oder nein, danach entscheidest du: Die Anfragen stehen auf
**Heute** unter **Braucht Aufmerksamkeit** und oben bei **Anmeldungen**.
**Bestätigen** verbindet die beiden und meldet an, wer noch nicht im Kurs ist,
und beide bekommen Bescheid; **Ablehnen** fragt vorher nach und teilt ihnen dann
mit, dass die Schule das Paar nicht bestätigt hat. Solange die andere Person
nicht geantwortet hat, heißt der Knopf **Ohne Antwort bestätigen** und fragt
vorher nach: Benutze ihn, wenn sie es dir persönlich gesagt hat. Wenn niemand
mit dieser E-Mail an der Schule ist, siehst nur du das; wer gefragt hat, bekommt
nur Bescheid, wenn du ablehnst. Solange du nicht bestätigt hast, kann die
Person, die ja gesagt hat, doch ablehnen, und wer gefragt hat, kann die Anfrage
zurückziehen: Die andere Person bekommt Bescheid, auch bei einem Nein. Wer den
Kurs verlässt, dessen Anfragen dort fallen weg. Endet der Kursblock vorher,
verfällt die Anfrage, und wer gefragt hat, sieht das auf der Startseite.

Wenn du die Paare lieber selbst verbindest, schalte **Teilnehmende können ihre
Partner:innen selbst wählen** unter **Einstellungen > Regeln der Schule** aus.
Dann kann niemand mehr anfragen, und du verbindest Paare wie oben beschrieben.
Schon verschickte Anfragen lassen sich weiterhin beantworten und bestätigen.

**Schwarzes Brett.** In ihrem Menü können die Teilnehmenden jemanden suchen, um
sich gemeinsam für einen Kurs anzumelden, oder Leute zum Üben außerhalb der
Kurse: eine Person, mehrere oder andere Paare, wenn sie schon zu zweit sind, im
Paartanz genauso wie in Stilen, die man allein tanzt. Eine Anzeige besteht nur
aus Optionen zum Auswählen (der Kurs, oder Tanzstil, Level, Tage, Tageszeiten und
wofür, zum Beispiel eine Choreografie erarbeiten). Niemand kann also Nachrichten
schreiben, und du musst nichts beaufsichtigen. Die anderen sehen einen Vornamen
und die Auswahl. Wenn jemand auf **Interessiert mich** drückt, erfährt die Person
mit der Anzeige den Namen und sagt Ja oder Nein, zu so vielen Leuten, wie sie
möchte. Bei einem Ja bekommt die interessierte Person ihre E-Mail-Adresse, und
die beiden besprechen alles Weitere unter sich; sonst bekommt niemand eine
Adresse. Das Schwarze Brett meldet niemanden an: Wenn sich zwei einig sind, sagen
sie dir Bescheid. Anzeigen für einen Kurs verschwinden mit dem Ende des
Kursblocks, Anzeigen zum Üben nach 60 Tagen. Wenn du das Schwarze Brett nicht
möchtest, schalte **Teilnehmende können das Schwarze Brett nutzen** unter
**Einstellungen > Regeln der Schule** aus.

**Blockwechsel.** Der Knopf mit diesem Namen, hier und unter **Schule >
Kursblöcke**, öffnet eine Schritt-für-Schritt-Hilfe vom endenden Kursblock zum
nächsten. **Braucht Aufmerksamkeit** auf Heute verweist darauf, ab vier Wochen
vor dem Ende (bei kürzeren Kursblöcken ab der Hälfte), bis der neue eine Woche
läuft und solange noch etwas zu tun ist. Sie hat vier Schritte; erledigte
klappen zu einer Zeile mit Häkchen zusammen, und du kannst jeden wieder öffnen:

1. **Der neue Kursblock.** Lege ihn hier an, wenn es ihn noch nicht gibt. Er
   beginnt mit den Preisen und den Teilnehmenden pro Kurs des vorigen.
2. **Wer macht weiter?** Markiere alle mit **Macht weiter** oder **Hört auf**,
   je nachdem, was sie dir sagen; ein zweiter Klick nimmt die Markierung zurück.
   Wer schon in einem Kurs des neuen Kursblocks ist, zählt als weitermachend,
   außer der Platz kam von einer Warteliste und es bleiben andere Kurse offen.
   Die Erinnerung geht an alle ohne Antwort, und bei jeder Person
   steht der Tag der letzten Erinnerung. Wer mit „Hört auf“ markiert ist,
   bekommt keine mehr. Die Teilnehmenden sehen davon nichts.
3. **Weitermachende anmelden.** Ein Klick meldet alle Markierten an, die noch
   nicht im neuen Kursblock sind: gleiche Kurse, Rolle, Partner:in und
   Zahlungsweise. Vorher steht dort, welche Kurse über ihr Limit kämen, und um
   wie viele. Wer in einem Kurs war, den es nicht mehr gibt, muss von Hand in
   einem anderen angemeldet werden. Wenn jemand nicht angemeldet werden konnte,
   zum Beispiel weil zwei der Kurse jetzt zur gleichen Zeit sind, steht das dort
   mit dem Grund.
4. **Kurse prüfen.** Die, in denen eine Rolle fehlt, die weniger als 4
   Teilnehmende haben oder mehr, als ihr Limit erlaubt, und die offenen
   Partneranfragen, jeweils mit einem Link dorthin. Außerdem, wer nach der
   Anmeldung für den neuen Kursblock noch in einen anderen Kurs kam: Dieser Kurs
   fehlt im neuen Kursblock, bis du die Person dort anmeldest.

Um die Anmeldungen eines Kursblocks ohne diese Markierungen zu kopieren, wähle
den neuen und benutze **Aus anderem Kursblock kopieren**. Du siehst die aktiven
Personen, die am Ende des vorigen Kursblocks noch in einem Kurs waren, mit ihren
Kursen und jeweils einem Häkchen, und nur die angekreuzten werden angemeldet.
Wenn der neue Kursblock leer ist, sind am Anfang alle angekreuzt. Wenn sich
schon Leute angemeldet haben, stehen die übrigen getrennt und ohne Häkchen da,
damit du niemanden anmeldest, der noch nicht zugesagt hat. In einem Kursblock,
der schon läuft, sind sie ab dem nächsten Termin jedes Kurses dabei. Wer nicht
angemeldet werden konnte, zum Beispiel weil zwei der Kurse jetzt zur gleichen
Zeit sind, steht mit dem Grund in einer Liste. Danach passt du an, wer dazukommt
und wer geht.

## Abwesenheiten und Nachholtermine

Die Teilnehmenden melden sich in ihrem Kalender mit **Ich kann nicht** ab. Wenn
sie das rechtzeitig tun, bekommen sie einen **Nachholtermin**. Die Frist legst
du unter **Einstellungen > Regeln der Schule** fest (**Abmeldefrist zum
Nachholen**, 2 bis 24 Stunden vor dem Termin).

- Eine rechtzeitige Abmeldung lässt sich bis zum Ablauf der Frist zurücknehmen.
  Ist ihr Nachholtermin schon als benutzt markiert, kannst nur du sie entfernen.
  Dasselbe gilt, wenn jemand einen Nachholtermin nutzt, bevor er verdient ist:
  Die nächste rechtzeitige Abmeldung gleicht ihn aus, und die App sagt es
  vorher.
- Eine zu späte Abmeldung wird eingetragen, gibt aber keinen Nachholtermin.
- Du kannst jederzeit in der Liste der Teilnehmenden eines Termins eine
  Abwesenheit eintragen oder entfernen, mit **Abwesenheit eintragen** und
  **Abwesenheit entfernen** (zum Beispiel, wenn jemand dich anruft). Die App
  fragt vorher, wenn die Person sich selbst abgemeldet hat, wenn der
  Nachholtermin daraus schon genutzt ist, wenn jemand ihren Platz übernommen hat
  oder wenn sie sich nicht genauso wieder eintragen ließe: Sie war rechtzeitig
  und würde jetzt als zu spät zählen, oder der Termin ist abgesagt.
- Vor einem Termin können Lehrkräfte die Abwesenheit einer Person eintragen, die
  es ihnen persönlich sagt. Das zählt, als hätte sich die Person in diesem
  Moment abgemeldet.
- Mit **Ich bin nicht da** wählt jemand zwei Daten und meldet sich auf einmal
  von allen Kursen dazwischen ab. Dabei steht, welche Abmeldungen rechtzeitig
  sind, und einzelne lassen sich abwählen. Es sind gewöhnliche Abmeldungen, die
  für die Höchstzahl pro Kursblock zählen. Bei einer Verletzung oder einer
  langen Reise passt eine Pause meist besser.

**Wenn jemand in diesem Kurs mit einer festen Person tanzt**, bekommt diese
Bescheid und sieht es in der App, und sie erfährt es auch, wenn die Abmeldung
zurückgenommen wird. Sie wird weiterhin erwartet und meldet sich selbst ab, wenn
sie lieber nicht kommen will. Bei einer Pause erfährt sie die Daten, aber nie
den Grund, und auch, wenn sich die Daten ändern oder die Pause gelöscht wird. Zu
markieren, wer nicht da war, benachrichtigt niemanden.

Die App zählt die erhaltenen und die benutzten Nachholtermine. Wenn jemand einen
Termin nachholt (zum Beispiel in einem anderen Kurs), markierst du den
Nachholtermin auf der Seite der Person als benutzt, mit Datum und Notiz. Das
lässt sich rückgängig machen. Die Teilnehmenden sehen ihre Nachholtermine,
können sie aber nicht markieren. Wie nachgeholt wird, entscheidet die Schule.

Sagt die Schule einen Termin ab, von Hand oder wegen freier Tage, verpasst ihn
niemand: Eine rechtzeitige Abmeldung dafür ist dann kein Nachholtermin mehr. Die
Liste der Nachholtermine erklärt das bis einen Monat danach, mit Kurs und Grund.

**Frist zum Nachholen** unter **Einstellungen > Regeln der Schule** legt fest,
wie lange ein Nachholtermin gilt, gerechnet ab dem verpassten Termin (1 bis 12
Wochen). Bis du etwas wählst, ist sie aus (**Keine Frist**). Ein Nachholtermin,
der in dieser Zeit nicht benutzt wird, verfällt. Die Teilnehmenden sehen die
Regel, den letzten Tag jedes Nachholtermins und, wenn weniger als zwei Tage
bleiben, einen Hinweis, mit der Schule zu sprechen.

**Höchstzahl an Abwesenheiten pro Kursblock** unter **Einstellungen > Regeln der
Schule** begrenzt, wie oft sich jemand in einem Kursblock abmelden kann, alle
Kurse zusammengerechnet. Bis du eine Zahl wählst, ist sie aus (**Keine
Grenze**). Wer sie erreicht, sieht, warum keine Abmeldung mehr möglich ist; du
kannst weiterhin selbst Abwesenheiten eintragen.

## Freie Plätze

Wenn in einem Paartanzkurs nach Ablauf der Abmeldefrist weniger _Leader_ als
_Follower_ sind (oder umgekehrt), entstehen **freie Plätze** für die fehlende
Rolle. Sehen können sie Teilnehmende desselben Tanzstils auf diesem oder einem
höheren Level, die diese Rolle in einem ihrer Kurse tanzen und keine Pause
machen. Wer zuerst kommt, bekommt den Platz und kann ihn zurückgeben, wenn etwas
dazwischenkommt.

- Für die ganze Schule schaltest du sie unter **Einstellungen > Regeln der Schule**
  ein oder aus.
- Dort wählst du auch, ab wie vielen Fehlenden sie angeboten werden: Bei **2
  Leader oder Follower** öffnet ein Termin, dem nur eine Person fehlt, keinen
  Platz, und niemand bekommt Bescheid. Du siehst aber weiterhin, wer fehlt, und
  kannst selbst jemanden hinzufügen. Ist der erste Platz vergeben, bleiben die
  übrigen offen.
- Für einen Kurs sperrst du sie im Formular des wöchentlichen Kurses, für einen
  einzelnen Termin im Menü **Mehr** des Termins.
- Auf der Seite des Termins ist hervorgehoben, wer einen Platz übernimmt, mit
  **Freier Platz** gekennzeichnet neben den anderen derselben Rolle, mit dem
  eigenen Level (und ob es über dem des Kurses liegt). Dort kannst du den Platz
  freigeben. **Heute** zeigt sie ebenfalls auf der Karte jedes Kurses.
- Wer einen freien Platz übernimmt, zählt zu denen, die kommen: Bei 12
  Angemeldeten, einer Absage und einem übernommenen Platz steht dort **12/12**
  und dass eine Person davon auf einem freien Platz kommt. Im Wochenkalender
  zeigt das ein Blitz neben der Zahl. Kommen durch freie Plätze mehr Leute, als
  angemeldet sind, siehst du nur, wie viele kommen.
- Die Teilnehmenden können sich für einzelne Kurse oder für alle auf einmal
  **Bescheid sagen lassen, wenn ein Platz frei wird**, den sie übernehmen könnten
  (unter **Freie Plätze**; am Anfang ausgeschaltet): mit einer Mitteilung auf dem
  Handy, per E-Mail oder beides. Das braucht die geplante Aufgabe aus der
  Installationsanleitung. Wer zu spät kommt, erfährt, dass der Platz weg ist.
- Die Beispielschule hat einen Kurs, der in ein paar Stunden beginnt, mit freien
  Plätzen und einem schon übernommenen, damit du siehst, wie es funktioniert.

## Heute

Das ist der erste Bildschirm nach dem Einloggen. Auf dem Handy hat er diese
Reihenfolge:

- **Braucht Aufmerksamkeit**: Kurse, deren Lehrkraft nicht kann, Kurse, in denen
  eine Rolle fehlt oder jemand keine hat, zu späte Abmeldungen, freie Plätze,
  die niemand übernommen hat, Kurse mit einem Platz, auf den jemand auf der
  Warteliste wartet, offene Einladungen und ob E-Mail noch nicht eingerichtet
  ist. Jeder Kurs braucht eine Zeile, die von heute zuerst, und **Alle
  anzeigen** zeigt die übrigen. Klick auf eine Zeile, um dich darum zu kümmern. Wenn nichts
  ansteht, steht das da.
- **Partneranfragen**, wenn es welche gibt: Bestätige sie oder lehne sie gleich
  dort ab. Siehe **Partneranfragen** unter Anmeldungen.
- **Heute**: eine Karte pro Kurs mit der Zahl derer, die kommen, dem Verhältnis
  von _Leadern_ und _Followern_, dem Status und wer freie Plätze übernimmt. Ist
  der Termin vorbei, sagt die Karte das und wie viele da waren.
- **Drohen abzuspringen**: Teilnehmende, die vielleicht bald aufhören, jeweils
  mit dem Grund: Sie haben ihre letzten 3 oder mehr Termine verpasst, sie waren
  in den letzten 4 Wochen bei viel weniger ihrer Termine als in den 4 davor, sie
  sind noch nicht im nächsten Kursblock, obwohl er in weniger als 14 Tagen
  beginnt (sobald ein Viertel aller darin ist), oder sie waren im letzten
  Kursblock und in diesem nicht. Schreib ihnen oder ruf sie von dort aus an;
  **Ich habe mich gemeldet** nimmt sie für einen Monat von der Liste, und
  **Rückgängig** in der Meldung danach setzt sie wieder darauf. Wer eine
  Pause macht, steht nicht darauf, und wer beim **Blockwechsel** schon eine
  Antwort hat, nicht wegen des nächsten Kursblocks.
- **Nächste Tage**: die folgenden sieben Tage, eine Zeile pro Kurs; freie Tage
  brauchen nur eine Zeile.

Klick auf einen Kurs, um seine Seite zu öffnen.

## Statistik

Die Statistik hat zwei Tabs: **Anwesenheit** und **Einnahmen**.

Wähle einen Kursblock, um Anwesenheit, Abwesenheiten (rechtzeitig und zu spät)
und übernommene freie Plätze zu sehen. Das Diagramm **Anwesenheit nach Woche**
zeigt, wie der Kursblock läuft, mit den übernommenen freien Plätzen jeder Woche
als Balken; fahr mit der Maus über einen Punkt, um die Zahlen zu sehen.

Darunter sind alle Listen dieselbe Art von Tabelle: Anwesenheit nach Kurs (die
niedrigste zuerst, mit Tag und Uhrzeit), **Anwesenheit der Teilnehmenden** (die
mit den meisten Abwesenheiten zuerst, mit den übernommenen freien Plätzen) und
**Angemeldete Personen nach Kursblock**, wo bei Paartanzkursen auch die Leader
und Follower dieses Kursblocks gezählt werden (und wer beides tanzt). In jeder
Tabelle gilt:

- Die Spalte **#** ist die Rangfolge. Wer dieselbe Zahl hat, teilt sich den
  Platz (1, 2, 2, 4).
- Klick auf eine Spaltenüberschrift, um danach zu sortieren; ein zweiter Klick
  kehrt die Reihenfolge um.
- Alle Kurse, Personen und Termine sind Links: Ein Kurs öffnet seine eigene
  Statistik, eine Person ihre und ein Datum diesen Termin.
- Die Liste der Teilnehmenden zeigt die ersten zehn; **Alle anzeigen** zeigt alle
  mit ihrer Anwesenheit.
- **CSV herunterladen** gibt dir die Daten für Excel oder ein ähnliches
  Programm.

Die Statistik eines Kurses zeigt den Kursblock Termin für Termin, alle
Angemeldeten mit ihrer eigenen Anwesenheit und wer aus anderen Kursen kam, um
freie Plätze zu übernehmen.

Sobald ein Termin begonnen hat, steht auf seiner Seite auch **So lief es**:
seine Anwesenheit neben dem Durchschnitt des Kurses im Kursblock und sein Rang
unter den Terminen des Kursblocks, rechtzeitige und zu späte Abmeldungen, die
Leader und Follower, die da waren, die freien Plätze, die angeboten, übernommen
wurden und leer blieben, und ein kleines Diagramm mit den Terminen des
Kursblocks, in dem dieser markiert ist: Klick auf einen anderen, um ihn zu
öffnen. **Vorheriger Termin** und **Nächster Termin** oben führen ebenfalls
durch den Kurs.

Der Tab **Statistik** einer Person hat dasselbe Wochendiagramm, mit den von ihr
übernommenen freien Plätzen als Balken.

**Einnahmen** zeigt, was die Teilnehmenden in einem Jahr zahlen sollten, nach
den Preisen jedes Kursblocks und den Anmeldungen. Die App nimmt keine Zahlungen
entgegen: Das ist eine Prognose zum Planen, keine Buchhaltung.

- Oben: die erwartete Jahressumme, der Monatsdurchschnitt und dieser Monat.
- **Einnahmen nach Monat**: Jeder Preis zählt in dem Monat, den er abdeckt. Ein
  Preis pro Kursblock oder Quartal wird auf dessen Tage verteilt und zählt daher
  in jedem seiner Monate; ein Preis pro Termin zählt im Monat des jeweiligen
  Termins, ohne die Termine, an denen die Person pausiert. Wer mittendrin dazukommt oder geht, zahlt den Teil der eigenen
  Anmeldung. Darüber zeigt eine Linie mit eigener Skala, wie viele in jedem Monat
  angemeldet sind, damit du siehst, ob die Einnahmen den Teilnehmenden oder den
  Preisen folgen. Jeder Balken ist nach Tanzstil geteilt, jeder mit einer Farbe;
  wenn du mit der Maus darüberfährst, siehst du den Betrag jedes Tanzstils.
- **Nach Tanzstil** ordnet die Tanzstile danach, was sie im Jahr einbringen,
  damit du siehst, welcher sich am meisten lohnt.
- In einem Kursblock, der noch nicht begonnen hat, stehen **Bestätigt** (wer schon
  angemeldet ist) und **Noch nicht bestätigt** immer getrennt. Noch nicht bestätigt
  sind alle aus dem vorigen Kursblock, die noch nicht verlängert haben, gerechnet,
  als würden sie ihren Kurs behalten: schraffiert oben auf den Balken, mit einer
  gestrichelten Linie über der der Teilnehmenden und mit eigener Spalte in den
  Tabellen. Wer verlängert, zählt dann als bestätigt; wen du beim **Blockwechsel**
  mit **Hört auf** markierst, zählt nicht. Sobald der Kursblock beginnt, zählt nur
  noch, wer angemeldet ist.
- Darunter: Einnahmen nach Kursblock und nach Kurs (der mit den höchsten
  zuerst). Bei jedem Kursblock stehen seine Preise, wie viele auf welche Weise
  zahlen, wie viele Paare es gibt, die Teilnehmenden und ihre Anmeldungen: Wer
  drei Kurse besucht, zählt als 1 Person mit 3 Anmeldungen. Solange nur eine
  Person eines Paares verlängert hat, zählen beide mit dem Preis zu zweit, bis du
  die andere als nicht dabei markierst. Ein Hinweis nennt Anmeldungen
  in Kursblöcken ohne Preis, die nicht mitgezählt werden.
- Alle zählen mit ihrer Zahlungsweise: Wer das Quartal auf einmal zahlt, zählt
  mit diesem Preis, verteilt auf die Monate des Quartals.
- **Gäste** zählen am Tag ihres Besuchs als bestätigte Einnahme. Bei jedem
  Kursblock steht, wie viele kamen und was sie einbringen, bei jedem Kurs, wie
  viele; zu seinen Teilnehmenden gehören sie nicht. Ein Hinweis nennt die ohne
  Preis.
- **Wer am meisten einbringt**: die zehn Personen, die im Jahr oder im gewählten
  Kursblock am meisten zahlen sollten (ein Kursblock zählt ganz, auch seine Tage
  in einem anderen Jahr), mit Anmeldungen und Anwesenheit. Bei Paaren zählt für
  jede Person die Hälfte. **Könnte aufhören** zeigt, wer gerade abzuspringen
  droht, und warum. Mit **Abzeichen vergeben** (dem Stern) gibst du ein Abzeichen der Schule;
  die Person sieht das Abzeichen und deine Notiz, nie diese Liste oder ihren
  Betrag. Das sieht nur die Verwaltung, nicht die Lehrkräfte.
- **CSV herunterladen** gibt dir die Monate und Kurse des Jahres.

## Fortschritt und Abzeichen

Alle Teilnehmenden haben eine Seite **Fortschritt**, ähnlich wie in einer
Fitness-App, mit zwei Teilen. Der dunkle Bereich oben gilt für den gewählten
Zeitraum (dieser Kursblock, dieses Jahr oder von Anfang an): wie viele Termine
sie getanzt haben, ihre Zeit auf der Tanzfläche, welche Tanzstile und Rollen sie
tanzen und bei einem Kursblock daneben der vorige. Darunter steht **Dein Weg**,
der sich nicht mit dem Zeitraum ändert: ein Kalender der letzten 12 Wochen und
die Termine pro Woche (jeder Tanzstil in seiner Farbe, mit dem Namen daneben),
**Meine Level** und die persönlichen Bestwerte. Es geht immer darum, was getanzt
wurde, nie darum, was verpasst wurde. Diese Seite ist immer da, auch wenn die
Erfolge ausgeschaltet sind.

**Meine Level** zeigt allen, wo sie in jedem Tanzstil stehen, und beim Paartanz
in jeder Rolle für sich: Jemand kann als Leader fortgeschritten sein und als
Follower gerade anfangen. Jede Rolle zeigt die Level des Tanzstils als Treppe,
gefüllt bis zum eigenen, seit wann die Person darauf ist und welche Level sie
vorher durchlaufen hat. Das Level kommt aus den Kursen, in denen du sie
angemeldet hast: Für jede Rolle ist es das höchste ihrer heutigen Kurse, und wer
in einem Kurs **beide Rollen** tanzt, zählt in beiden. Ein Tanzstil, den jemand
nicht mehr tanzt, bleibt stehen, mit dem höchsten erreichten Level und dem
Hinweis **Tanzt du gerade nicht**. Freie Plätze auf einem anderen Level zählen
nicht. In Kurzform steht das auch unter **Mein Profil**.

**Erfolge** bringen Abzeichen, die sich die Teilnehmenden selbst verdienen. Es
gibt keine Punkte und keine Ranglisten: Niemand wird mit jemandem verglichen,
und nur die Person selbst und die Schule sehen die Abzeichen. Es gibt sechs
Gruppen:

- **Dabei sein**: getanzte Termine (1, 10, 25, 50, 100, 250 und 500) und starke
  Kursblöcke (9 von 10 Terminen eines Kursblocks mit mindestens 8 getanzt).
- **Beständigkeit**: Wochen in Folge getanzt (4, 8, 12, 26 und 52) und volle
  Monate.
- **Teamgeist**: freie Plätze übernehmen, sich einen Kursblock lang immer
  rechtzeitig abmelden und Termine nachholen.
- **Entdecken**: ein zweiter und ein dritter Tanzstil, als Leader und als
  Follower tanzen, und ein paar Überraschungen, die nicht angekündigt werden.
- **Wachsen**: in einem Tanzstil auf einem höheren Level anfangen.
- **Treue**: Kursblöcke und Jahre an der Schule.

**Sich rechtzeitig abzumelden, kostet nie etwas.** Eine Woche ohne Kurs (freie
Tage, zwischen zwei Kursblöcken) zählt nicht. Eine verpasste Woche mit
rechtzeitiger Abmeldung **pausiert** die Serie: Sie wächst nicht und endet
nicht, bis zu drei solche Wochen hintereinander. Nur wer ohne Abmeldung fehlt
oder sich zu spät abmeldet, beendet sie. In dieser Woche einen freien Platz zu
übernehmen oder einen Termin nachzuholen, rettet sie, und ein rechtzeitig
abgemeldeter Termin, der im selben Monat oder Kursblock nachgeholt wird, zählt
für den vollen Monat und den starken Kursblock als getanzt.

Abzeichen werden nie weggenommen, auch wenn eine Abwesenheit später korrigiert
wird. Beim ersten Besuch bekommen alle auf einmal die Abzeichen, die sie sich
schon verdient hatten, mit dem richtigen Datum. Es werden keine E-Mails oder
Erinnerungen verschickt: Gefeiert wird in der App, einmal.

Was du entscheidest:

- **Einstellungen > Regeln der Schule > Erfolge und Abzeichen**: ein Schalter
  für alles und einer pro Gruppe. Beim Ausschalten verschwindet für die
  Teilnehmenden alles zu den Erfolgen; was sie verdient haben, bleibt
  gespeichert und kommt zurück, wenn du sie wieder einschaltest.
- **Schule > Abzeichen**: die eigenen Abzeichen der Schule, die du vergibst
  (Person des Monats, Festival-Team…). Wähle Name, Beschreibung, Bild und Farbe
  und gib es einer Person oder einem ganzen Kurs, wenn du magst mit ein paar
  Worten. **Zurücknehmen** nimmt es jemandem wieder weg; wenn du das Abzeichen
  löschst, verlieren es alle. Oben siehst du, wie viele in 30 Tagen ein
  Abzeichen verdient haben und wie viele seit mindestens 4 Wochen in Folge
  tanzen.
- **Seite einer Person > Abzeichen**: ihre Abzeichen und ihre Serie und
  **Abzeichen vergeben**.

Alle können **Erfolge anzeigen** unter **Mein Profil** ausschalten, wenn sie das
lieber nicht möchten; du siehst ihre Abzeichen weiterhin.

## Challenges und Ziele

**Challenges** (unter **Schule > Challenges**) sind Ziele, die die ganze Schule
oder ein Kurs gemeinsam erreicht, etwa „1.000 Termine zusammen im Januar“. Wähle
einen Namen, wie viele Termine ihr zusammen tanzen wollt, die Daten und wer
mitmacht. Es zählen getanzte Termine, übernommene freie Plätze und, bei der
ganzen Schule, nachgeholte Termine. Die Teilnehmenden sehen die Gesamtzahl und
ihren eigenen Anteil auf der Startseite und unter Fortschritt, von einer Woche
vor dem Beginn bis zwei Wochen nach dem Ende. Eine Rangliste gibt es nicht.

Auf der Seite **Fortschritt** können sich alle ein **Ziel** für den Kursblock
setzen (wie viele Termine sie tanzen wollen); der Ring füllt sich dann darauf
zu. Nur sie selbst sehen es.

Gegen Ende jedes Kursblocks (von zwei Wochen davor bis einen Monat danach)
bietet die Startseite **den Kursblock als Bild** an: ein Bild in den Farben der
Schule mit den getanzten Terminen, der Zeit auf der Tanzfläche, dem
Lieblingsstil, der längsten Serie und den Abzeichen, zum Teilen oder Behalten.
Es entsteht auf dem Handy der Person: Es wird nichts irgendwohin geschickt.

## Events

**Events** ist für alles, was über die wöchentlichen Kurse hinausgeht:
Tanzabende, Partys, Übungsabende, Workshops, Festivals, offene Kurse, Vorträge
und Shows. Teilnehmende und Lehrkräfte sehen sie in ihrem eigenen Bereich
**Events** und die nächsten auf ihrer Startseite.

**Event hinzufügen** öffnet eine Seite mit dem Formular links und rechts der
Karte, die die Teilnehmenden sehen werden. Ein Event hat:

- einen **Namen**, eine **Art** (sie bestimmt Icon und Farbe), einen **kurzen
  Satz** und eine **Beschreibung** (Webadressen darin werden zu Links);
- ein **Plakat**: irgendein PNG-, JPEG- oder WebP-Bild, auch ein Handyfoto; es
  wird vor dem Senden auf deinem Computer verkleinert. Ohne Plakat zeigt die
  Karte Farbe und Icon der Art;
- seine **Termine**: ein Tag, mehrere Tage oder mehrere Tage am Stück, etwa ein
  Festivalwochenende (**Letzter Tag**), jeweils mit optionalen Uhrzeiten (das
  Ende kann nach Mitternacht liegen, bis zu 12 Stunden später; dauert es länger,
  gib den letzten Tag an), einer Notiz wie „Mit Gast-DJ“ und **Dieser Termin ist
  abgesagt**. Ohne Termine sehen die Teilnehmenden **Termine folgen**.
  **Wiederholen…** fügt Termine hinzu, jede Woche, alle zwei Wochen oder jeden
  Monat am selben Wochentag (der zweite Freitag, der letzte Sonntag…), bis zu
  einem Tag, den du wählst; es sind gewöhnliche Termine, die du danach einzeln
  verschieben oder entfernen kannst;
- den **Ort**: einer der Räume der Schule oder woanders, mit Name, Adresse und
  Link zur Karte (ohne Link bekommen die Teilnehmenden eine Kartensuche nach der
  Adresse);
- den **Preis**, so wie er dastehen soll („5 € im Vorverkauf, 8 € an der
  Abendkasse“), **für wen** es ist und **mit** wem (DJ, Band, Lehrkräfte);
- den **Link zur Anmeldung oder zu Tickets**: dein eigenes Formular oder deine
  Ticketseite. Dort melden sich die Teilnehmenden an; auf dem Knopf steht
  **Anmelden**, **Tickets** oder **Mehr Infos**. Ein weiterer Link mit eigenem
  Namen (ein Programm als PDF, eine Playlist) ist optional.

Ein neues Event ist ein **Entwurf**, den nur die Verwaltung sieht.
**Veröffentlichen** zeigt es Teilnehmenden und Lehrkräften; **Event absagen**
lässt es als abgesagt in ihrer Liste; **Erneut veröffentlichen** holt es zurück.
**Duplizieren** kopiert ein Event (ohne seine Termine) als neuen Entwurf, und
**Löschen** entfernt es für alle.

Während du die Termine einträgst, warnt die Seite (ohne dich aufzuhalten), wenn
ein Termin auf einen freien Tag der Schule fällt oder im Raum zu dieser Zeit ein
Kurs oder ein anderes Event ist.

Die Teilnehmenden bekommen nur dann Bescheid, wenn du vor dem
Veröffentlichen, Absagen oder Ändern der Termine **Teilnehmende
informieren** ankreuzt. Alle können diese Nachrichten unter **Mein Profil**
ausschalten.

Events erscheinen auch im **Kalender** (im Raum, den du gerade ansiehst; die an
anderen Orten unter **Alle Räume**), auf **Heute** und im **Kalenderlink** der
Teilnehmenden und Lehrkräfte (alle können sie unter **Mein Profil** weglassen).
Das Veröffentlichen, Absagen und Löschen von Events steht unter **Aktivität**.
Die Teilnehmenden sehen vergangene Events noch 30 Tage nach ihrem letzten
Termin.

## Notizen zum Termin

Lehrkräfte und Verwaltung können zu jedem Termin aufschreiben, was dran war: die
Schritte, die Musik, was geübt werden soll. Öffne den Termin (über **Kalender**
oder **Heute**), sobald er begonnen hat, und klick auf **Notizen schreiben**.
Mit **Notizen bearbeiten** änderst du sie, und im selben Fenster löschst du sie.
Notizen dürfen bis zu 2.000 Zeichen lang sein; sind deine länger, sagt das
Formular, um wie viele, und behält deinen Text, bis du ihn kürzt. Wenn zwei
Personen gleichzeitig schreiben, sagt die App der zweiten Bescheid, statt den
Text der ersten zu verlieren.

Alle, die bei diesem Termin auf der Kursliste stehen, lesen sie in ihrem Bereich
**Recaps**, auch wer nicht da war, und ebenso, wer einen freien Platz übernommen
hatte. Du musst nichts einschalten, es wird keine E-Mail verschickt, und Notizen
haben kein Ablaufdatum.

## Recap-Videos

Lehrkräfte und Verwaltung können nach dem Ende eines Termins ein kurzes Video
hinzufügen, mit dem, was dran war. Die Teilnehmenden dieses Kurses sehen es in
ihrem Bereich **Recaps**, um es zu wiederholen oder aufzuholen, was sie verpasst
haben. Das ist optional: Schalte es unter **Einstellungen > Recaps** ein; ein
Termin ohne Video sieht aus wie immer.

Um eines hinzuzufügen, öffne den Termin (über **Kalender** oder **Heute**) und
klick auf **Video hinzufügen**. Wähle ein Video vom Handy oder Computer, schreib
Notizen dazu, wenn sie helfen („Swingout aus der geschlossenen Haltung, dann
die neue Drehung“), und klick auf **Veröffentlichen**. Die App verkleinert das
Video auf demselben Handy oder Computer und schickt es dann ab: Lass die Seite
offen, bis sie fertig ist. Wenn die Verbindung abbricht, geht es dort weiter, wo
es aufgehört hat. Ein Video darf bis zu 5 Minuten lang sein. An derselben Stelle
siehst du danach das Video, mit **Video ersetzen** und **Video löschen**. Wenn der
Termin Notizen hat, bleiben sie, auch wenn das Video weg ist.

- **Wer es sieht**: alle, die bei diesem Termin auf der Kursliste stehen, auch
  wer sich abgemeldet hatte oder eine Pause machte, und wer einen freien Platz
  übernommen hatte. Lehrkräfte sehen die Videos der Kurse, die sie sehen, und
  die Verwaltung sieht alle.
- **Wie lange es bleibt**: 60 Tage nach dem Termin, oder 30, 90 oder 180, wenn
  du das wählst. Danach wird es gelöscht. Mit **Kein Ablaufdatum** bleiben die
  Videos, bis jemand sie löscht. Eine Änderung gilt auch für die schon
  vorhandenen Videos: Wenn du wieder eine Zahl von Tagen wählst, werden die
  älteren gelöscht.
- **Speicherplatz**: Ein Video von 3 Minuten braucht etwa 60 MB auf deinem
  Hosting. Du legst fest, wie viel alle zusammen belegen dürfen; wenn das voll
  ist, können keine weiteren hinzugefügt werden, und nichts wird vorzeitig
  gelöscht.
- **Kopien**: Die Kopien der Datenbank enthalten die Videos nicht. Wenn du eine
  Kopie zurückspielst und ein Video nicht mehr da ist, sehen die Teilnehmenden
  es nicht; du siehst es markiert und kannst es ersetzen oder löschen. Videos,
  die seit dieser Kopie dazugekommen sind, bleiben 30 Tage gespeichert: Spielst
  du die neuere Kopie zurück, sind sie wieder da.

**Personen vor der Kamera.** Die Schule ist dafür verantwortlich, dass alle in
einem Video einverstanden sind. Am sichersten ist es, nur die Lehrkräfte zu
filmen. Legt die Regeln mit den Lehrkräften fest, bevor du das einschaltest, hol
die Einwilligung schriftlich ein und sei bei Minderjährigen besonders
vorsichtig, deren Eltern oder Erziehungsberechtigte zustimmen müssen. Es gibt
keinen Knopf zum Herunterladen, aber niemand kann verhindern, dass jemand den
eigenen Bildschirm aufnimmt.

## Einstellungen

Die Einstellungen haben sechs Bereiche:

- **Regeln der Schule**: Name, Telefon und E-Mail für Fragen (nur eingeloggte
  Teilnehmende und Lehrkräfte sehen sie, sonst niemand), Zeitzone,
  Standardsprache, Währung, Abmeldefrist, Höchstzahl an Abwesenheiten pro
  Kursblock, Frist zum Nachholen, freie Plätze, ob die Teilnehmenden ihre
  Partner:innen selbst wählen, sich auf Wartelisten setzen und das Schwarze Brett nutzen können, Mitteilungen auf dem Handy, wer den Zwei-Schritt-Login nutzen darf oder
  muss, nach wie langer Zeit die Daten ausgetretener Teilnehmender gelöscht
  werden (siehe **Persönliche Daten**), und Erfolge (siehe **Fortschritt und
  Abzeichen**). Wenn du die Zeitzone änderst, behalten kommende Termine ihre
  Uhrzeit, und vergangene erscheinen zu einer anderen: Die App sagt es dir vorher.
- **Recaps**: der Schalter für Recap-Videos, wie lange sie bleiben, wie viel
  Speicherplatz sie belegen dürfen und gerade belegen, und die Liste der Videos
  vom größten zum kleinsten, um welche zu löschen (siehe **Recap-Videos**). Beim
  Ausschalten werden sie ausgeblendet, nicht gelöscht, und die Notizen zu den
  Terminen bleiben, wie sie sind.
- **Darstellung**: das Design der Schule (das ganze Aussehen: Schriften, Farben
  und Ecken; sonst ändert es nichts), das Logo der Schule (PNG, JPEG oder WebP;
  es wird automatisch verkleinert) und die Akzentfarbe von Knöpfen und Links,
  oder die eigenen Farben des Designs. Alle sehen das auf der Login-Seite und im
  Menü. Was du wählst, wird auf deinem Bildschirm ausprobiert, und eine Leiste
  unten erinnert dich daran, dass es eine **Vorschau, nicht gespeichert** ist:
  Klick auf **Speichern**, um es zu übernehmen, oder auf **Abbrechen**, um alles
  zu lassen, wie es war. **Design hinzufügen (ZIP)** installiert weitere
  Designs, so viele du willst, und der Papierkorb auf einer Karte entfernt
  eines, das du hinzugefügt hast. Die Anleitung
  [Ein Design erstellen](skins.md) erklärt, wie du dein eigenes machst.
  Schalte **Alle wählen selbst zwischen hell und dunkel** aus, um einen Modus
  für die ganze Schule festzulegen, auch für die Verwaltung: hell, dunkel oder
  wie auf dem Gerät. Wenn du es wieder einschaltest, bekommen alle den Modus
  zurück, den sie gewählt hatten.
- **E-Mail**: das E-Mail-Konto, mit einem Knopf für eine Test-E-Mail, die
  Höchstzahl an E-Mails pro Stunde und pro Tag und der **Postausgang**. E-Mails
  an viele Leute (abgesagter Termin, freie Plätze, Einladungen an viele) gehen
  nach und nach raus, nie über diesen Grenzen, die E-Mail-Anbieter meist
  vorgeben (die Installationsanleitung hat eine Tabelle). Meldet der Anbieter
  trotzdem, dass seine Grenze erreicht ist, macht der Postausgang Pause und
  versucht es jede Stunde wieder; bis dahin geht nichts verloren, außer
  Nachrichten, die niemandem mehr nützen. **Jetzt versuchen** beendet die Pause. Der
  Postausgang zeigt die wartenden, die gesendeten und die fehlgeschlagenen mit
  der Antwort des Servers; **Fehlgeschlagene erneut versuchen** stellt sie
  wieder in die Warteschlange. Nachrichten, die erst nach Beginn des Termins
  ankämen, werden nicht verschickt (**Zu spät**).
- **Verwaltung**: die Leute, die die Schule verwalten. Füge jemanden mit Namen,
  E-Mail und deinem eigenen Passwort hinzu, dann bekommt die Person eine
  Einladung; deaktiviere, wer geht. **Persönliche Daten löschen** entfernt
  danach, was die Schule über die Person aufbewahrt (siehe **Persönliche
  Daten**).
- **System**: der **Zustand der Installation** (die App prüft ihre eigene
  Installation: HTTPS, private Dateien, geplante Aufgabe, E-Mail, SPF und DKIM deiner Domain, Ordner,
  geheime Dateien, Kopien der Datenbank, Speicherplatz, PHP-Version und ihre Erweiterung zip, ob dein Hosting Mitteilungen hinauslässt, und den Zwei-Schritt-Login der Verwaltung, grün,
  wenn alles stimmt; **Diagnosedaten kopieren** kopiert Versionen und die
  letzten Fehler, ohne Daten der Teilnehmenden, zum Einfügen in eine E-Mail an
  die Person, die dir hilft), die installierte Version, die Anleitungen, der
  Link **Quellcode** (siehe unten), **HTTPS erzwingen**, die **Kopien der
  Datenbank** (jeden Tag und vor jedem Update wird eine gespeichert; du kannst
  eine weitere erstellen, sie herunterladen oder zurückspielen, jedes Mal mit
  deinem Passwort; siehe unten), die **Aktivität** (Logins,
  falsche Passwörter und Änderungen an Kopien, E-Mail, HTTPS, Passwörtern und
  Verwaltung, mit der Adresse, von der sie kamen, ein Jahr lang aufbewahrt;
  außerdem bekommt die ganze Verwaltung eine E-Mail, wenn eine Kopie
  heruntergeladen wird, sich das E-Mail-Konto ändert oder jemand zur Verwaltung
  hinzugefügt oder reaktiviert wird) und, falls du sie
  geladen hast, die Beispielschule.
  Ein Konto, das in einer Minute mehr als 600 Dinge von der App abruft, muss
  bis zur nächsten warten, und die Aktivität zeigt es in Rot: Vielleicht kopiert
  jemand die Daten der Schule mit einem Programm. Wer die App normal benutzt,
  kommt nie in die Nähe dieser Zahl.

**Kopien der Datenbank.** Die App speichert jeden Tag und vor jedem Update eine.
Sie behält die täglichen Kopien einer Woche, die letzten fünf der übrigen und die
von vor dem letzten Update. Sie liegen auf demselben Hosting wie die App: Klick
deshalb etwa einmal im Monat bei der neuesten auf **Herunterladen** und bewahre
die Datei an einem privaten Ort auf, denn sie enthält die Daten aller
Teilnehmenden. Der **Zustand der Installation** wird gelb, wenn 30 Tage lang keine
heruntergeladen wurde, und rot, wenn die tägliche Kopie ausbleibt. Eine Kopie
herunterzuladen, zurückzuspielen oder zu löschen fragt nach deinem Passwort: Ein
nicht gesperrter Computer reicht also nicht. Die Installationsanleitung erklärt,
wie du die Schule mit einer Kopie bei einem anderen Hosting wieder aufbaust.

**Neue Versionen.** Die App installiert nie von selbst eine neue Version. Einmal
am Tag prüft sie, ob es eine gibt, und **Einstellungen > System** sagt der
Verwaltung Bescheid. Wenn deine Schule das nicht möchte, schalte dort **Einmal
am Tag prüfen, ob es eine neue Version gibt** aus: Die App prüft dann nicht mehr
und meldet nichts mehr. Besser bleibt es eingeschaltet, denn neue Versionen
schließen auch Sicherheitslücken. Wie du eine installierst, steht unter **Auf
eine neue Version aktualisieren** in der Installationsanleitung.

**Quellcode.** Twist and Click ist Open Source unter der MIT-Lizenz: Deine
Schule kann die App benutzen, ändern und weitergeben und muss ihre Änderungen
nicht veröffentlichen. Die Login-Seite und **Einstellungen > System** verlinken
auf den Code; ohne Adresse erscheint der Link nicht. Wenn du oder jemand, der
dir hilft, den Code ändert und du deine Version teilen möchtest, veröffentliche
sie (zum Beispiel auf GitHub) und trage ihre Adresse unter **Einstellungen >
System > Quellcode** ein. Wer eine Kopie des Codes bekommt, muss auch die Lizenz
bekommen, die Datei `LICENSE`.

Alle können unter **Mein Profil** Namen, Sprache, Passwort und Modus (hell,
dunkel oder wie auf dem Gerät) ändern: am Computer im Menü unter ihrem Namen
unten links; auf dem Handy im Menü oben rechts (Teilnehmende und Verwaltung
haben es auch unter **Mehr**). Der Modus fehlt dort, wenn die Schule einen für
alle festlegt.

Die App, ihre E-Mails und diese Anleitungen gibt es auf Spanisch, Englisch,
Französisch und Deutsch. Alle benutzen die Sprache, die sie wählen, und die
Standardsprache ist für die, die keine gewählt haben.

Der **Zwei-Schritt-Login** (unter **Mein Profil**) fragt nach dem Passwort nach
einem 6-stelligen Code aus einer Authenticator-App auf dem Handy (Google
Authenticator, Microsoft Authenticator, 1Password…), sodass ein gestohlenes
Passwort allein nicht reicht. Er ist für die ganze Verwaltung zu empfehlen, und
der **Zustand der Installation** warnt, solange ihn dort jemand nicht
eingeschaltet hat. Um ihn zur Regel zu machen, schalte ihn selbst ein und dann
**Für die Verwaltung vorschreiben** unter **Einstellungen > Regeln der Schule**:
Wer ihn in der Verwaltung noch nicht eingeschaltet hat, erreicht bis dahin nur
**Mein Profil**, und niemand dort kann ihn wieder ausschalten. Speichere beim Einschalten die angezeigten
Wiederherstellungscodes: Jeder funktioniert einmal anstelle des Codes aus der
App, wenn das Handy verloren geht. Wenn beides weg ist, sieh unter **Ich habe
mein Handy verloren** in der Installationsanleitung nach. Nach fünf falschen
Codes nimmt die App eine Viertelstunde lang keine mehr an und schreibt der Person
eine E-Mail: Wenn sie es nicht war, soll sie ihr Passwort ändern, was auch die
Sperre aufhebt.

Teilnehmende und Lehrkräfte haben ihn am Anfang nicht. Damit sie ihn benutzen
können, schalte **Für Teilnehmende erlauben** oder **Für Lehrkräfte erlauben**
unter **Einstellungen > Regeln der Schule** ein; wer möchte, schaltet ihn dann
unter **Mein Profil** ein, und niemand muss. Er ist etwas umständlich: Alle
brauchen zum Einloggen eine App zur Hand, und wer das Handy wechselt und keine
Wiederherstellungscodes mehr hat, bleibt draußen, bis du ihn für die Person
ausschaltest. Klick dafür auf der Seite der Person oder neben der Lehrkraft
unter **Schule > Lehrkräfte** auf **Zwei-Schritt-Login ausschalten**;
vergewissere dich vorher, dass wirklich diese Person darum bittet. Wenn du ihn
nicht mehr erlaubst, behält ihn, wer ihn eingeschaltet hat, bis die Person
selbst oder du ihn ausschaltet.

## Persönliche Daten

Die Schule entscheidet, was sie über Menschen aufbewahrt und wie lange; die App
gibt ihr die Mittel dazu. Zu jeder Person speichert sie Name, E-Mail-Adresse und
Telefonnummer, die Tanzrolle, Kurse, Anwesenheit, Abwesenheiten, Pausen,
Nachholtermine und Abzeichen sowie die Partneranfragen, die sie gestellt hat,
die Wartelisten, auf denen sie steht, ihre Anzeigen am Schwarzen Brett und die,
für die sie sich interessiert hat.
Alles liegt in der eigenen Datenbank der Schule, auf ihrem Hosting: Nichts geht
an die Macher der App. Nur Mitteilungen laufen, wenn jemand sie einschaltet, über
eine andere Firma (siehe unten).

- **Keine medizinischen Details.** Der Grund einer Pause ist für die Schule
  selbst: Ein oder zwei Wörter wie „Verletzung“ oder „Reise“ reichen.
- **Jemand fragt, was die Schule über ihn oder sie aufbewahrt.** Die Seite der
  Person zeigt es: Daten, Kurse, Statistiken und Verlauf.
- **Jemand bittet darum, die eigenen Daten zu löschen.** Deaktiviere die Person
  (**Als ausgetreten markieren** auf der Seite einer teilnehmenden Person,
  **Deaktivieren** neben einer Lehrkraft oder einem Verwaltungskonto), klick auf
  **Persönliche Daten löschen** und gib dein Passwort ein. Name, E-Mail-Adresse,
  Telefonnummer, Notizen und Anfragen werden endgültig gelöscht, und das Konto
  kann nie wieder benutzt werden. Besuchte Kurse und Anwesenheit bleiben als
  „Gelöschte Person“ in den Statistiken, in der Sprache der Person, die sie
  liest. Das lässt sich nicht rückgängig machen.
- **Teilnehmende, die schon lange weg sind.** Wähle unter **Einstellungen >
  Regeln der Schule > Persönliche Daten**, nach wie vielen Jahren die App sie von
  selbst löscht. Am Anfang ist das ausgeschaltet. Gezählt wird ab ihrem letzten
  Kursblock und ab dem Tag, an dem sie als ausgetreten markiert wurden; Lehrkräfte
  und Verwaltung betrifft es nie.
- **Gäste eines einzelnen Termins.** Gespeichert werden nur Name, Rolle, Notiz
  und was sie zahlen, bei diesem Termin. Name und Notiz werden nach derselben
  Regel gelöscht wie die Daten von Teilnehmenden, die schon lange weg sind,
  gezählt ab dem Tag des Besuchs; der Besuch zählt weiter, ohne Namen.
  **Entfernen** beim Termin löscht alles sofort.
- **Mitteilungen auf dem Handy.** Sie sind aus, bis eine Person sie in ihrem Browser
  einschaltet. Der Browser gibt der Schule dann eine Adresse beim Dienst seines
  Herstellers (Google, Apple, Mozilla oder Microsoft), und die Schule speichert sie
  mit dem Namen des Browsers („Chrome · Android“). Jede Mitteilung kommt über
  diesen Dienst aufs Handy, verschlüsselt: Er kann sie nicht lesen, sieht aber, dass
  deine Schule etwas an dieses Handy geschickt hat, und wann. Die Liste unter
  **Nachrichten** wird nach 30 Tagen gelöscht. Wenn du eine
  Datenschutzerklärung hast, erwähne es dort. **Einstellungen > Regeln der Schule**
  schaltet sie für die ganze Schule aus.
- **Kopien.** Eine früher erstellte Kopie der Datenbank enthält das Gelöschte
  noch, bis neuere sie ersetzen (bei den täglichen eine Woche). Lösche die
  älteren Kopien unter **Einstellungen > System** und die heruntergeladenen,
  wenn es sofort verschwinden muss. Eine ältere Kopie zurückzuspielen bringt eine
  gelöschte Person nicht zurück.
- Die **Aktivität** hält fest, dass jemandes Daten gelöscht wurden und von wem,
  aber nicht, wessen Daten es waren.

## Wie alle Bescheid bekommen

Wenn in dieser Anleitung steht, dass jemand Bescheid bekommt, ist das eine
Mitteilung auf dem Handy oder Computer, eine E-Mail oder beides. Alle wählen das
selbst unter **Mein Profil > Mitteilungen**, für jede Art von Neuigkeit:

- **Teilnehmende**: Änderungen an ihren Kursen, freie Plätze, ihre
  Partner:innen (mit den Neuigkeiten des Schwarzen Bretts), Events und Erinnerungen
  an die Anmeldung. Neuigkeiten zu
  Partner:innen und Events lassen sich auch ganz ausschalten.
- **Lehrkräfte**: Änderungen an den Kursen, die sie unterrichten.
- **Verwaltung**: Lehrkräfte, die nicht können oder doch können.

Bis jemand Mitteilungen auf einem Gerät einschaltet, kommt alles per E-Mail.
Danach kommen Änderungen an Kursen und Lehrkräfte, die nicht können, auf beiden
Wegen, außer man schaltet einen aus; freie Plätze, Partner:innen und Events nur
als Mitteilung; und Erinnerungen per E-Mail. Ist ein Handy nicht zu erreichen,
geht die Neuigkeit per E-Mail.

Die Glocke oben öffnet **Nachrichten** mit allem, was die Person in den letzten 30
Tagen erfahren hat, egal auf welchem Weg. Ein Punkt markiert neue. Die Notiz, die
du beim Absagen oder Verlegen schreibst, steht dort vollständig: Die Mitteilung
sagt nur, dass es eine gibt, denn ein gesperrtes Handy können alle lesen. Aus
demselben Grund nennt sie Partner:innen nur beim Vornamen.

### Damit alle sie benutzen

Je mehr Personen Mitteilungen einschalten, desto weniger E-Mails verschickt deine
Schule und desto schneller ist ein freier Platz vergeben. Die App schlägt es einmal
auf **Start** vor, und die Einladung an Teilnehmende und Lehrkräfte weist darauf
hin. **Einstellungen > Regeln der Schule** zeigt, wie viele sie eingeschaltet
haben. Wenn du es im Kurs erklären willst:

- **Auf Android**: die Seite der Schule im Browser öffnen, auf Start oder unter
  **Mein Profil** auf **Mitteilungen einschalten** tippen und **Erlauben** wählen.
- **Auf einem iPhone oder iPad** (ab iOS 16.4): Die Seite muss zuerst auf den
  Home-Bildschirm. **So geht es** zeigt es Schritt für Schritt: teilen, **Zum
  Home-Bildschirm**, die App von dort öffnen, anmelden und auf **Mitteilungen
  einschalten** tippen.
- **Am Computer**: wie auf Android, mit Chrome, Edge, Firefox oder Safari.

Jedes Gerät wird einzeln eingeschaltet. **Test senden** unter **Mein Profil** zeigt,
ob es klappt. Beim Abmelden gehen sie auf diesem Gerät aus: Nach dem nächsten
Anmelden ist die Glocke oben durchgestrichen, und die Seite, die sie öffnet,
schaltet sie wieder ein. Wer aus Versehen auf **Blockieren** getippt hat, muss die Mitteilungen
dieser Seite in den Einstellungen des Browsers oder Handys wieder erlauben.

## Was Lehrkräfte sehen

- **Start**: zuerst die Termine von heute, mit **Markieren, wer nicht da war**,
  sobald ein Termin begonnen hat, dann die nächsten 7 und die letzten 7 Tage.
- **Kalender**: die Woche der Kurse, die sie sehen, mit allen, die kommen. Ihre
  eigenen sind umrandet, wenn sie den ganzen Kalender sehen.
- **Ein Termin**: wer kommt, nach Rolle, und wer sich abgemeldet hat, nur mit
  Namen (ohne E-Mail und Telefon) und mit wem die Person tanzt. Sobald der
  Termin begonnen hat, markiert **War nicht da** jemanden, der ohne Abmeldung
  gefehlt hat: Das zählt als zu späte Abmeldung (kein Nachholtermin) und
  erscheint in deiner Ansicht des Termins als **Nicht gekommen, nicht
  abgemeldet**. **Rückgängig** nimmt eine falsche Markierung zurück; eine
  Abmeldung, die von der Person selbst oder von der Schule kommt, bleibt. Vor
  dem Termin hält **Abwesenheit eintragen** fest, wer gesagt hat, nicht zu
  kommen.
- **Gast hinzufügen**, bei den Terminen, die sie sehen: jemand, der nur zu diesem
  Termin kommt. Sie können entfernen, wen sie selbst eingetragen haben; du
  kannst alle entfernen.
- **Ich kann diesen Kurs nicht unterrichten**, bei eigenen Terminen, die noch
  nicht begonnen haben: sagt dir Bescheid, auf Wunsch mit einer Notiz. **Ich
  kann doch unterrichten** nimmt es zurück, solange du niemand anderen gewählt
  hast.
- **Notizen zum Termin**: **Notizen schreiben** bei einem Termin, der begonnen
  hat, am selben Tag auch auf **Start** (siehe **Notizen zum Termin**).
- **Recap-Videos**, wenn die Schule sie benutzt: **Video hinzufügen** bei einem
  beendeten Termin, am selben Tag auch auf **Start**.
- **Events**: die Events der Schule, nur zum Lesen, und die nächsten auf der
  Startseite.
- **Mein Profil**: ein **Kalenderlink** mit den Kursen, die sie unterrichten
  (und den Events der Schule, wenn sie sie nicht ausschalten), für den Kalender
  auf Handy oder Computer, wie sie Bescheid bekommen, wenn einer ihrer Termine
  abgesagt wird, sich Uhrzeit oder Raum ändern oder jemand anderes unterrichtet,
  und Telefon und E-Mail der Schule.

## Was die Teilnehmenden sehen

- **Start**: ihr nächster Termin mit dem Knopf **Ich kann nicht** und der Frist
  zum rechtzeitigen Abmelden, ein Hinweis, wenn ein freier Platz für sie da ist,
  ihre Termine der nächsten 14 Tage (und mit einem Tipp der ganze Monat; wer sie
  dort nicht haben will, kann sie einklappen), ihre Nachholtermine und ihre
  Kurse. Beim ersten Mal erklärt eine Karte, wie alles funktioniert. Mit
  eingeschalteten Erfolgen außerdem ihre Wochen in Folge, ihre Abzeichen und
  eine kleine Feier, wenn sie ein neues verdienen.
- **Partner:innen**: Wer in einem Kurs fest mit jemandem tanzt, sieht auf der
  Startseite, mit wem, und auch, wenn die Person nicht kann. Zu sehen sind nur
  der Name und ob die Person kommt. Unter **Meine Kurse** fragt **Partner:in
  hinzufügen** jemanden per E-Mail an, und Anfragen von anderen warten auf der
  Startseite auf ein Ja oder Nein. Die Schule hat das letzte Wort und kann die
  Anfragen ausschalten.
- **Wartelisten**, unter **Meine Kurse**, wenn ein Kurs voll ist oder für eine Rolle
  keinen Platz mehr hat: **Auf einen vollen Kurs warten** setzt sie auf die Liste, **Liste verlassen** nimmt sie herunter. Sie
  sehen nicht, wer sonst noch wartet oder wie viele es sind.
- **Schwarzes Brett**: Hier suchen sie Leute, um sich gemeinsam anzumelden, zu
  üben oder eine Choreografie zu erarbeiten, und wählen dabei nur Optionen aus. Ein Punkt im Menü und eine Karte
  auf der Startseite zeigen, dass sich jemand für ihre Anzeige interessiert. Sagt
  jemand Ja zu ihnen, steht die E-Mail-Adresse oben am Schwarzen Brett, bis zu
  einem Monat nach dem Ende der Anzeige.
- **Events**: was demnächst kommt, Events, deren Termine noch folgen, und
  eingeklappt die der letzten 30 Tage. Ein Punkt im Menü markiert neue. Jedes
  Event hat sein Plakat, seine Termine, den Ort mit Link zur Karte, den Preis,
  den Knopf der Schule für Anmeldung oder Tickets und **Zu meinem Kalender
  hinzufügen**. Die nächsten drei im kommenden Monat stehen auch auf der
  Startseite, und ihre Termine in der Liste der 14 Tage.
- **Recaps**, sobald es welche gibt: die Videos und Notizen ihrer vergangenen
  Termine, die neuesten zuerst, mit einem Filter nach Kurs und einem für verpasste
  Termine. Ein Punkt im Menü markiert neue, und **Start** zeigt die der letzten
  7 Tage.
- **Freie Plätze**: die Plätze, die sie jetzt übernehmen können, und die, die
  sie übernommen haben oder die ihnen die Schule für einen Tag gegeben hat. Die
  Zahl am Tab sagt, wie viele es gibt. Darunter wählen sie, bei welchen Kursen
  sie Bescheid bekommen, wenn ein Platz frei wird, und ob mit einer Mitteilung, per
  E-Mail oder beides.
- **Ich bin nicht da**, auf Start, Meine Kurse und Meine Abwesenheiten: eine
  einzige Abmeldung für alle ihre Kurse zwischen zwei Daten.
- **Meine Abwesenheiten**: die Nachholtermine, die sie noch haben (mit dem
  letzten Tag, wenn sie verfallen), die benutzten, die Abwesenheitsgrenze der
  Schule, falls es eine gibt, kommende Abmeldungen und vergangene nach Monat,
  mit **Rechtzeitig** oder **Zu spät** gekennzeichnet, mit einem Link zum
  Recap, wenn es eines gibt.
- **Fortschritt**: die getanzten Termine, ihr Aktivitätskalender, ihre
  Tanzstile, **Meine Level** (ihr Level in jedem Tanzstil und jeder Rolle) und
  ihre Bestwerte, alle Abzeichen und was bis zum nächsten fehlt (siehe
  **Fortschritt und Abzeichen**), ihr Ziel für den Kursblock und die Challenges
  der Schule (siehe **Challenges und Ziele**).
- **Mein Profil**: **Meine Level**, ihre Abzeichen (sie wählen bis zu 5, die
  zuerst erscheinen) und der Schalter **Erfolge anzeigen**, und ein
  **Kalenderlink**, um ihre Kurse zum Kalender auf Handy oder Computer
  hinzuzufügen (auf Android geht das am Computer, die Karte erklärt wie). Er
  aktualisiert sich von selbst; **Neuer Link** ersetzt ihn,
  wenn er aus Versehen weitergegeben wurde. Dort wählen sie auch, ob der Link
  die Events enthält. **Mitteilungen** schaltet sie auf diesem Handy oder Computer
  ein oder aus, zeigt die anderen Geräte, schickt einen Test und lässt sie
  wählen, wie sie was erfahren (siehe **Wie alle Bescheid bekommen**). **Schule
  kontaktieren** zeigt
  Telefon und E-Mail, die du in den Einstellungen eingetragen hast.

Auf dem Handy hat die untere Leiste **Start**, **Kurse**, **Plätze** und
**Stand** (die Seite Fortschritt); **Events**, **Recaps**, **Meine Abwesenheiten**, **Mein
Profil** und **Schule kontaktieren** stehen unter **Mehr**.

Die App läuft auf dem Handy im Browser, ohne etwas aus einem App Store zu laden.
Wer sie neben den anderen Apps haben will, drückt auf **App installieren**, oben
im Menü hinter den Initialen oder unter **Mehr**. Auf Android fragt meistens der
Browser und macht den Rest; auf einem iPhone und in manchen Android-Browsern
zeigt die App die Schritte. Auch **Start** schlägt es einmal vor. Auf einem
iPhone ist es für Mitteilungen nötig.
