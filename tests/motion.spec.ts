import { test, expect } from "@playwright/test";

/* Motion safety checks: content is never left hidden, and nothing is armed
   when it should not be. See CLAUDE.md → Accessibility. */

test.describe("JavaScript off", () => {
  test.use({ javaScriptEnabled: false });
  test("every section is visible", async ({ page }) => {
    await page.goto("/services/");
    const hidden = await page.locator("main [data-section] > .section__content")
      .evaluateAll(els => els.filter(el => getComputedStyle(el).opacity !== "1").length);
    expect(hidden).toBe(0);
  });
});

test.describe("JavaScript off: images", () => {
  test.use({ javaScriptEnabled: false });
  test("every photo is visible", async ({ page }) => {
    await page.goto("/work/");
    const hidden = await page.locator("main img[data-fade]")
      .evaluateAll(els => els.filter(el => getComputedStyle(el).opacity !== "1").length);
    expect(hidden).toBe(0);
  });
});

test.describe("Reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("motion is not armed", async ({ page }) => {
    await page.goto("/services/");
    await expect(page.locator("html")).not.toHaveClass(/motion-ready/);
  });
});

test("a section below the fold starts hidden and shows after scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/services/");
  await expect(page.locator("html")).toHaveClass(/motion-ready/);
  const last = page.locator("main [data-section]").last();
  const content = last.locator("> .section__content");
  await expect(content).toHaveCSS("opacity", "0");
  await last.scrollIntoViewIfNeeded();
  await expect(content).toHaveCSS("opacity", "1");
});

test("print shows sections below the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/services/");
  await page.emulateMedia({ media: "print" });
  const content = page.locator("main [data-section]").last().locator("> .section__content");
  await expect(content).toHaveCSS("opacity", "1");
});

test("the component gallery does not arm motion", async ({ page }) => {
  await page.goto("/components/");
  await expect(page.locator("html")).not.toHaveClass(/motion-ready/);
});

const lazyPhoto = "main img[data-fade][loading=lazy][src*='/assets/img/work/anz-gomoney']";

/* Opens /work/ with the request for one lazy photo held back, scrolls it near
   the viewport so the browser asks for it, and returns the held request. */
async function holdLazyPhoto(page: import("@playwright/test").Page) {
  let heldRoute!: import("@playwright/test").Route;
  const requested = new Promise<void>(resolve => {
    page.route("**/assets/img/work/anz-gomoney*", route => { heldRoute = route; resolve(); });
  });
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/work/");
  await expect(page.locator("html")).toHaveClass(/motion-ready/);
  const img = page.locator(lazyPhoto).first();
  await img.evaluate(el => el.scrollIntoView({ block: "center" }));
  await requested;
  return { img, route: () => heldRoute };
}

test("a lazy photo is hidden while loading, then fades in to opacity 1", async ({ page }) => {
  const { img, route } = await holdLazyPhoto(page);
  await expect(img).toHaveCSS("opacity", "0");
  await expect(img).not.toHaveClass(/is-loaded/);
  await route().continue();
  await expect(img).toHaveClass(/is-loaded/);
  await expect(img).toHaveCSS("opacity", "1");
});

test("a photo that fails to load still shows", async ({ page }) => {
  const { img, route } = await holdLazyPhoto(page);
  await expect(img).toHaveCSS("opacity", "0");
  await route().fulfill({ status: 404, body: "" });
  await expect(img).toHaveClass(/is-loaded/);
  await expect(img).toHaveCSS("opacity", "1");
});

test.describe("Home videos: reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("every video is paused", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(500);
    const playing = await page.locator("main video")
      .evaluateAll(els => els.filter(v => !(v as HTMLVideoElement).paused).length);
    expect(playing).toBe(0);
  });
  test("the feature video stays paused when scrolled into view", async ({ page }) => {
    await page.goto("/");
    const feature = page.locator("main video.home-feature");
    await feature.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    expect(await feature.evaluate(v => (v as HTMLVideoElement).paused)).toBe(true);
  });
});

test("Home videos follow the reduced motion setting live", async ({ page }) => {
  const paused = () => page.locator("main .hero__photo")
    .evaluateAll(els => els.map(v => (v as HTMLVideoElement).paused));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect.poll(paused).toEqual([false, false, false]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(paused).toEqual([true, true, true]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(paused).toEqual([false, false, false]);
});

test("Home videos are decorative, muted, looping and have a poster", async ({ page }) => {
  await page.goto("/");
  const videos = page.locator("main video");
  expect(await videos.count()).toBe(4);
  for (const attr of ["autoplay", "muted", "loop", "playsinline", "poster"]) {
    await expect(page.locator(`main video:not([${attr}])`)).toHaveCount(0);
  }
  await expect(page.locator('main video:not([preload="metadata"])')).toHaveCount(0);
  await expect(page.locator('main video:not([aria-hidden="true"])')).toHaveCount(0);
});

/* Page header photos (Header on About/Services, Profile on leader pages):
   grey frame from first paint at the photo's final size, then a fast
   opacity-only fade. */
for (const { path, photo } of [
  { path: "/about-us/", photo: "**/assets/img/about/studio-about.webp" },
  { path: "/andy-brown/", photo: "**/assets/img/leadership/andy-brown.webp" },
]) {
  test(`${path} header photo: grey frame holds its size, then the photo fades in fast`, async ({ page }) => {
    let held!: import("@playwright/test").Route;
    const requested = new Promise<void>(resolve => {
      page.route(photo, route => { held = route; resolve(); });
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await requested;
    const img = page.locator('main img[data-fade="fast"]').first();
    const frame = img.locator("xpath=..");
    await expect(img).toHaveCSS("opacity", "0");
    await expect(frame).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(img).toHaveCSS("transition-property", "opacity");
    await expect(img).toHaveCSS("transition-duration", "0.15s");
    /* Layout box (offset*), which the section's reveal transform does not move */
    const box = (el: Element) => { const e = el as HTMLElement; return [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]; };
    const before = await frame.evaluate(box);
    await held.continue();
    await expect(img).toHaveClass(/is-loaded/);
    await expect(img).toHaveCSS("opacity", "1");
    expect(await frame.evaluate(box)).toEqual(before);
    const [, , w, h] = before;
    expect((await img.evaluate(box)).slice(2)).toEqual([w, h]);
  });
}
