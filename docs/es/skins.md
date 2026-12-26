# Hacer un estilo

Un estilo cambia el aspecto de toda la aplicación (colores, letras, esquinas) y
nada de lo que hace. Puedes instalar todos los que quieras; la escuela usa el
elegido en **Ajustes > Apariencia**.

Un estilo es una carpeta con un archivo de texto, `skin.json`, y una carpeta
llamada `fonts` para todo lo de sus letras: los archivos y sus licencias. Si no
lleva letras propias, basta con `skin.json`. La aplicación no hace caso a nada
más.

```
neon/
  skin.json
  fonts/
    rubik-latin.woff2
    OFL-Rubik.txt
```

## Instalar uno

- **Desde la aplicación**: comprime la carpeta y elige el ZIP en **Ajustes >
  Apariencia > Añadir un estilo (ZIP)**. Lo ves al momento; pulsa **Guardar**
  para que lo vean todos. El ZIP puede pesar hasta 2 MB. Si añades un estilo
  con un `id` que ya tienes, lo sustituye.
- **Copiando los archivos**: pon la carpeta en `api/storage/app/skins`, con el
  mismo nombre que su `id`. Si algo está mal, **Ajustes > Apariencia** dice
  qué es.

Para quitar uno, usa la papelera de su tarjeta. Las actualizaciones de la
aplicación no tocan tus estilos. Las copias de la base de datos no los
incluyen, así que guarda el ZIP.

Los estilos que vienen con la aplicación están en `api/resources/skins`: copia
uno para empezar. No los cambies ahí, porque la próxima actualización los deja
como estaban. Cambia tu copia.

## Un primer estilo

Con esto basta. Lo que no pongas se queda con el aspecto de siempre.

```json
{
  "format": 1,
  "id": "neon",
  "name": "Neón",
  "light": { "brand": "#c2185b", "stage": "#1a0010" },
  "dark": { "stage": "#3a0a24" }
}
```

## Todo lo que puede llevar skin.json

| Parte | Qué es |
| --- | --- |
| `format` | Siempre `1`. |
| `id` | Minúsculas sin acentos, números y guiones, de 2 a 20. No cambia nunca. |
| `name` | Lo que dice la tarjeta, hasta 40 letras. |
| `description` | Una línea para la tarjeta en cada idioma: `{ "es": "...", "en": "...", "fr": "...", "de": "..." }`. Si falta un idioma, se ve la línea en inglés. |
| `fonts` | Las letras de los textos y de los títulos (más abajo). |
| `titles` | Títulos y cifras grandes: `uppercase` (mayúsculas, `true` o `false`), `weight` (grosor, de 100 a 900) y `spacing`, el espacio entre letras (`"0.02em"`, `"-0.01em"`). |
| `labels` | Lo mismo, para los títulos pequeños de cada sección. |
| `corners` | `size` redondea tarjetas y cajas (lo normal es `"0.75rem"`) y `buttons` los botones y pestañas, que son redondos del todo si no lo pones. En `rem` o `px`. |
| `light`, `dark` | Los colores del modo claro y del oscuro (más abajo). |

## Colores

Escribe cada uno como `"#1a0010"`, `"rgb(26 0 16)"`, `"hsl(323 100% 5%)"` u
`"oklch(0.2 0.05 350)"`, o pon el nombre de otro de la lista:
`"secondary": "muted"`.

| Nombre | Qué pinta |
| --- | --- |
| `brand` | El color de la escuela. De él salen los botones, los enlaces y el escenario, en los dos modos. |
| `stage` | El escenario: la parte oscura de arriba en las pantallas principales, y el menú. Su texto es blanco, así que debe ser oscuro. |
| `background`, `card`, `popover` | La página, las tarjetas, y los menús y diálogos. |
| `muted` | Fondos discretos. |
| `secondary`, `accent` | Botones secundarios, y filas bajo el puntero. |
| `inset` | Una zona hundida dentro de una tarjeta. |
| `border`, `input` | Las líneas, y el borde de los campos. |
| `primary` | Botones y enlaces, cuando no deben ser del color `brand`. |
| `glow` | Destacados sobre el escenario. |
| `disc` | La fecha redonda del escenario. |
| `bar`, `bar-active` | La barra de abajo en el móvil y su pestaña actual. |
| `ring` | El contorno de lo que está seleccionado con el teclado. |
| `stage-muted`, `stage-line` | Texto discreto y líneas sobre el escenario. |
| `brand-soft`, `brand-strong`, `brand-ink` | Dos fondos suaves del color de la escuela y el texto que va encima. |
| `peach`, `pink`, `mint`, `sky` | Los cuatro tonos pastel de las tarjetas. Cada uno tiene un `-strong` para los iconos y un `-ink` para el texto que va encima: `mint`, `mint-strong`, `mint-ink`. |
| `success`, `warning`, `destructive` | Bien, atención y problema. |
| `chart-1` a `chart-5` | Líneas y barras de los gráficos. |

El texto que va sobre un color tiene el mismo nombre con `-foreground`:
`foreground` es el texto de la página, `card-foreground` el de las tarjetas,
`brand-foreground` el que va sobre el color de la escuela. Lo tienen `card`,
`popover`, `primary`, `secondary`, `muted` (que es todo el texto gris),
`accent`, `brand`, `stage`, `disc` y `bar-active`.

Si la escuela elige además un color de acento en **Ajustes > Apariencia**, ese
color manda sobre `brand`, `primary`, `ring`, `glow`, `disc` y `bar-active` del
estilo.

**Comprueba que se lee bien.** Mira las pantallas principales en claro y en
oscuro, también en el móvil. El texto necesita un contraste de al menos 4,5 a 1
con lo que tiene detrás: busca "comprobador de contraste" y prueba tus parejas.

## Letras

`Inter` y `Unbounded` vienen con la aplicación: basta con nombrarlas. Para
cualquier otra, pon sus archivos en la carpeta `fonts` del estilo, en formato
WOFF2 y de hasta 1 MB cada uno, y nómbralos:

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

- `file`: el nombre del archivo dentro de `fonts`, sin la carpeta.
- `fallback`: el tipo de letra que se ve mientras carga la tuya, `sans` o
  `serif`.
- `weight`: un grosor (`"700"`) o, en una letra variable, desde cuál hasta cuál
  (`"300 900"`).
- `style`: `"italic"` si el archivo es de cursivas.
- `range`: los caracteres del archivo, `latin` o `latin-ext`, que es como los
  reparte Google Fonts, o un `unicode-range` de CSS. No lo pongas si el archivo
  los tiene todos.

Usa solo letras que puedas poner en una web. Las de Google Fonts son libres;
pon su licencia también en `fonts`, en un archivo cuyo nombre empiece por
`OFL` o `LICENSE` y acabe en `.txt`.

## Por qué no lleva CSS

Un estilo lleva valores, no código, y la aplicación comprueba cada uno. Por eso
puedes instalar uno hecho por otra persona: como mucho se verá mal. No puede
cargar nada de otra web, leer lo que se escribe ni cambiar lo que hace un
botón, y sigue funcionando cuando una actualización cambia las pantallas.
