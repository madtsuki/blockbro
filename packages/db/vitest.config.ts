import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // PGlite starts a Postgres in WebAssembly per test file.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
