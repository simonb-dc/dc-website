import type { Page } from "@playwright/test";

/* Load every lazy image and wait for fonts, so full-page measurements and
   screenshots see the finished page. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    document.querySelectorAll<HTMLImageElement>("img[loading=lazy]").forEach(img => { img.loading = "eager"; });
    await Promise.all([...document.images].map(img =>
      img.complete ? null : new Promise(done => { img.onload = img.onerror = done; })));
    await document.fonts.ready;
  });
}
