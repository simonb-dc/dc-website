import { test, expect, type Page } from "@playwright/test";

/* Home "What we do" (Figma 192:636, TOUCH BEHAVIOUR, 27 Nov 2026). On screens
   without hover, the "See services" pill shows for the service word nearest
   the vertical centre of the screen, one at a time, fading over Motion 300
   ease-out. Mouse screens keep hover. Script in WhatWeDo.astro, styles in styles/components/what-we-do.css. */

const opacities = (page: Page) => page.locator(".what-we-do__pill-wrap").evaluateAll(els => els.map(e => getComputedStyle(e).opacity));
/** Scroll so the middle of a word's row sits on the vertical centre of the screen */
async function centre(page: Page, key: "design" | "engineer" | "activate") {
  await page.evaluate(k => {
    const row = document.querySelector(`.what-we-do__pill--${k}`)!.closest(".what-we-do__item")!;
    const r = row.getBoundingClientRect();
    window.scrollBy({ top: r.top + r.height / 2 - window.innerHeight / 2, behavior: "instant" });
  }, key);
}

test.describe("touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the pill shows for the word nearest the centre of the screen, one at a time", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches), "touch emulation gives (hover: none)").toBe(true);
    expect(await page.locator(".what-we-do__pill-wrap").first().evaluate(e => getComputedStyle(e).transitionDuration)).toBe("0.3s");
    await centre(page, "engineer");
    await expect.poll(() => opacities(page)).toEqual(["0", "1", "0"]);
    await centre(page, "design");
    await expect.poll(() => opacities(page)).toEqual(["1", "0", "0"]);
    await centre(page, "activate");
    await expect.poll(() => opacities(page)).toEqual(["0", "0", "1"]);
    await expect(page.locator(".what-we-do__item.is-current")).toHaveCount(1);
  });

  test("with the block above the centre, the last word keeps its pill; below it, the first", async ({ page }) => {
    await page.goto("/");
    // The words well above the centre line: Activate is nearest
    await page.evaluate(() => {
      const list = document.querySelector(".what-we-do__list")!.getBoundingClientRect();
      window.scrollBy({ top: list.bottom - window.innerHeight / 2 + 100, behavior: "instant" });
    });
    await expect.poll(() => opacities(page)).toEqual(["0", "0", "1"]);
    // Jump straight past the words (no row crosses the centre on the way): Design is nearest
    await page.evaluate(() => {
      const list = document.querySelector(".what-we-do__list")!.getBoundingClientRect();
      window.scrollBy({ top: list.top - window.innerHeight / 2 - 100, behavior: "instant" });
    });
    await expect.poll(() => opacities(page)).toEqual(["1", "0", "0"]);
  });

  test("a jump from below the words back up past them (words above the screen to the lower half) moves the pill to the first word", async ({ page }) => {
    await page.goto("/");
    // Scroll down in small steps until the words are above the top of the screen: Activate is nearest
    await page.evaluate(async () => {
      for (let i = 0; i < 100 && document.querySelector(".what-we-do__list")!.getBoundingClientRect().bottom > -50; i++) {
        window.scrollBy({ top: 100, behavior: "instant" });
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
    });
    await expect.poll(() => opacities(page)).toEqual(["0", "0", "1"]);
    // One jump that puts the words in the lower half of the screen: Design is nearest
    await page.evaluate(() => {
      const list = document.querySelector(".what-we-do__list")!.getBoundingClientRect();
      window.scrollBy({ top: list.top - window.innerHeight / 2 - 100, behavior: "instant" });
    });
    await expect.poll(() => opacities(page)).toEqual(["1", "0", "0"]);
  });

  test("hovering a word shows no pill on a touch screen", async ({ page }) => {
    await page.goto("/");
    await centre(page, "design");
    await expect.poll(() => opacities(page)).toEqual(["1", "0", "0"]);
    // Hover is ignored on a touch screen: pointing at Activate (without scrolling) changes nothing
    const box = (await page.locator(".what-we-do__word").nth(2).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    expect(await page.locator(".what-we-do__link").nth(2).evaluate(e => e.matches(":hover"))).toBe(true);
    await page.waitForTimeout(400);
    expect(await opacities(page)).toEqual(["1", "0", "0"]);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the pill still follows the centre, without a fade", async ({ page }) => {
      await page.goto("/");
      expect(await page.locator(".what-we-do__pill-wrap").first().evaluate(e => getComputedStyle(e).transitionDuration)).toBe("0s");
      await centre(page, "engineer");
      await expect.poll(() => opacities(page)).toEqual(["0", "1", "0"]);
    });
  });

  test("the gallery shows its forced states, not the touch behaviour", async ({ page }) => {
    await page.goto("/components/");
    await page.waitForTimeout(300);
    await expect(page.locator(".what-we-do__item.is-current")).toHaveCount(0);
  });
});

test("mouse: hovering a word shows its pill as before; scrolling marks nothing", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(true);
  await centre(page, "engineer");
  await page.waitForTimeout(300);
  await expect(page.locator(".what-we-do__item.is-current")).toHaveCount(0);
  expect(await opacities(page)).toEqual(["0", "0", "0"]);
  expect(await page.locator(".what-we-do__pill-wrap").first().evaluate(e => getComputedStyle(e).transitionDuration)).toBe("0.15s");
  await page.locator(".what-we-do__link").nth(1).hover();
  await expect.poll(() => opacities(page)).toEqual(["0", "1", "0"]);
});
