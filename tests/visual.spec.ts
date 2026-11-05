import { test, expect } from "@playwright/test";
import { pages, widths } from "./pages";
import { settle } from "./helpers";

/* Every page at every width, compared with the approved screenshots in
   tests/visual.spec.ts-snapshots/. Fonts render slightly differently on
   each machine, so this only runs in CI (or with VISUAL=1), where the
   approved images were taken. To approve a visual change, add the
   "update screenshots" label to the pull request. */
test.skip(!process.env.CI && !process.env.VISUAL, "Screenshots are compared in CI only");

for (const { name, path } of pages) {
  for (const { width } of widths) {
    test(`${name} at ${width}px looks as approved`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-${width}.png`, { fullPage: true });
    });
  }
}
