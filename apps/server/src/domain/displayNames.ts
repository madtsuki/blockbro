import { randomInt } from "node:crypto";
import { DISPLAY_NAME_MAX, displayNameSchema } from "@blockbro/contracts";

/**
 * Generated pseudonyms for new players, ported from the Unity-era API's `randomName()`
 * (`api/src/lib.ts`): two different words and a number, like `NovaComet042`. Drawn with a
 * cryptographic generator so names do not hint at the order accounts were made in.
 */
export const NAME_WORDS = [
  "Pixel",
  "Dash",
  "Blast",
  "Rocket",
  "Zap",
  "Ninja",
  "Galaxy",
  "Comet",
  "Aurora",
  "Bolt",
  "Bro",
  "BlockBro",
  "Nova",
  "Spark",
  "Star",
  "Thunder",
] as const;

export function generateDisplayName(): string {
  // Digits read as letters by the word filter can spell one ("Dash1727" -> "dashit"); draw again.
  for (;;) {
    const name = drawName();
    if (displayNameSchema.safeParse(name).success) {
      return name;
    }
  }
}

/**
 * A display name from a name another site holds, such as madtsuki.com's `name` claim: the
 * characters our names allow (accents dropped), cut to length, or a generated pseudonym when what
 * is left is too short, reserved or blocked.
 */
export function displayNameFrom(raw: string | undefined): string {
  if (raw !== undefined) {
    const cleaned = raw
      .normalize("NFKD")
      .replace(/\s+/g, " ")
      .replace(/[^A-Za-z0-9 _-]/g, "")
      .replace(/ +/g, " ")
      .slice(0, DISPLAY_NAME_MAX)
      .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
    const parsed = displayNameSchema.safeParse(cleaned);
    if (parsed.success) {
      return parsed.data;
    }
  }
  return generateDisplayName();
}

function drawName(): string {
  const first = randomInt(NAME_WORDS.length);
  const second = (first + 1 + randomInt(NAME_WORDS.length - 1)) % NAME_WORDS.length;
  const number = String(randomInt(10_000)).padStart(3, "0");
  return `${NAME_WORDS[first] ?? ""}${NAME_WORDS[second] ?? ""}${number}`;
}
