import { test, expect, type Page } from "@playwright/test";
import { settle } from "./helpers";

/* Home hero logo tiles in Safari (WebKit, iPhone emulation; see the webkit-iphone project in
   playwright.config.ts). WebKit paints a <video>, even showing only its poster, in its own layer;
   without the card's isolation and the tile's z-index (styles/components/hero.css) the video painted over the
   tile's background and only the Kia mark (masked, so also its own layer) showed. Each tile's
   corner, which no logo covers, must show the tile's colour in both themes. */

/** RGB of the screen pixel at (x, y) CSS px, read from a real screenshot (what was painted). */
async function pixel(page: Page, x: number, y: number) {
  const png = (await page.screenshot({ clip: { x, y, width: 1, height: 1 }, scale: "css" })).toString("base64");
  return page.evaluate(async src => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }, `data:image/png;base64,${png}`);
}

for (const theme of ["dark", "light"] as const) {
  test(`the three hero logo tiles are painted (${theme})`, async ({ page }) => {
    await page.addInitScript(t => { try { localStorage.setItem("dc-theme", t); } catch {} }, theme);
    await page.goto("/");
    await settle(page);
    const tiles = page.locator("main .hero__logo");
    await expect(tiles).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const tile = tiles.nth(i);
      await tile.scrollIntoViewIfNeeded();
      // Kia: the tile's own background (flips with the theme). Tencent, ANZ: the SVG's full-tile rect, the same colour as its tile.
      const expected = await tile.evaluate(el => {
        const m = getComputedStyle(el).backgroundColor.match(/\d+(\.\d+)?/g)!.map(Number);
        return m.slice(0, 3);
      });
      const box = (await tile.boundingBox())!;
      const got = await pixel(page, Math.round(box.x + 3), Math.round(box.y + 3));
      for (let c = 0; c < 3; c++) expect(Math.abs(got[c] - expected[c]), `tile ${i + 1} (${theme}): got rgb(${got}), want rgb(${expected})`).toBeLessThanOrEqual(6);
    }
  });
}
