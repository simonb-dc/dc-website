import { defineConfig, devices } from "@playwright/test";

/* Layout and screenshot tests. They run against the built site (`npm run build`),
   served by `astro preview`. See CLAUDE.md → Layout rules → Automatic checks. */
export default defineConfig({
  testDir: "tests",
  // The Figma match check has its own config (playwright.figma.config.ts) and needs FIGMA_TOKEN.
  testIgnore: "figma/**",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // One approved image per page and width, with no platform suffix: the
  // approved images are always taken in CI's Playwright container.
  snapshotPathTemplate: "{testDir}/{testFilePath}-snapshots/{arg}{ext}",
  expect: {
    // Screenshots are always taken in the same container, so rendering is
    // repeatable and the limit can be tight: 100 pixels is far smaller than a
    // removed word, but absorbs the odd anti-aliased edge. (A percentage of a
    // full page would be thousands of pixels and let small changes through.)
    toHaveScreenshot: { maxDiffPixels: 100, animations: "disabled", caret: "hide" },
  },
  use: {
    baseURL: "http://localhost:4321",
  },
  projects: [
    // A project's testIgnore replaces the top-level one, so figma/** is repeated here.
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: ["figma/**", /\.webkit\.spec\.ts$/] },
    // Safari-only rendering checks (iPhone emulation). Only *.webkit.spec.ts runs here, so no
    // screenshot test shares the snapshot path above. CI's Playwright image includes WebKit.
    { name: "webkit-iphone", use: { ...devices["iPhone 13"] }, testMatch: /\.webkit\.spec\.ts$/ },
  ],
  webServer: {
    command: "npm run preview -- --port 4321 --ignore-lock",
    url: "http://localhost:4321/services/",
    reuseExistingServer: !process.env.CI,
  },
});
