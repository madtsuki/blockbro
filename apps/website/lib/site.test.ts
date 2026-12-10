import { describe, expect, it } from "vitest";
import { siteUrl } from "./site";

describe("siteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL, with or without a scheme", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://blockbro.example/" }).href).toBe("https://blockbro.example/");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: " blockbro.example ", VERCEL_URL: "x.vercel.app" }).href).toBe(
      "https://blockbro.example/",
    );
  });

  it("uses the production domain only on production deployments", () => {
    const vercel = { VERCEL_PROJECT_PRODUCTION_URL: "blockbro.vercel.app", VERCEL_BRANCH_URL: "branch.vercel.app" };
    expect(siteUrl({ ...vercel, VERCEL_ENV: "production" }).href).toBe("https://blockbro.vercel.app/");
    expect(siteUrl({ ...vercel, VERCEL_ENV: "preview" }).href).toBe("https://branch.vercel.app/");
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_URL: "deploy-abc.vercel.app" }).href).toBe(
      "https://deploy-abc.vercel.app/",
    );
  });

  it("falls back to the dev server when nothing is set or a value is not an address", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://" }).href).toBe("http://localhost:3000/");
  });
});
