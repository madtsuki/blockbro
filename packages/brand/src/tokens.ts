/**
 * BlockBro's design tokens: the single source for the website (CSS variables) and the game
 * (apps/blockbro/data/brand.json, read at runtime to build its UI Theme). Edit them here, then
 * run `pnpm --filter @blockbro/brand generate`; a test fails while the generated files are stale.
 *
 * Sizes are pixels. The website turns font sizes and spacing into rem so they follow the
 * browser's text size; the game uses pixels at its 1280x720 base resolution.
 */

import { AA_NON_TEXT, AA_TEXT, type HexColor, mostReadableOn } from "./color.ts";

/**
 * Raw colours, sampled from our own character, key, door and crate sprites and the store icon,
 * then lifted or deepened where text has to read on them. Components use `COLORS`, not these.
 */
export const PALETTE = {
  /** The sprites' outlines: a warm near-black. Text and borders. */
  ink: "#1c1210",
  /** Hair and boot browns. Quiet text. */
  cocoa: "#5b4033",
  /** BlockBro's skin tone, lightened. The page. */
  cream: "#fff6e8",
  /** Cards and panels. */
  paper: "#fffdf9",
  /** BlockBro's skin tone. Muted panels. */
  sand: "#f4dfbf",
  /** BlockBro's cap, brightened. The main action. */
  capRed: "#c8231b",
  /** BlockBro's cap in shadow. Pressed buttons. */
  capShadow: "#850000",
  /** The crate's and the door's wood. */
  wood: "#9a5a32",
  /** The crate's dark planks. */
  woodDark: "#4b260f",
  /** The brick wall behind the logo on the store icon. Dark bands. */
  brick: "#3b1c16",
  /** The door knob. Highlights. */
  gold: "#f2c14e",
  /** A clear daytime sky. */
  sky: "#8fd3f4",
  /** The propeller cap's blue, lifted. Links and focus rings. */
  cobalt: "#1f5fbf",
  /** The green shirt, deepened. Success. */
  leaf: "#2f7d3a",
  /** Errors. */
  alarm: "#9b1c13",
  /** Error panels. */
  alarmWash: "#fde4de",
  /** Quiet text on brick. */
  dusk: "#e2c9b0",
} as const satisfies Record<string, HexColor>;

/**
 * What each colour is for. The names follow shadcn/ui's (`background`, `primary`,
 * `mutedForeground`, ...) so the website's components use them directly; the game's Theme
 * maps the same roles onto its controls. `*Foreground` is the text drawn on that colour.
 */
export const COLORS = {
  background: PALETTE.cream,
  foreground: PALETTE.ink,
  card: PALETTE.paper,
  cardForeground: PALETTE.ink,
  popover: PALETTE.paper,
  popoverForeground: PALETTE.ink,
  muted: PALETTE.sand,
  mutedForeground: PALETTE.cocoa,
  primary: PALETTE.capRed,
  primaryForeground: PALETTE.paper,
  primaryPressed: PALETTE.capShadow,
  secondary: PALETTE.gold,
  secondaryForeground: PALETTE.ink,
  accent: PALETTE.sky,
  accentForeground: PALETTE.ink,
  destructive: PALETTE.alarm,
  destructiveForeground: PALETTE.paper,
  destructiveSurface: PALETTE.alarmWash,
  success: PALETTE.leaf,
  successForeground: PALETTE.paper,
  link: PALETTE.cobalt,
  border: PALETTE.ink,
  input: PALETTE.ink,
  ring: PALETTE.cobalt,
  night: PALETTE.brick,
  nightForeground: PALETTE.cream,
  nightMuted: PALETTE.dusk,
  nightRing: PALETTE.gold,
} as const satisfies Record<string, HexColor>;

export type ColorRole = keyof typeof COLORS;

export interface ContrastRule {
  readonly foreground: ColorRole;
  readonly background: ColorRole;
  readonly minimum: number;
}

/** Every pairing the website and the game draw, with its WCAG AA minimum. A test enforces them. */
export const CONTRAST_RULES = [
  { foreground: "foreground", background: "background", minimum: AA_TEXT },
  { foreground: "foreground", background: "muted", minimum: AA_TEXT },
  { foreground: "foreground", background: "accent", minimum: AA_TEXT },
  { foreground: "cardForeground", background: "card", minimum: AA_TEXT },
  { foreground: "popoverForeground", background: "popover", minimum: AA_TEXT },
  { foreground: "mutedForeground", background: "background", minimum: AA_TEXT },
  { foreground: "mutedForeground", background: "card", minimum: AA_TEXT },
  { foreground: "mutedForeground", background: "muted", minimum: AA_TEXT },
  { foreground: "primaryForeground", background: "primary", minimum: AA_TEXT },
  { foreground: "primaryForeground", background: "primaryPressed", minimum: AA_TEXT },
  { foreground: "secondaryForeground", background: "secondary", minimum: AA_TEXT },
  { foreground: "accentForeground", background: "accent", minimum: AA_TEXT },
  { foreground: "destructive", background: "destructiveSurface", minimum: AA_TEXT },
  { foreground: "foreground", background: "destructiveSurface", minimum: AA_TEXT },
  { foreground: "destructiveForeground", background: "destructive", minimum: AA_TEXT },
  { foreground: "successForeground", background: "success", minimum: AA_TEXT },
  { foreground: "link", background: "background", minimum: AA_TEXT },
  { foreground: "link", background: "card", minimum: AA_TEXT },
  { foreground: "link", background: "muted", minimum: AA_TEXT },
  { foreground: "nightForeground", background: "night", minimum: AA_TEXT },
  { foreground: "nightMuted", background: "night", minimum: AA_TEXT },
  { foreground: "border", background: "background", minimum: AA_NON_TEXT },
  { foreground: "border", background: "card", minimum: AA_NON_TEXT },
  { foreground: "ring", background: "background", minimum: AA_NON_TEXT },
  { foreground: "ring", background: "card", minimum: AA_NON_TEXT },
  { foreground: "ring", background: "accent", minimum: AA_NON_TEXT },
  { foreground: "nightRing", background: "night", minimum: AA_NON_TEXT },
] as const satisfies readonly ContrastRule[];

/** Shapes drawn on keys and doors, so a key never depends on its colour (GDD §9b). */
export const KEY_SHAPES = [
  "circle",
  "triangle",
  "square",
  "diamond",
  "star",
  "heart",
  "plus",
  "crescent",
  "drop",
] as const;
export type KeyShape = (typeof KEY_SHAPES)[number];

export interface KeyStyle {
  /** The key number a door lists. */
  readonly number: number;
  /** The colour's name, for screen readers and options menus. */
  readonly name: string;
  readonly color: HexColor;
  readonly shape: KeyShape;
}

/**
 * Key and door colours for key numbers 1 to 9: the Okabe-Ito palette (Okabe and Ito, "Color
 * Universal Design", 2008) plus charcoal and white. The first three, which most levels use,
 * are the three that stay furthest apart for every kind of colour vision. Every key also carries
 * its number and a shape. The colour of the number comes from `keyNumberColor`.
 */
export const KEYS = [
  { number: 1, name: "vermilion", color: "#d55e00", shape: "circle" },
  { number: 2, name: "blue", color: "#0072b2", shape: "triangle" },
  { number: 3, name: "yellow", color: "#f0e442", shape: "square" },
  { number: 4, name: "green", color: "#009e73", shape: "diamond" },
  { number: 5, name: "sky blue", color: "#56b4e9", shape: "star" },
  { number: 6, name: "orange", color: "#e69f00", shape: "heart" },
  { number: 7, name: "pink", color: "#cc79a7", shape: "plus" },
  { number: 8, name: "charcoal", color: "#3d3d3d", shape: "crescent" },
  { number: 9, name: "white", color: "#f2f2f2", shape: "drop" },
] as const satisfies readonly KeyStyle[];

/** Smallest CIEDE2000 difference allowed between two key colours, for every colour vision. */
export const KEY_COLOR_MIN_DIFFERENCE = 10;

/** The colour a key's number is drawn in: ink or paper, whichever reads better on the key. */
export function keyNumberColor(key: KeyStyle): HexColor {
  return mostReadableOn(key.color, [PALETTE.ink, PALETTE.paper]);
}

/**
 * The display and UI font: Fredoka, under the SIL Open Font License 1.1, from the
 * `@fontsource/fredoka` npm package. Rounded, heavy strokes that match the sprites' thick
 * outlines, and clear digits for times and key numbers.
 */
export const FONT = {
  family: "Fredoka",
  fallbacks: ["ui-rounded", '"Arial Rounded MT Bold"', "system-ui", "sans-serif"],
  package: "@fontsource/fredoka",
  weights: { regular: 400, semibold: 600, bold: 700 },
} as const;

export type FontWeightName = keyof typeof FONT.weights;

/** Font size and line height, in pixels. Names match Tailwind's so `text-lg` means ours. */
export const FONT_SIZES = {
  xs: { size: 12, lineHeight: 16 },
  sm: { size: 14, lineHeight: 20 },
  base: { size: 16, lineHeight: 24 },
  lg: { size: 20, lineHeight: 28 },
  xl: { size: 24, lineHeight: 32 },
  "2xl": { size: 32, lineHeight: 40 },
  "3xl": { size: 40, lineHeight: 48 },
  "4xl": { size: 56, lineHeight: 60 },
  "5xl": { size: 72, lineHeight: 76 },
} as const satisfies Record<string, { readonly size: number; readonly lineHeight: number }>;

/** Corner radii in pixels. Chunky blocks have soft corners. */
export const RADII = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
} as const satisfies Record<string, number>;

/** Spacing: steps of a 4 px unit, the same grid as Tailwind's (`p-4` is 16 px). */
export const SPACING = {
  unit: 4,
  steps: [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24],
} as const;

/** Border widths in pixels. `thick` matches the sprites' outlines. */
export const BORDERS = {
  thin: 2,
  thick: 3,
  chunky: 4,
} as const satisfies Record<string, number>;

export interface Shadow {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly blur: number;
  readonly color: HexColor;
}

/** Hard drop shadows, like the underside of a block. Pressed things lose theirs. */
export const SHADOWS = {
  sm: { offsetX: 0, offsetY: 2, blur: 0, color: PALETTE.ink },
  md: { offsetX: 0, offsetY: 4, blur: 0, color: PALETTE.ink },
  lg: { offsetX: 0, offsetY: 6, blur: 0, color: PALETTE.ink },
  xl: { offsetX: 0, offsetY: 8, blur: 0, color: PALETTE.ink },
} as const satisfies Record<string, Shadow>;
