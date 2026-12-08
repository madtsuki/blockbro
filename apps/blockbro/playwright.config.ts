import { defineConfig, devices } from "@playwright/test";

// Browser checks against the web export in export/web/ (pnpm --filter @blockbro/game export:web).
// Headless Chromium has no GPU on CI; SwiftShader gives Godot the WebGL 2 context it needs. Firefox
// and WebKit (iPhones) run the same spike (docs/DECISION.md); pick one with --project.
export default defineConfig({
  testDir: "e2e",
  // Inside export/, which Godot ignores, so failure screenshots are never imported as assets.
  outputDir: "export/test-results",
  timeout: 180_000,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:8060" },
  webServer: {
    command: "node scripts/serve-web.mjs 8060",
    url: "http://127.0.0.1:8060",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
      },
    },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        // Software WebGL on a machine without a GPU.
        launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
