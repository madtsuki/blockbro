import { describe, expect, it } from "vitest";
import { displayNameSchema } from "./displayName.js";
import { formatRecoveryCode, normalizeRecoveryCode } from "./recoveryCode.js";

describe("displayNameSchema", () => {
  it("trims and collapses spaces", () => {
    expect(displayNameSchema.parse("  Block   Stacker ")).toBe("Block Stacker");
    expect(displayNameSchema.parse("PixelNova042")).toBe("PixelNova042");
  });

  it("refuses names that are too short, too long or not plain", () => {
    for (const name of ["ab", "a".repeat(21), "-dash", "émile", "semi;colon", "bang!"]) {
      expect(displayNameSchema.safeParse(name).success, name).toBe(false);
    }
  });

  it("refuses staff-looking names and blocked words, including leetspeak", () => {
    for (const name of ["Admin", "moderator7", "Madtsuki", "sh1t head", "big ass"]) {
      expect(displayNameSchema.safeParse(name).success, name).toBe(false);
    }
    // Whole-word matches only: "class" and "passage" contain "ass".
    expect(displayNameSchema.safeParse("Class Passage").success).toBe(true);
  });
});

describe("recovery codes", () => {
  it("read typed codes forgivingly and format them in groups", () => {
    const canonical = "7K3QMX0V9DPA2RTH6WNB";
    expect(normalizeRecoveryCode("7k3qm-x0v9d-pa2rt-h6wnb")).toBe(canonical);
    expect(normalizeRecoveryCode(" 7K3QM X0V9D PA2RT H6WNB ")).toBe(canonical);
    expect(normalizeRecoveryCode("7K3QM-XOV9D-PA2RT-H6WNB")).toBe(canonical);
    expect(formatRecoveryCode(canonical)).toBe("7K3QM-X0V9D-PA2RT-H6WNB");
  });

  it("refuse the wrong length and letters outside the alphabet", () => {
    expect(normalizeRecoveryCode("7K3QM-X0V9D-PA2RT")).toBeUndefined();
    expect(normalizeRecoveryCode("7K3QM-X0V9D-PA2RT-H6WNU")).toBeUndefined();
  });
});
