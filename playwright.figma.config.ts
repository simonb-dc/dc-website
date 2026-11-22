import { defineConfig, devices } from "@playwright/test";

/* Figma match check: compares the built site with the Figma design file.
   Needs FIGMA_TOKEN. Run with `npm run test:figma` after `npm run build`.
   See CLAUDE.md → Layout rules → Automatic checks. */
export default defineConfig({
  testDir: "tests/figma",
  globalSetup: "./tests/figma/global-setup.ts",
  // Writes figma-report/summary.md from every test's results, pass or fail.
  globalTeardown: "./tests/figma/report.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:4321",
  },
  webServer: {
    command: "npm run preview -- --port 4321 --ignore-lock",
    url: "http://localhost:4321/services/",
    reuseExistingServer: !process.env.CI,
  },
});
