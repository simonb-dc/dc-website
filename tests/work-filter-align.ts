import { test, expect } from "@playwright/test";
import { settle } from "./helpers";

/* Figma's Filter is centred at 1280, 640 and 320 (changed 10 Dec): every row of
   tags, wrapped rows included, has the same space on its left and its right. Shared by the Chromium test
   (work-filter.spec.ts) and the iPhone WebKit test (work-filter.webkit.spec.ts). */
export function filterCentred() {
  for (const width of [320, 375, 640, 1280]) {
    test(`Work filter rows are centred (${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/work/");
      await settle(page);
      const m = await page.evaluate(() => {
        const content = document.querySelector("[data-work-filter] .section__content")!.getBoundingClientRect();
        const tags = [...document.querySelectorAll("[data-work-filter] .work-filter__row > .tag")].map(t => t.getBoundingClientRect());
        const rows = new Map<number, { left: number; right: number }>();
        for (const t of tags) {
          const top = Math.round(t.top);
          const r = rows.get(top) ?? { left: Infinity, right: -Infinity };
          rows.set(top, { left: Math.min(r.left, t.left), right: Math.max(r.right, t.right) });
        }
        return { left: content.left, right: content.right, rows: [...rows.values()] };
      });
      expect(m.rows.length, "the filter shows").toBeGreaterThan(0);
      for (const [i, r] of m.rows.entries()) {
        const before = r.left - m.left, after = m.right - r.right;
        expect(Math.abs(before - after), `row ${i + 1} is centred (${before} left, ${after} right)`).toBeLessThanOrEqual(1);
      }
    });
  }
}
