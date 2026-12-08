import { describe, expect, it } from "vitest";
import { bearerToken, BearerTokenError } from "./bearer.js";

// Ported from the Unity-era API's src/auth/session.test.ts ("requires a Bearer prefix").

describe("bearerToken", () => {
  it("requires a Bearer prefix", () => {
    expect(bearerToken("Bearer abc.def.ghi")).toBe("abc.def.ghi");
    expect(() => bearerToken("abc.def.ghi")).toThrow(/bearer/i);
  });

  it("refuses a missing header or an empty token", () => {
    expect(() => bearerToken(undefined)).toThrow(BearerTokenError);
    expect(() => bearerToken("Bearer   ")).toThrow(BearerTokenError);
  });
});
