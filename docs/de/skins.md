# Ein Design erstellen

Ein Design ändert, wie die ganze App aussieht (Farben, Schriften, Ecken), und nichts
daran, was sie tut. Du kannst so viele installieren, wie du willst; die Schule trägt
das, das unter **Einstellungen > Darstellung** gewählt ist.

Ein Design ist ein Ordner mit einer Textdatei, `skin.json`, und einem Ordner namens
`fonts` für alles, was mit seinen Schriften zu tun hat: ihre Dateien und ihre Lizenzen.
Ohne eigene Schriften reicht `skin.json`. Alles andere ignoriert die App.

```
neon/
  skin.json
  fonts/
    rubik-latin.woff2
    OFL-Rubik.txt
```

## Ein Design installieren

- **In der App**: Packe den Ordner in eine ZIP-Datei und wähle sie unter
  **Einstellungen > Darstellung > Design hinzufügen (ZIP)**. Du siehst es sofort; klick
  auf **Speichern**, damit alle es sehen. Eine ZIP-Datei darf bis zu 2 MB groß sein.
  Wenn du ein Design mit einer `id` hinzufügst, die du schon hast, ersetzt es das alte.
- **Durch Kopieren der Dateien**: Lege den Ordner in `api/storage/app/skins` ab, mit
  demselben Namen wie seine `id`. Wenn damit etwas nicht stimmt, steht unter
  **Einstellungen > Darstellung**, was.

Zum Entfernen benutzt du den Papierkorb auf seiner Karte. Updates der App lassen deine
Designs in Ruhe. Die Kopien der Datenbank enthalten sie nicht, heb also die ZIP-Datei
auf.

Die Designs, die mit der App kommen, liegen in `api/resources/skins`: Kopiere eines davon
als Ausgangspunkt. Ändere sie nicht dort, denn das nächste Update stellt sie wieder her,
wie sie waren. Ändere stattdessen deine Kopie.

## Ein erstes Design

Das hier reicht. Alles, was du weglässt, behält das übliche Aussehen der App.

```json
{
  "format": 1,
  "id": "neon",
  "name": "Neon",
  "light": { "brand": "#c2185b", "stage": "#1a0010" },
  "dark": { "stage": "#3a0a24" }
}
```

## Alles, was in skin.json stehen kann

| Teil | Was es ist |
| --- | --- |
| `format` | Immer `1`. |
| `id` | Kleinbuchstaben, Zahlen und Bindestriche, 2 bis 20. Sie ändert sich nie. |
| `name` | Was auf der Karte steht, höchstens 40 Zeichen. |
| `description` | Eine Zeile für die Karte in jeder Sprache: `{ "es": "...", "en": "...", "fr": "...", "de": "..." }`. Für eine Sprache, die du weglässt, erscheint die englische. |
| `fonts` | Die Schriften für Texte und Überschriften (siehe unten). |
| `titles` | Überschriften und große Zahlen: `uppercase` für Großbuchstaben (`true` oder `false`), `weight` für die Schriftstärke (100 bis 900) und `spacing` für den Abstand zwischen den Buchstaben (`"0.02em"`, `"-0.01em"`). |
| `labels` | Dieselben drei, für die kleinen Überschriften über einem Abschnitt. |
| `corners` | `size` rundet Karten und Kästen ab (`"0.75rem"` ist üblich) und `buttons` rundet Knöpfe und Tabs ab, die ganz rund sind, wenn du es weglässt. In `rem` oder `px`. |
| `light`, `dark` | Die Farben des hellen und des dunklen Modus (siehe unten). |

## Farben

Schreib jede als `"#1a0010"`, `"rgb(26 0 16)"`, `"hsl(323 100% 5%)"` oder
`"oklch(0.2 0.05 350)"`, oder nimm den Namen einer anderen Farbe aus der Liste:
`"secondary": "muted"`.

| Name | Was er färbt |
| --- | --- |
| `brand` | Die Farbe der Schule. Knöpfe, Links und die Bühne entstehen daraus, in beiden Modi. |
| `stage` | Die Bühne: der dunkle obere Teil der wichtigsten Bildschirme und das Menü. Der Text darauf ist weiß, halte sie also dunkel. |
| `background`, `card`, `popover` | Die Seite, die Karten darauf sowie Menüs und Dialoge. |
| `muted` | Zurückhaltende Flächen. |
| `secondary`, `accent` | Zweitrangige Knöpfe und Zeilen unter dem Mauszeiger. |
| `inset` | Ein vertiefter Bereich in einer Karte. |
| `border`, `input` | Linien und der Rand von Formularfeldern. |
| `primary` | Knöpfe und Links, wenn sie nicht die Farbe `brand` haben sollen. |
| `glow` | Hervorhebungen auf der Bühne. |
| `disc` | Das runde Datum auf der Bühne. |
| `bar`, `bar-active` | Die untere Leiste auf dem Handy und ihr aktiver Tab. |
| `ring` | Der Umriss dessen, was mit der Tastatur gewählt ist. |
| `stage-muted`, `stage-line` | Zurückhaltender Text und Linien auf der Bühne. |
| `brand-soft`, `brand-strong`, `brand-ink` | Zwei sanfte Flächen in der Farbe der Schule und der Text darauf. |
| `peach`, `pink`, `mint`, `sky` | Die vier Pastelltöne der Karten. Zu jedem gehört ein `-strong` für Icons und ein `-ink` für Text darauf: `mint`, `mint-strong`, `mint-ink`. |
| `success`, `warning`, `destructive` | Alles gut, sieh dir das an, und ein Problem. |
| `chart-1` bis `chart-5` | Linien und Balken in Diagrammen. |

Der Text auf einer Farbe heißt genauso, mit `-foreground`: `foreground` ist der Text der
Seite, `card-foreground` der auf Karten, `brand-foreground` der Text auf der Farbe der
Schule. Es gibt ihn für `card`, `popover`, `primary`, `secondary`, `muted` (das ist der
ganze graue Text), `accent`, `brand`, `stage`, `disc` und `bar-active`.

Wenn die Schule unter **Einstellungen > Darstellung** zusätzlich eine Akzentfarbe wählt,
geht diese den Farben `brand`, `primary`, `ring`, `glow`, `disc` und `bar-active` des
Designs vor.

**Achte darauf, dass sich alles gut lesen lässt.** Sieh dir die wichtigsten Bildschirme in
Hell und in Dunkel an, auch auf dem Handy. Text braucht zum Hintergrund einen Kontrast von
mindestens 4,5 zu 1: Such nach „Kontrast prüfen“ und probiere deine Farbpaare aus.

## Schriften

`Inter` und `Unbounded` bringt die App mit: Du musst sie nur nennen. Für jede andere Schrift
legst du die Dateien in den Ordner `fonts` des Designs, im Format WOFF2 und mit höchstens
1 MB pro Datei, und führst sie auf:

```json
"fonts": {
  "text": "Inter",
  "titles": "Rubik",
  "families": {
    "Rubik": {
      "fallback": "sans",
      "files": [
        { "file": "rubik-latin.woff2", "weight": "300 900", "range": "latin" }
      ]
    }
  }
}
```

- `file`: der Name der Datei in `fonts`, ohne den Ordner.
- `fallback`: die Art von Schrift, die zu sehen ist, während deine lädt, `sans` oder
  `serif`.
- `weight`: eine Schriftstärke (`"700"`) oder bei einer variablen Schrift, von wo bis wo
  (`"300 900"`).
- `style`: `"italic"` für eine Datei mit Kursivschrift.
- `range`: die Buchstaben in der Datei, `latin` oder `latin-ext`, so wie Google Fonts sie
  aufteilt, oder ein `unicode-range` aus CSS. Lass es weg, wenn die Datei alle enthält.

Benutze nur Schriften, die du auf eine Website stellen darfst. Die von Google Fonts sind
frei nutzbar; lege auch ihre Lizenz in `fonts` ab, in einer Datei, deren Name mit `OFL`
oder `LICENSE` beginnt und auf `.txt` endet.

## Warum es kein CSS gibt

Designs enthalten Werte, keinen Code, und die App prüft jeden einzelnen. Deshalb kannst du
auch eines installieren, das jemand anderes gemacht hat: Schlimmstenfalls sieht es nicht gut
aus. Es kann nichts von einer anderen Website laden, nicht mitlesen, was Leute eintippen, und
nicht ändern, was ein Knopf tut, und es funktioniert weiter, wenn ein Update die Bildschirme
der App ändert.
