import { test, expect } from "@playwright/test";
import { settle } from "./helpers";

/* Figma's Filter is left-aligned at 1280, 640 and 320 (changed 2 Dec): every
   row of tags starts at the content's left edge. Shared by the Chromium test
   (work-filter.spec.ts) and the iPhone WebKit test (work-filter.webkit.spec.ts). */
export function filterLeftAligned() {
  for (const width of [320, 375, 640, 1280]) {
    test(`Work filter rows start at the left edge (${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/work/");
      await settle(page);
      const m = await page.evaluate(() => {
        const content = document.querySelector("[data-work-filter] .section__content")!.getBoundingClientRect();
        const tags = [...document.querySelectorAll("[data-work-filter] .work-filter__row > .tag")].map(t => t.getBoundingClientRect());
        const rows = new Map<number, number>();
        for (const t of tags) {
          const top = Math.round(t.top);
          rows.set(top, Math.min(rows.get(top) ?? Infinity, t.left));
        }
        return { left: content.left, rows: [...rows.values()] };
      });
      expect(m.rows.length, "the filter shows").toBeGreaterThan(0);
      for (const [i, x] of m.rows.entries()) {
        expect(Math.abs(x - m.left), `row ${i + 1} starts at the left edge (${x} vs ${m.left})`).toBeLessThanOrEqual(1);
      }
    });
  }
}
