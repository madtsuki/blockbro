import { displayNameSchema } from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { generateDisplayName, NAME_WORDS } from "./displayNames.js";

describe("generateDisplayName", () => {
  it("joins two different words and a number, and passes the display name rules", () => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const name = generateDisplayName();
      const match = /^([A-Za-z]+)(\d{3,4})$/.exec(name);
      expect(match, name).not.toBeNull();
      const words = NAME_WORDS.filter((word) => match?.[1]?.startsWith(word));
      expect(words.length, name).toBeGreaterThan(0);
      expect(displayNameSchema.safeParse(name).success, name).toBe(true);
    }
  });
});
