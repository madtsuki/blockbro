# @blockbro/brand

BlockBro's design tokens: colours, the font, font sizes, radii, spacing, borders and shadows. One
source ([src/tokens.ts](src/tokens.ts)) for the website and the game.

| Output | Read by | How |
| --- | --- | --- |
| [generated/tokens.css](generated/tokens.css) | The website, any CSS | `:root` variables prefixed `--bb-` (`--bb-color-primary`, `--bb-text-lg`) |
| [generated/fonts.css](generated/fonts.css) | The website | The font's `@font-face` rules from `@fontsource/fredoka`, so the site serves the files the game ships |
| [generated/theme.css](generated/theme.css) | The website's Tailwind CSS v4 | Maps the variables to utilities (`bg-primary`, `text-key-1`, `rounded-md`, `shadow-md`, `border-thick`) and clears Tailwind's default colours, sizes, radii and shadows |
| [apps/blockbro/data/brand.json](../../apps/blockbro/data/brand.json) | The game, at runtime | A flat JSON object the UI Theme is built from (below) |
| [apps/blockbro/assets/fonts/](../../apps/blockbro/assets/fonts/LICENSE.md) | The game | The brand font's files and licence, copied from the npm package |
| `@blockbro/brand` (TypeScript) | The website | `KEYS`, `COLORS` and friends, for components that need names or shapes |

The generated files are committed. After changing a token:

```sh
pnpm --filter @blockbro/brand generate   # needs Node 22.18 or later (runs the TypeScript directly)
```

`pnpm --filter @blockbro/brand test` fails while any generated file or font copy is stale, when a
text and background pairing in `CONTRAST_RULES` misses WCAG AA, or when two key colours get too
close for any kind of colour vision.

## The look

Chunky, friendly, bright and readable, taken from our own sprites: thick near-black outlines, the
red cap, skin tones, crate and door wood, the gold door knob and the brick wall behind the logo.

| Role | Colour | From |
| --- | --- | --- |
| `background` | cream `#fff6e8` | BlockBro's skin tone, lightened |
| `foreground`, `border` | ink `#1c1210` | The sprites' outlines |
| `primary` | cap red `#c8231b` | BlockBro's cap, brightened; `primaryPressed` is the cap's shadow |
| `secondary` | gold `#f2c14e` | The door knob |
| `accent` | sky `#8fd3f4` | A daytime sky behind the levels |
| `muted` | sand `#f4dfbf` | BlockBro's skin tone |
| `link`, `ring` | cobalt `#1f5fbf` | The propeller cap's blue |
| `night` | brick `#3b1c16` | The brick wall on the store icon |

Shadows are hard and fall straight down, like the underside of a block; borders are as thick as the
sprites' outlines; corners are soft.

## The font: Fredoka

[Fredoka](https://github.com/hafontia/Fredoka-One) (SIL Open Font License 1.1), weights 400, 600
and 700, from the `@fontsource/fredoka` npm package. Why:

- Rounded, heavy strokes that sit well next to the sprites' thick outlines; friendly without being
  childish.
- Readable at small sizes and clear digits, which matters for times, key numbers and leaderboards.
- One family covers display and interface text, so the website and the game use the same files.
- OFL: free to bundle with the game and the website. Installed from npm, so the website's build
  needs no network.

Considered: Baloo 2 (similar, looser at small sizes), Lilita One and Luckiest Guy (display only;
Luckiest Guy is Apache-2.0), Nunito (readable but too quiet for the logo).

## Keys and doors

Key numbers 1 to 9 each have a colour, a shape and the number itself, so no key depends on colour
alone (GDD §9b). The colours are the Okabe-Ito palette plus charcoal and white, ordered so keys 1
to 3 (the ones most levels use) are the furthest apart. The test simulates protanopia,
deuteranopia and tritanopia (Machado et al., 2009) and requires a CIEDE2000 difference of at least
10 between every pair, and an AA contrast for the number drawn on each key.

| Key | Colour | Shape | Number in |
| --- | --- | --- | --- |
| 1 | vermilion `#d55e00` | circle | ink |
| 2 | blue `#0072b2` | triangle | paper |
| 3 | yellow `#f0e442` | square | ink |
| 4 | green `#009e73` | diamond | ink |
| 5 | sky blue `#56b4e9` | star | ink |
| 6 | orange `#e69f00` | heart | ink |
| 7 | pink `#cc79a7` | plus | ink |
| 8 | charcoal `#3d3d3d` | crescent | paper |
| 9 | white `#f2f2f2` | drop | ink |

## brand.json

One flat object: dotted keys, string or number values, keys starting with `_` are comments (the
same convention as `data/tuning.json`). Sizes are pixels at the game's 1280x720 base resolution.

| Keys | Value |
| --- | --- |
| `palette.<name>` | Raw colour, `#rrggbb` (`palette.cap_red`) |
| `color.<role>` | Colour role, `#rrggbb` (`color.primary`, `color.primary_foreground`) |
| `key.count` | `9` |
| `key.<n>.color`, `key.<n>.number_color` | The key's colour and the colour of its number |
| `key.<n>.shape`, `key.<n>.name` | `circle` ... `drop`; the colour's name for screen readers |
| `font.family` | `Fredoka` |
| `font.regular`, `font.semibold`, `font.bold` | `res://assets/fonts/fredoka_<weight>.woff2` |
| `font_size.<step>` | `xs` 12 to `5xl` 72 |
| `radius.<step>` | `sm` 6 to `xl` 24, `full` 9999 |
| `space.<n>` | `n` × 4 |
| `border.<name>` | `thin` 2, `thick` 3, `chunky` 4 |
| `shadow.<step>.color`, `.offset_x`, `.offset_y`, `.blur` | Hard drop shadows |
