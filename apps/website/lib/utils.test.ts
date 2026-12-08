import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a brand border width next to a border colour", () => {
    expect(cn("border-thick border-border")).toBe("border-thick border-border");
    expect(cn("border-b-thick border-border")).toBe("border-b-thick border-border");
  });

  it("lets a later border width replace an earlier one", () => {
    expect(cn("border-thin", "border-thick")).toBe("border-thick");
    expect(cn("border-y-thin", "border-y-chunky")).toBe("border-y-chunky");
  });

  it("lets a later colour replace an earlier one", () => {
    expect(cn("bg-card text-card-foreground", "bg-primary text-primary-foreground")).toBe(
      "bg-primary text-primary-foreground",
    );
  });
});
