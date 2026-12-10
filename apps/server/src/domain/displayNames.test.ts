import { displayNameSchema } from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { displayNameFrom, generateDisplayName, NAME_WORDS } from "./displayNames.js";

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

describe("displayNameFrom", () => {
  it("keeps the characters display names allow and cuts to length", () => {
    expect(displayNameFrom("Ada Lovelace")).toBe("Ada Lovelace");
    expect(displayNameFrom("  José   Ñandú! ")).toBe("Jose Nandu");
    expect(displayNameFrom("_-Bob-_")).toBe("Bob");
    expect(displayNameFrom("A very long name that goes on and on")).toBe("A very long name tha");
    expect(displayNameFrom("Name ending at cut -x")).toBe("Name ending at cut");
  });

  it("generates a name when nothing usable is left, or the name is reserved or blocked", () => {
    for (const raw of [undefined, "", "✨", "Al", "madtsuki staff", "Admin", "fuckface"]) {
      const name = displayNameFrom(raw);
      expect(name, String(raw)).toMatch(/^[A-Za-z]+\d{3,4}$/);
      expect(displayNameSchema.safeParse(name).success).toBe(true);
    }
  });
});
