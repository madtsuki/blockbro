import { breatheIn } from "./pixel-art";

// Placeholder pixel drawings (colours in lib/pixel-art.ts). They replace our sprites on the site
// until the art's licence is decided (docs/MIGRATION.md D3); keep them simple and obviously ours.

/** BlockBro: a block with a red cap, a face looking right, a red shirt and blue trousers. */
const BLOCKBRO_STANDING = [
  "....kkkkkkkk....",
  "...krrrrrrrrk...",
  "..krrcrrrrrrrk..",
  "..krrrrrrrrrrkkk",
  "..kRRRRRRRRRRRRk",
  "..kkkkkkkkkkkkk.",
  "..kssssssssssk..",
  "..kssssskssksk..",
  "..kssssskssksk..",
  "..kssssssssssk..",
  "..ksssssskkksk..",
  "..kssssssssssk..",
  ".kkkkkkkkkkkkkk.",
  "kskrrrrrrrrrrksk",
  "kskrcrrrrrrrrksk",
  ".kkrrrrrrrrrrkk.",
  "..kbbbbbbbbbbk..",
  "..kbbbbkkbbbbk..",
  ".kWWWWWkkWWWWWk.",
  ".kkkkkk..kkkkkk.",
] as const;

/** BlockBro's idle loop: standing, then breathing in (the legs stay put). */
export const BLOCKBRO_IDLE = [BLOCKBRO_STANDING, breatheIn(BLOCKBRO_STANDING, 4)] as const;

/** A wooden crate with a diagonal brace. */
export const CRATE = [
  "kkkkkkkkkkkkkkkk",
  "kwwwwwwwwwwwwwwk",
  "kwkkkkkkkkkkkkwk",
  "kwkWWWWWWWkwwkwk",
  "kwkWWWWWWkwwwkwk",
  "kwkWWWWWkwwwkkwk",
  "kwkkkkkkwwwkkkwk",
  "kwkWWWkwwwkWWkwk",
  "kwkWWkwwwkWWWkwk",
  "kwkkkwwwkkkkkkwk",
  "kwkkwwwkWWWWWkwk",
  "kwkwwwkWWWWWWkwk",
  "kwkwwkWWWWWWWkwk",
  "kwkkkkkkkkkkkkwk",
  "kwwwwwwwwwwwwwwk",
  "kkkkkkkkkkkkkkkk",
] as const;

/** A gold key: a ring, a shaft and two teeth. */
export const KEY = [
  "..kkkk..........",
  ".kcgggk.........",
  "kggkkggkkkkkkkkk",
  "kgk..kgggggggggk",
  "kgk..kgggggggggk",
  "kggkkggkkkggkggk",
  ".kggggk..kggkggk",
  "..kkkk...kkkkkkk",
] as const;

/** A closed wooden door in its frame, with two panels and a gold knob. */
export const DOOR_CLOSED = [
  "kkkkkkkkkkkk",
  "kWWWWWWWWWWk",
  "kWkkkkkkkkWk",
  "kWkwwwwwwkWk",
  "kWkwWWWWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWWWWwkWk",
  "kWkwwwwgwkWk",
  "kWkwwwwwwkWk",
  "kWkwWWWWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWwwWwkWk",
  "kWkwWWWWwkWk",
  "kWkwwwwwwkWk",
  "kkkkkkkkkkkk",
] as const;

/** A cream cloud, drawn without an outline so it sits back in the sky. */
export const CLOUD = [
  "........cccc..........",
  "......cccccccc........",
  "....cccccccccccc.ccc..",
  "...cccccccccccccccccc.",
  ".cccccccccccccccccccc.",
  "cccccccccccccccccccccc",
  ".cccccccccccccccccccc.",
] as const;

/** A gold glint, for things worth having. */
export const SPARKLE = [
  "..g..",
  "..g..",
  "ggcgg",
  "..g..",
  "..g..",
] as const;
