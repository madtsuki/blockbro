import { randomInt } from "node:crypto";
import { displayNameSchema } from "@blockbro/contracts";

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

function drawName(): string {
  const first = randomInt(NAME_WORDS.length);
  const second = (first + 1 + randomInt(NAME_WORDS.length - 1)) % NAME_WORDS.length;
  const number = String(randomInt(10_000)).padStart(3, "0");
  return `${NAME_WORDS[first] ?? ""}${NAME_WORDS[second] ?? ""}${number}`;
}
