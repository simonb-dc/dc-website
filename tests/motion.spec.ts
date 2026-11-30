import { test, expect, type Page } from "@playwright/test";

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

/* Home videos (Hero cards and the feature band): no src in the HTML; motion.js
   gives each its src and plays it when it scrolls into view, pauses it when it
   leaves, and never loads one below 640 wide, on Save-Data or 2g/3g, or with
   reduced motion. Only requests, src and paused are checked: Playwright's
   Chromium can't decode the H.264 files, so playback time isn't. */
const videoRequests = (page: Page) => {
  const urls: string[] = [];
  page.on("request", r => { if (r.url().includes("/video/")) urls.push(r.url().split("/").pop()!); });
  return urls;
};
async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 200) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 50));
    }
  });
  await page.waitForTimeout(500);
}
const videoState = (page: Page) => page.locator("main video")
  .evaluateAll(els => els.map(v => ({ src: v.getAttribute("src"), paused: (v as HTMLVideoElement).paused })));

test.describe("Home videos: reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("nothing loads or plays, even when scrolled to", async ({ page }) => {
    const urls = videoRequests(page);
    await page.goto("/");
    await scrollThrough(page);
    expect(urls).toEqual([]);
    expect(await videoState(page)).toEqual(Array(4).fill({ src: null, paused: true }));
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

test("Home videos are decorative, muted, looping, have a poster and no src in the HTML", async ({ page }) => {
  await page.goto("/");
  const videos = page.locator("main video");
  expect(await videos.count()).toBe(4);
  for (const attr of ["data-src", "muted", "loop", "playsinline", "poster"]) {
    await expect(page.locator(`main video:not([${attr}])`)).toHaveCount(0);
  }
  await expect(page.locator('main video:not([preload="none"])')).toHaveCount(0);
  await expect(page.locator('main video:not([aria-hidden="true"])')).toHaveCount(0);
  await expect(page.locator("main video[autoplay]")).toHaveCount(0);
  const html = await (await page.request.get("/")).text();
  expect(html.match(/<video[^>]*>/g)!.filter(tag => /\ssrc=/.test(tag))).toEqual([]);
});

for (const width of [1280, 375]) {
  test(`Home: the Kia poster is preloaded with high priority and fetched once (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const posterRequests: string[] = [];
    page.on("request", r => { if (r.url().includes("kia-poster.webp")) posterRequests.push(r.url()); });
    const warnings: string[] = [];
    page.on("console", m => { if (/preload/i.test(m.text())) warnings.push(m.text()); });
    await page.goto("/");
    const preload = page.locator('head link[rel="preload"][as="image"]');
    await expect(preload).toHaveCount(1);
    await expect(preload).toHaveAttribute("href", "/assets/img/home/kia-poster.webp");
    await expect(preload).toHaveAttribute("fetchpriority", "high");
    await expect(page.locator("main .hero__photo").first()).toHaveAttribute("poster", "/assets/img/home/kia-poster.webp");
    // Chrome warns about an unused preload a few seconds after load
    await page.waitForTimeout(4000);
    expect(posterRequests).toHaveLength(1);
    expect(warnings).toEqual([]);
  });
}

test("Home videos: each loads and plays only once it scrolls into view, and pauses when it leaves", async ({ page }) => {
  const urls = videoRequests(page);
  await page.goto("/");
  // At the top of a 1280 x 720 screen: the three hero videos only (a video can take several range requests)
  await expect.poll(() => [...new Set(urls)].sort()).toEqual(["video_6a63b2c7.mp4", "video_89c4e95d.mp4", "video_e9f82615.mp4"]);
  const feature = page.locator("main video.home-feature");
  expect(await feature.getAttribute("src")).toBeNull();
  await feature.evaluate(v => v.scrollIntoView({ block: "center" }));
  await expect.poll(() => feature.evaluate(v => (v as HTMLVideoElement).paused)).toBe(false);
  expect(await feature.getAttribute("src")).toBe("/video/wide-purple.mp4");
  expect(urls).toContain("wide-purple.mp4");
  // The hero videos are off-screen now: paused
  await expect.poll(() => page.locator("main .hero__photo").evaluateAll(els => els.map(v => (v as HTMLVideoElement).paused))).toEqual([true, true, true]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => feature.evaluate(v => (v as HTMLVideoElement).paused)).toBe(true);
});

test.describe("Home videos: phone width", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("below 640 nothing downloads: posters only, even after scrolling the whole page", async ({ page }) => {
    const urls = videoRequests(page);
    await page.goto("/");
    await scrollThrough(page);
    expect(urls).toEqual([]);
    expect(await videoState(page)).toEqual(Array(4).fill({ src: null, paused: true }));
  });
});

for (const connection of [
  { saveData: true, effectiveType: "4g" },
  { saveData: false, effectiveType: "3g" },
  { saveData: false, effectiveType: "2g" },
  { saveData: false, effectiveType: "slow-2g" },
]) {
  test(`Home videos: nothing downloads with saveData ${connection.saveData} on ${connection.effectiveType}`, async ({ page }) => {
    await page.addInitScript(c => {
      Object.defineProperty(Navigator.prototype, "connection", { configurable: true, get: () => ({ ...c, addEventListener() {} }) });
    }, connection);
    const urls = videoRequests(page);
    await page.goto("/");
    await scrollThrough(page);
    expect(urls).toEqual([]);
    expect(await videoState(page)).toEqual(Array(4).fill({ src: null, paused: true }));
  });
}

/* Page header photos (Header on About/Services, Profile on leader pages):
   grey frame (--color-surface-subtle) from first paint at the photo's final
   size, then a fast opacity-only fade, then no grey at rest. */
const headerPhotos = [
  { path: "/about-us/", photo: "**/assets/img/about/studio-about.webp" },
  { path: "/andy-brown/", photo: "**/assets/img/leadership/andy-brown.webp" },
];
const subtle = (page: import("@playwright/test").Page) => page.evaluate(() => {
  const probe = document.createElement("div");
  probe.style.backgroundColor = "var(--color-surface-subtle)";
  document.body.append(probe);
  const c = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return c;
});
/* Layout box (offset*), which the section's reveal transform does not move */
const box = (el: Element) => { const e = el as HTMLElement; return [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]; };

async function holdHeaderPhoto(page: import("@playwright/test").Page, path: string, photo: string, width: number) {
  let held!: import("@playwright/test").Route;
  let resolve!: () => void;
  const requested = new Promise<void>(r => { resolve = r; });
  await page.route(photo, route => { held = route; resolve(); });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await requested;
  const img = page.locator('main img[data-fade="fast"]').first();
  return { img, frame: img.locator("xpath=.."), release: () => held.continue() };
}

for (const { path, photo } of headerPhotos) {
  for (const width of [375, 640, 1280]) {
    test(`${path} at ${width}px: header photo grey frame holds its size, then the photo fades in fast`, async ({ page }) => {
      const { img, frame, release } = await holdHeaderPhoto(page, path, photo, width);
      await expect(img).toHaveCSS("opacity", "0");
      await expect(frame).toHaveCSS("background-color", await subtle(page));
      await expect(img).toHaveCSS("transition-property", "opacity");
      await expect(img).toHaveCSS("transition-duration", "0.15s");
      const before = await frame.evaluate(box);
      await release();
      await expect(img).toHaveClass(/is-loaded/);
      await expect(img).toHaveCSS("opacity", "1");
      await expect(frame).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      expect(await frame.evaluate(box)).toEqual(before);
      expect((await img.evaluate(box)).slice(2)).toEqual(before.slice(2));
    });
  }
}

test.describe("Reduced motion: header photos", () => {
  test.use({ reducedMotion: "reduce" });
  for (const { path, photo } of headerPhotos) {
    test(`${path}: grey while loading, gone once the photo is in`, async ({ page }) => {
      const { img, frame, release } = await holdHeaderPhoto(page, path, photo, 1280);
      await expect(frame).toHaveCSS("background-color", await subtle(page));
      await expect(img).toHaveCSS("opacity", "1");
      await release();
      await expect(img).toHaveClass(/is-loaded/);
      await expect(frame).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    });
  }
});

test.describe("JavaScript off: header photos", () => {
  test.use({ javaScriptEnabled: false });
  test("no grey frame behind the photo", async ({ page }) => {
    await page.goto("/about-us/");
    await expect(page.locator('main img[data-fade="fast"]').first().locator("xpath=.."))
      .toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
});

test("the gallery's header photos drop their grey once loaded", async ({ page }) => {
  await page.goto("/components/");
  const frames = page.locator('img[data-fade="fast"][src]:not([src=""])');
  await expect(frames.first()).toHaveClass(/is-loaded/);
  for (const img of await frames.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveClass(/is-loaded/);
    await expect(img.locator("xpath=..")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
});
