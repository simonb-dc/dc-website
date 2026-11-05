import { defineConfig, devices } from "@playwright/test";

/* Layout and screenshot tests. They run against the built site (`npm run build`),
   served by `astro preview`. See CLAUDE.md → Layout rules → Automatic checks. */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // One approved image per page and width, with no platform suffix: the
  // approved images are always taken in CI's Playwright container.
  snapshotPathTemplate: "{testDir}/{testFilePath}-snapshots/{arg}{ext}",
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled", caret: "hide" },
  },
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
