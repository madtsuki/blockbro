import { describe, expect, it } from "vitest";
import { apiRewrites, gameHeaders } from "./routes";

describe("gameHeaders", () => {
  it("makes browsers revalidate every file of the game", () => {
    expect(gameHeaders()).toEqual([
      { source: "/play/:path+", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ]);
  });
});

describe("apiRewrites", () => {
  it("adds nothing without a server URL", () => {
    expect(apiRewrites(undefined)).toEqual([]);
    expect(apiRewrites("")).toEqual([]);
    expect(apiRewrites("  ")).toEqual([]);
  });

  it("forwards /api/* to the server", () => {
    expect(apiRewrites("https://server.example.com")).toEqual([
      { source: "/api/:path*", destination: "https://server.example.com/:path*" },
    ]);
  });

  it("keeps a path prefix and drops trailing slashes", () => {
    expect(apiRewrites("https://server.example.com/api/")).toEqual([
      { source: "/api/:path*", destination: "https://server.example.com/api/:path*" },
    ]);
  });

  it("refuses anything that is not a plain http(s) URL", () => {
    expect(() => apiRewrites("server.example.com")).toThrow(/not a URL/);
    expect(() => apiRewrites("ftp://server.example.com")).toThrow(/http\(s\)/);
    expect(() => apiRewrites("https://server.example.com/?key=1")).toThrow(/query/);
  });
});
