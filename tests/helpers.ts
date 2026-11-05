import type { Page } from "@playwright/test";

/* Load every lazy image, wait for each one to be decoded, and wait for fonts,
   so full-page measurements and screenshots see the finished page. Images use
   decoding="async", so "loaded" alone is not enough: Chrome can paint them a
   moment later and two consecutive screenshots then differ. */
export async function settle(page: Page) {
  await page.evaluate(async () => {
    document.querySelectorAll<HTMLImageElement>("img[loading=lazy]").forEach(img => { img.loading = "eager"; });
    await Promise.all([...document.images].map(img =>
      img.complete ? null : new Promise(done => { img.onload = img.onerror = done; })));
    await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
    await document.fonts.ready;
  });
}
