# Making a skin

A skin changes how the whole app looks (colours, fonts, corners) and nothing
about what it does. You can install as many as you like; the school wears the
one chosen in **Settings > Appearance**.

A skin is a folder with a text file, `skin.json`, and a folder called `fonts`
for everything about its fonts: their files and their licences. Without fonts
of its own, `skin.json` is all it needs. The app ignores anything else.

```
neon/
  skin.json
  fonts/
    rubik-latin.woff2
    OFL-Rubik.txt
```

## Installing one

- **From the app**: zip the folder and choose the ZIP in **Settings >
  Appearance > Add a skin (ZIP)**. You see it at once; click **Save** for
  everyone to see it. A ZIP can weigh up to 2 MB. Adding a skin with an `id`
  you already have replaces it.
- **By copying files**: put the folder in `api/storage/app/skins`, with the
  same name as its `id`. If something is wrong with it, **Settings >
  Appearance** says what.

To remove one, use the bin on its card. Updates to the app leave your skins
alone. The copies of the database do not include them, so keep the ZIP.

The skins that come with the app are in `api/resources/skins`: copy one of
them to start from. Don't change them there, because the next update puts them
back as they were. Change your copy instead.

## A first skin

This is enough. Anything you leave out keeps the app's usual look.

```json
{
  "format": 1,
  "id": "neon",
  "name": "Neon",
  "light": { "brand": "#c2185b", "stage": "#1a0010" },
  "dark": { "stage": "#3a0a24" }
}
```

## Everything skin.json can hold

| Part | What it is |
| --- | --- |
| `format` | Always `1`. |
| `id` | Lowercase letters, numbers and dashes, 2 to 20. It never changes. |
| `name` | What the card says, up to 40 letters. |
| `description` | A line for the card in each language: `{ "es": "...", "en": "...", "fr": "...", "de": "..." }`. A language you leave out sees the English one. |
| `fonts` | The fonts of texts and titles (below). |
| `titles` | Titles and big numbers: `uppercase` (`true` or `false`), `weight` (100 to 900) and `spacing` between letters (`"0.02em"`, `"-0.01em"`). |
| `labels` | The same three, for the small headings over a section. |
| `corners` | `size` rounds cards and boxes (`"0.75rem"` is the usual one) and `buttons` rounds buttons and tabs, which are pills if you leave it out. In `rem` or `px`. |
| `light`, `dark` | The colours of each theme (below). |

## Colours

Write each one as `"#1a0010"`, `"rgb(26 0 16)"`, `"hsl(323 100% 5%)"` or
`"oklch(0.2 0.05 350)"`, or give the name of another one from the list:
`"secondary": "muted"`.

| Name | What it paints |
| --- | --- |
| `brand` | The school's colour. Buttons, links and the stage are made from it, in both themes. |
| `stage` | The dark top of the main screens and the menu. Its text is white, so keep it dark. |
| `background`, `card`, `popover` | The page, the cards on it, and menus and dialogs. |
| `muted` | Quiet fills. |
| `secondary`, `accent` | Second buttons, and rows under the pointer. |
| `inset` | A sunken area inside a card. |
| `border`, `input` | Lines, and the edge of form fields. |
| `primary` | Buttons and links, when they should not be the `brand` colour. |
| `glow` | Highlights on the stage. |
| `disc` | The round date on the stage. |
| `bar`, `bar-active` | The bottom bar on phones and its current tab. |
| `ring` | The outline of what the keyboard is on. |
| `stage-muted`, `stage-line` | Quiet text and lines on the stage. |
| `brand-soft`, `brand-strong`, `brand-ink` | Two soft fills in the school's colour and the text on them. |
| `peach`, `pink`, `mint`, `sky` | The four pastels of the cards. Each has a `-strong` for icons and an `-ink` for text on it: `mint`, `mint-strong`, `mint-ink`. |
| `success`, `warning`, `destructive` | Fine, look at this, and a problem. |
| `chart-1` to `chart-5` | Lines and bars in charts. |

The text on a colour is the same name with `-foreground`: `foreground` is the
page's text, `card-foreground` the cards', `brand-foreground` the text on the
school's colour. It exists for `card`, `popover`, `primary`, `secondary`,
`muted` (which is all the grey text), `accent`, `brand`, `stage`, `disc` and
`bar-active`.

If the school also picks an accent colour in **Settings > Appearance**, that
colour wins over the skin's `brand`, `primary`, `ring`, `glow`, `disc` and
`bar-active`.

**Make sure it reads well.** Look at the main screens in light and in dark, on
a phone too. Text needs a contrast of at least 4.5 to 1 with what is behind
it: search for "contrast checker" and try your pairs.

## Fonts

`Inter` and `Unbounded` come with the app: name them and you are done. For
any other font, put its files in the skin's `fonts` folder, in WOFF2 format and
up to 1 MB each, and list them:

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

- `file`: the name of the file inside `fonts`, without the folder.
- `fallback`: the kind of font to show while yours loads, `sans` or `serif`.
- `weight`: one weight (`"700"`) or, for a variable font, from which to which
  (`"300 900"`).
- `style`: `"italic"` for a file of italics.
- `range`: the letters the file holds, `latin` or `latin-ext`, which is how
  Google Fonts splits them, or a CSS `unicode-range`. Leave it out if the file
  has them all.

Use only fonts you may put on a website. Those of Google Fonts are free to
use; put their licence in `fonts` too, in a file whose name starts with `OFL` or
`LICENSE` and ends in `.txt`.

## Why there is no CSS

Skins hold values, not code, and the app checks every one. So you can install
one that somebody else made: at worst it looks bad. It cannot load anything
from another site, read what people type or change what a button does, and it
goes on working when an update changes the app's screens.
