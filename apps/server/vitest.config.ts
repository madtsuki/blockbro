import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // Tests that touch the database start a PGlite (Postgres in WebAssembly) per file.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
