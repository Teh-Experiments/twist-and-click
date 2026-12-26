# Créer un habillage

Un habillage change l'aspect de toute l'application (couleurs, polices, coins) et
rien de ce qu'elle fait. Vous pouvez en installer autant que vous voulez ;
l'école porte celui qui est choisi dans **Paramètres > Apparence**.

Un habillage est un dossier avec un fichier texte, `skin.json`, et un dossier
appelé `fonts` pour tout ce qui concerne ses polices : leurs fichiers et leurs
licences. Sans polices à lui, `skin.json` suffit. L'application ignore tout le
reste.

```
neon/
  skin.json
  fonts/
    rubik-latin.woff2
    OFL-Rubik.txt
```

## En installer un

- **Depuis l'application** : compressez le dossier en ZIP et choisissez-le dans
  **Paramètres > Apparence > Ajouter un habillage (ZIP)**. Vous le voyez tout de
  suite ; cliquez sur **Enregistrer** pour que tout le monde le voie. Un ZIP peut
  peser jusqu'à 2 Mo. Ajouter un habillage dont vous avez déjà l'`id` le
  remplace.
- **En copiant les fichiers** : mettez le dossier dans `api/storage/app/skins`,
  avec le même nom que son `id`. Si quelque chose ne va pas, **Paramètres >
  Apparence** dit quoi.

Pour en supprimer un, utilisez la corbeille sur sa carte. Les mises à jour de
l'application ne touchent pas à vos habillages. Les copies de la base de données
ne les incluent pas : gardez donc le ZIP.

Les habillages fournis avec l'application sont dans `api/resources/skins` :
copiez-en un pour commencer. Ne les modifiez pas à cet endroit, car la prochaine
mise à jour les remet comme avant. Modifiez plutôt votre copie.

## Un premier habillage

Ceci suffit. Tout ce que vous laissez de côté garde l'aspect habituel de
l'application.

```json
{
  "format": 1,
  "id": "neon",
  "name": "Neon",
  "light": { "brand": "#c2185b", "stage": "#1a0010" },
  "dark": { "stage": "#3a0a24" }
}
```

## Tout ce que skin.json peut contenir

| Partie | Ce que c'est |
| --- | --- |
| `format` | Toujours `1`. |
| `id` | Lettres minuscules, chiffres et tirets, de 2 à 20. Il ne change jamais. |
| `name` | Ce que dit la carte, 40 lettres au maximum. |
| `description` | Une ligne pour la carte dans chaque langue : `{ "es": "...", "en": "...", "fr": "...", "de": "..." }`. Une langue que vous laissez de côté voit celle en anglais. |
| `fonts` | Les polices des textes et des titres (plus bas). |
| `titles` | Les titres et les grands nombres : `uppercase` pour les majuscules (`true` ou `false`), `weight` pour la graisse (de 100 à 900) et `spacing` pour l'espace entre les lettres (`"0.02em"`, `"-0.01em"`). |
| `labels` | Les trois mêmes, pour les petits titres au-dessus d'une section. |
| `corners` | `size` arrondit les cartes et les cadres (`"0.75rem"` est la valeur habituelle) et `buttons` arrondit les boutons et les onglets, qui sont en forme de pilule si vous ne le mettez pas. En `rem` ou en `px`. |
| `light`, `dark` | Les couleurs de chaque thème, clair et sombre (plus bas). |

## Couleurs

Écrivez chacune sous la forme `"#1a0010"`, `"rgb(26 0 16)"`,
`"hsl(323 100% 5%)"` ou `"oklch(0.2 0.05 350)"`, ou donnez le nom d'une autre
couleur de la liste : `"secondary": "muted"`.

| Nom | Ce qu'il colore |
| --- | --- |
| `brand` | La couleur de l'école. Les boutons, les liens et la scène en viennent, dans les deux thèmes. |
| `stage` | La scène : le haut sombre des écrans principaux et le menu. Son texte est blanc, gardez-la donc sombre. |
| `background`, `card`, `popover` | La page, les cartes posées dessus, et les menus et fenêtres. |
| `muted` | Les fonds discrets. |
| `secondary`, `accent` | Les boutons secondaires, et les lignes sous le pointeur. |
| `inset` | Une zone en creux dans une carte. |
| `border`, `input` | Les lignes, et le bord des champs de formulaire. |
| `primary` | Les boutons et les liens, quand ils ne doivent pas avoir la couleur `brand`. |
| `glow` | Ce qui ressort sur la scène. |
| `disc` | La date ronde sur la scène. |
| `bar`, `bar-active` | La barre du bas sur téléphone et son onglet actif. |
| `ring` | Le contour de l'élément choisi au clavier. |
| `stage-muted`, `stage-line` | Le texte discret et les lignes sur la scène. |
| `brand-soft`, `brand-strong`, `brand-ink` | Deux fonds doux de la couleur de l'école et le texte posé dessus. |
| `peach`, `pink`, `mint`, `sky` | Les quatre pastels des cartes. Chacun a un `-strong` pour les icônes et un `-ink` pour le texte posé dessus : `mint`, `mint-strong`, `mint-ink`. |
| `success`, `warning`, `destructive` | Tout va bien, à regarder, et un problème. |
| `chart-1` à `chart-5` | Les lignes et les barres des graphiques. |

Le texte posé sur une couleur a le même nom avec `-foreground` : `foreground` est
le texte de la page, `card-foreground` celui des cartes, `brand-foreground` le
texte sur la couleur de l'école. Il existe pour `card`, `popover`, `primary`,
`secondary`, `muted` (c'est tout le texte gris), `accent`, `brand`, `stage`,
`disc` et `bar-active`.

Si l'école choisit aussi une couleur d'accent dans **Paramètres > Apparence**,
cette couleur l'emporte sur `brand`, `primary`, `ring`, `glow`, `disc` et
`bar-active` de l'habillage.

**Vérifiez que tout se lit bien.** Regardez les écrans principaux en clair et en
sombre, sur un téléphone aussi. Le texte a besoin d'un contraste d'au moins 4,5
pour 1 avec ce qui est derrière : cherchez « vérificateur de contraste » et
essayez vos paires de couleurs.

## Polices

`Inter` et `Unbounded` sont fournies avec l'application : il suffit de les
nommer. Pour toute autre police, mettez ses fichiers dans le dossier `fonts` de
l'habillage, au format WOFF2 et de 1 Mo au maximum chacun, et énumérez-les :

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

- `file` : le nom du fichier dans `fonts`, sans le dossier.
- `fallback` : le genre de police à montrer pendant que la vôtre se charge,
  `sans` ou `serif`.
- `weight` : une graisse (`"700"`) ou, pour une police variable, de laquelle à
  laquelle (`"300 900"`).
- `style` : `"italic"` pour un fichier d'italiques.
- `range` : les lettres que contient le fichier, `latin` ou `latin-ext`, selon le
  découpage de Google Fonts, ou un `unicode-range` de CSS. Ne le mettez pas si le
  fichier les a toutes.

N'utilisez que des polices que vous avez le droit de mettre sur un site web.
Celles de Google Fonts sont libres d'utilisation ; mettez aussi leur licence dans
`fonts`, dans un fichier dont le nom commence par `OFL` ou `LICENSE` et se termine
par `.txt`.

## Pourquoi il n'y a pas de CSS

Les habillages contiennent des valeurs, pas du code, et l'application vérifie
chacune d'elles. Vous pouvez donc installer celui que quelqu'un d'autre a fait :
au pire, il est laid. Il ne peut rien charger depuis un autre site, ni lire ce que
les gens écrivent, ni changer ce que fait un bouton, et il continue de marcher
quand une mise à jour change les écrans de l'application.
