import { test, expect } from "@playwright/test";
import { settle } from "./helpers";

/* About → Our wider team on an iPhone (WebKit, iPhone 13 emulation with touch; see the
   webkit-iphone project in playwright.config.ts). Simon reported that rows didn't open on tap.
   A tap on a row's header must open it, and it must still be open a moment later (a row that
   opens and closes again would look like "nothing happens"). The element under the finger is
   logged, so a layer sitting over the rows shows up in the report. */
for (const width of [320, 375]) {
  test(`a tap opens a Wider Team row and it stays open (${width})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/about-us/");
    await settle(page);
    for (const i of [0, 1, 7]) {
      const row = page.locator(".wider .member").nth(i);
      const header = row.locator(".member__header");
      await header.scrollIntoViewIfNeeded();
      const box = (await header.boundingBox())!;
      const x = box.x + Math.min(40, box.width / 2), y = box.y + box.height / 2;
      const hit = await page.evaluate(([px, py]) => {
        const el = document.elementFromPoint(px, py);
        return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}` : "nothing";
      }, [x, y]);
      info.annotations.push({ type: `row ${i + 1} at ${width}`, description: `under the finger: ${hit}` });
      await page.touchscreen.tap(x, y);
      await expect(row, `row ${i + 1} opens on tap (under the finger: ${hit})`).toHaveJSProperty("open", true);
      await page.waitForTimeout(500);
      await expect(row, `row ${i + 1} is still open 500ms later`).toHaveJSProperty("open", true);
    }
  });
}
