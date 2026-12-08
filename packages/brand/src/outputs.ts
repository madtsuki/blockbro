/**
 * Turns the tokens into the files the website and the game read. Pure: `scripts/generate.ts`
 * writes the results and `brand.test.ts` checks that the committed copies match them.
 */

import {
  BORDERS,
  COLORS,
  FONT,
  FONT_SIZES,
  type FontWeightName,
  KEYS,
  keyNumberColor,
  PALETTE,
  RADII,
  type Shadow,
  SHADOWS,
  SPACING,
} from "./tokens.ts";

/** Paths are relative to the repository root and use forward slashes. */
export const TOKENS_CSS_PATH = "packages/brand/generated/tokens.css";
export const THEME_CSS_PATH = "packages/brand/generated/theme.css";
export const FONTS_CSS_PATH = "packages/brand/generated/fonts.css";
export const BRAND_JSON_PATH = "apps/blockbro/data/brand.json";
export const GAME_FONTS_DIR = "apps/blockbro/assets/fonts";

const REGENERATE = "pnpm --filter @blockbro/brand generate";
const CSS_HEADER = `/* Generated from packages/brand/src/tokens.ts by \`${REGENERATE}\`. Do not edit. */`;

export interface FontFile {
  readonly weight: FontWeightName;
  /** The file inside the font package (latin subset). */
  readonly source: string;
  /** Its name in the game's fonts folder. */
  readonly gameFile: string;
}

const isFontWeightName = (name: string): name is FontWeightName => Object.hasOwn(FONT.weights, name);
const fontSlug = FONT.family.toLowerCase();

/** The font files the game ships: the latin subset of each weight the website uses. */
export const FONT_FILES: readonly FontFile[] = Object.keys(FONT.weights)
  .filter(isFontWeightName)
  .map((weight) => ({
    weight,
    source: `files/${fontSlug}-latin-${FONT.weights[weight]}-normal.woff2`,
    gameFile: `${fontSlug}_${weight}.woff2`,
  }));

export interface FontCopy {
  /** Path inside the font package. */
  readonly source: string;
  /** Path from the repository root. */
  readonly target: string;
}

/** Files copied from the font package into the game: the fonts and their licence. */
export function fontCopies(): readonly FontCopy[] {
  return [
    ...FONT_FILES.map((file) => ({ source: file.source, target: `${GAME_FONTS_DIR}/${file.gameFile}` })),
    { source: "LICENSE", target: `${GAME_FONTS_DIR}/OFL.txt` },
  ];
}

export interface GeneratedFile {
  /** Path from the repository root. */
  readonly path: string;
  readonly contents: string;
}

/** Every generated text file, with its contents. */
export function generatedFiles(): readonly GeneratedFile[] {
  return [
    { path: TOKENS_CSS_PATH, contents: renderTokensCss() },
    { path: THEME_CSS_PATH, contents: renderThemeCss() },
    { path: FONTS_CSS_PATH, contents: renderFontsCss() },
    { path: BRAND_JSON_PATH, contents: renderBrandJson() },
  ];
}

/** `capRed` to `cap-red`. */
export function kebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** `capRed` to `cap_red`. */
export function snakeCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

const rem = (pixels: number) => `${pixels / 16}rem`;
const px = (pixels: number) => (pixels === 0 ? "0" : `${pixels}px`);
const cssShadow = (shadow: Shadow) =>
  `${px(shadow.offsetX)} ${px(shadow.offsetY)} ${px(shadow.blur)} 0 ${shadow.color}`;

/** The CSS font stack: the brand font, then rounded system fonts. */
export function fontStack(): string {
  return [`"${FONT.family}"`, ...FONT.fallbacks].join(", ");
}

/**
 * The brand font's `@font-face` rules, straight from its npm package, so a site that imports this
 * file serves the same font files the game ships and needs no network to build.
 */
export function renderFontsCss(): string {
  const imports = Object.values(FONT.weights).map((weight) => `@import "${FONT.package}/${weight}.css";`);
  return `${CSS_HEADER}\n${imports.join("\n")}\n`;
}

/** `:root` custom properties, prefixed `--bb-`, for any CSS. */
export function renderTokensCss(): string {
  const lines: string[] = [];
  const section = (title: string) => lines.push(`${lines.length === 0 ? "" : "\n"}  /* ${title} */`);
  const variable = (name: string, value: string | number) => lines.push(`  --bb-${name}: ${value};`);

  section("Palette: raw colours sampled from the sprites. Prefer the colour roles below.");
  for (const [name, value] of Object.entries(PALETTE)) {
    variable(`palette-${kebabCase(name)}`, value);
  }
  section("Colour roles");
  for (const [name, value] of Object.entries(COLORS)) {
    variable(`color-${kebabCase(name)}`, value);
  }
  section("Keys and doors 1-9: the colour, and the colour of the number drawn on it");
  for (const key of KEYS) {
    variable(`key-${key.number}`, key.color);
    variable(`key-${key.number}-number`, keyNumberColor(key));
  }
  section("Font");
  variable("font-family", fontStack());
  for (const [name, weight] of Object.entries(FONT.weights)) {
    variable(`font-weight-${name}`, weight);
  }
  section("Font sizes and line heights");
  for (const [name, { size, lineHeight }] of Object.entries(FONT_SIZES)) {
    variable(`text-${name}`, rem(size));
    variable(`text-${name}-line-height`, rem(lineHeight));
  }
  section("Corner radii");
  for (const [name, radius] of Object.entries(RADII)) {
    variable(`radius-${name}`, px(radius));
  }
  section("Spacing unit: Tailwind's p-4 is four units");
  variable("space-unit", rem(SPACING.unit));
  section("Border widths");
  for (const [name, width] of Object.entries(BORDERS)) {
    variable(`border-${name}`, px(width));
  }
  section("Hard drop shadows");
  for (const [name, shadow] of Object.entries(SHADOWS)) {
    variable(`shadow-${name}`, cssShadow(shadow));
  }
  return `${CSS_HEADER}\n:root {\n${lines.join("\n")}\n}\n`;
}

/**
 * A Tailwind CSS v4 theme that exposes the `--bb-` variables as utilities (`bg-primary`,
 * `text-key-1`, `text-lg`, `rounded-md`, `shadow-md`, `border-thick`, `border-b-thick`).
 * Tailwind's default colours, sizes, radii and shadows are cleared, so a component can only use a
 * brand token.
 */
export function renderThemeCss(): string {
  const lines: string[] = [];
  const map = (name: string, variable: string) => lines.push(`  --${name}: var(--bb-${variable});`);

  lines.push("  --color-*: initial;", "  --text-*: initial;", "  --radius-*: initial;", "  --shadow-*: initial;");
  map("font-sans", "font-family");
  map("font-display", "font-family");
  for (const name of Object.keys(PALETTE)) {
    map(`color-${kebabCase(name)}`, `palette-${kebabCase(name)}`);
  }
  for (const name of Object.keys(COLORS)) {
    map(`color-${kebabCase(name)}`, `color-${kebabCase(name)}`);
  }
  for (const key of KEYS) {
    map(`color-key-${key.number}`, `key-${key.number}`);
    map(`color-key-${key.number}-number`, `key-${key.number}-number`);
  }
  for (const name of Object.keys(FONT_SIZES)) {
    map(`text-${name}`, `text-${name}`);
    map(`text-${name}--line-height`, `text-${name}-line-height`);
  }
  for (const name of Object.keys(RADII)) {
    map(`radius-${name}`, `radius-${name}`);
  }
  map("spacing", "space-unit");
  for (const name of Object.keys(BORDERS)) {
    map(`border-width-${name}`, `border-${name}`);
  }
  for (const name of Object.keys(SHADOWS)) {
    map(`shadow-${name}`, `shadow-${name}`);
  }
  return `${CSS_HEADER}\n/* Tailwind CSS v4 theme over the variables in tokens.css; import both. */\n@theme inline {\n${lines.join("\n")}\n}\n`;
}

/** A flat map for the game: dotted keys, string and number values. */
export type GodotBrand = Readonly<Record<string, string | number>>;

/** What `apps/blockbro/data/brand.json` holds. Keys starting with `_` are comments. */
export function godotBrand(): GodotBrand {
  const entries: [string, string | number][] = [
    ["_generated", `From packages/brand/src/tokens.ts by \`${REGENERATE}\`. Do not edit.`],
    [
      "_units",
      "Colours are #rrggbb. Sizes are pixels at the 1280x720 base resolution. Fonts are res:// paths. Shapes are listed in packages/brand/src/tokens.ts (KEY_SHAPES).",
    ],
  ];
  for (const [name, value] of Object.entries(PALETTE)) {
    entries.push([`palette.${snakeCase(name)}`, value]);
  }
  for (const [name, value] of Object.entries(COLORS)) {
    entries.push([`color.${snakeCase(name)}`, value]);
  }
  entries.push(["key.count", KEYS.length]);
  for (const key of KEYS) {
    entries.push(
      [`key.${key.number}.color`, key.color],
      [`key.${key.number}.number_color`, keyNumberColor(key)],
      [`key.${key.number}.shape`, key.shape],
      [`key.${key.number}.name`, key.name],
    );
  }
  entries.push(["font.family", FONT.family]);
  for (const file of FONT_FILES) {
    entries.push([`font.${file.weight}`, `res://assets/fonts/${file.gameFile}`]);
  }
  for (const [name, { size }] of Object.entries(FONT_SIZES)) {
    entries.push([`font_size.${name}`, size]);
  }
  for (const [name, radius] of Object.entries(RADII)) {
    entries.push([`radius.${name}`, radius]);
  }
  for (const step of SPACING.steps) {
    entries.push([`space.${step}`, step * SPACING.unit]);
  }
  for (const [name, width] of Object.entries(BORDERS)) {
    entries.push([`border.${name}`, width]);
  }
  for (const [name, shadow] of Object.entries(SHADOWS)) {
    entries.push(
      [`shadow.${name}.color`, shadow.color],
      [`shadow.${name}.offset_x`, shadow.offsetX],
      [`shadow.${name}.offset_y`, shadow.offsetY],
      [`shadow.${name}.blur`, shadow.blur],
    );
  }
  return Object.fromEntries(entries);
}

export function renderBrandJson(): string {
  return `${JSON.stringify(godotBrand(), null, 2)}\n`;
}
