import { test, expect, type Page } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { STUB_PLAYER, framerateRequests, withOurHeaders } from "./helpers";

/* Framerate videos (VideoEmbed): silent background videos. Framerate is
   stubbed here, so these run everywhere with no network. The real player is
   tested in tests/video-player.spec.ts (CI only, branded Chrome).

   - The site adds Framerate's background-mode parameters to every Figma
     Video URL and keeps the editor's other options.
   - The player loads one viewport ahead at opacity 0, and fades in only once
     the slot is at least 35% visible.
   - It never takes a pointer, focus or a screen reader, and covers the slot.
   - With reduced motion, nothing loads. */

const FRAMERATE = /^https:\/\/framerate\.tv\/embed\/[A-Za-z0-9-]+\/?(\?[^#]*)?$/;
const ALLOW = "autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share";
/* Framerate's WordPress plugin, includes/class-shortcode.php:82-86 and :339
   (autoplay, muted, loop, background, each "1"), plus dnt=1. See VideoEmbed.astro. */
const BACKGROUND = { autoplay: "1", muted: "1", loop: "1", background: "1", dnt: "1" };
const PAGE = "/work/govt-nz-app/";

/** Every `video` value in the site's data, with where it is */
function videosInData() {
  const found: { where: string; url: string }[] = [];
  const walk = (v: unknown, where: string) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      if (k === "video" && typeof x === "string") found.push({ where: `${where}.video`, url: x });
      else walk(x, `${where}.${k}`);
    }
  };
  for (const f of readdirSync("src/data/case-studies").filter(f => f.endsWith(".json"))) {
    walk(JSON.parse(readFileSync(`src/data/case-studies/${f}`, "utf8")), f);
  }
  walk(JSON.parse(readFileSync("src/data/work.json", "utf8")), "work.json");
  return found;
}

/** Stub Framerate and record what the page asks of it */
async function stubbed(page: Page) {
  const requests = framerateRequests(page);
  await page.route("https://framerate.tv/**", route => route.fulfill({ contentType: "text/html", body: STUB_PLAYER }));
  return requests;
}

/** Scroll so `visible` (0 to 1) of the slot's height shows at the bottom of
    the viewport (negative: that many slot heights below it) */
async function showSlot(page: Page, index: number, visible: number) {
  await page.evaluate(([i, v]) => {
    const slot = document.querySelectorAll(".video-embed")[i];
    const r = slot.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top - window.innerHeight + v * r.height);
  }, [index, visible] as const);
  // Two frames, so the observers have run
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test("videos in the data are Framerate embed URLs", () => {
  const bad = videosInData().filter(v => !FRAMERATE.test(v.url));
  expect(bad, "every video is https://framerate.tv/embed/<id>").toEqual([]);
});

test("every video gets background mode and dnt=1, keeping the editor's options", async ({ page }) => {
  await stubbed(page);
  await page.goto(PAGE);
  const slots = page.locator(".video-embed");
  const figma = videosInData().filter(v => v.where.startsWith("govt-nz-app.json")).map(v => v.url);
  expect(await slots.count(), "one slot per Govt.nz app video").toBe(figma.length);
  for (let i = 0; i < figma.length; i++) {
    const built = new URL((await slots.nth(i).getAttribute("data-video"))!);
    const source = new URL(figma[i]);
    expect(built.origin + built.pathname).toBe(source.origin + source.pathname);
    for (const [key, value] of Object.entries(BACKGROUND)) expect(built.searchParams.get(key), key).toBe(value);
    for (const [key, value] of source.searchParams) {
      if (!(key in BACKGROUND)) expect(built.searchParams.get(key), `the editor's ${key} is kept`).toBe(value);
    }
  }
});

test("the player loads one viewport ahead and fades in at 35% visible, with no interface", async ({ page }) => {
  const requests = await stubbed(page);
  await withOurHeaders(page);
  await page.goto(PAGE);
  const slot = page.locator(".video-embed").first();
  const frame = slot.locator("iframe.video-embed__iframe");
  const opacity = () => frame.evaluate(f => getComputedStyle(f).opacity);

  // At the top of the page the slot is more than one viewport below: nothing
  const below = await slot.evaluate(s => s.getBoundingClientRect().top / window.innerHeight);
  expect(below, "the Govt.nz app video starts more than two viewports below the screen").toBeGreaterThan(2);
  await page.waitForTimeout(500);
  await expect(page.locator(".video-embed iframe, .video-embed button, button.video-embed")).toHaveCount(0);
  expect(requests, "nothing loads from framerate.tv before the scroll nears it").toEqual([]);

  // Within one viewport but still off-screen: the player loads, hidden
  await showSlot(page, 0, -0.5);
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveAttribute("data-loaded", "");
  await expect(frame).not.toHaveClass(/is-playing/);
  expect(await opacity()).toBe("0");
  expect(requests.length, "the player is requested once it is within one viewport").toBeGreaterThan(0);

  // 20% visible: still hidden
  await showSlot(page, 0, 0.2);
  await page.waitForTimeout(300);
  await expect(frame).not.toHaveClass(/is-playing/);
  expect(await opacity()).toBe("0");

  // 35% or more: fades in
  await showSlot(page, 0, 0.6);
  await expect(frame).toHaveClass(/is-playing/);
  await expect.poll(opacity).toBe("1");

  // Framerate's iframe, named, with no pointer, focus or screen reader
  await expect(frame).toHaveAttribute("src", (await slot.getAttribute("data-video"))!);
  await expect(frame).toHaveAttribute("title", (await slot.getAttribute("data-title"))!);
  await expect(frame).toHaveAttribute("allow", ALLOW);
  await expect(frame).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  await expect(frame).toHaveAttribute("tabindex", "-1");
  await expect(frame).toHaveAttribute("aria-hidden", "true");
  await expect(frame).toHaveAttribute("inert", "");
  expect(await frame.evaluate(f => getComputedStyle(f).pointerEvents)).toBe("none");

  // Cover crop: 16:9, at least the slot's size, one side equal, centred
  const s = (await slot.boundingBox())!;
  const f = (await frame.boundingBox())!;
  expect(f.width).toBeGreaterThanOrEqual(s.width - 0.5);
  expect(f.height).toBeGreaterThanOrEqual(s.height - 0.5);
  expect(Math.abs(f.width / f.height - 16 / 9)).toBeLessThan(0.01);
  expect(Math.min(Math.abs(f.width - s.width), Math.abs(f.height - s.height))).toBeLessThanOrEqual(1);
  expect(Math.abs(f.x + f.width / 2 - (s.x + s.width / 2))).toBeLessThanOrEqual(1);
  expect(Math.abs(f.y + f.height / 2 - (s.y + s.height / 2))).toBeLessThanOrEqual(1);
  // The slot clips it, with the slot's radius
  expect(await slot.evaluate(el => getComputedStyle(el).overflow)).toBe("hidden");

  // Hover and click land on the poster, never the player
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [s.x + s.width / 2, s.y + s.height / 2]);
  expect(hit).not.toBe("IFRAME");

  // Tab through the whole page: focus never enters the player
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator("body").focus();
  const tabbed: string[] = [];
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press("Tab");
    tabbed.push(await page.evaluate(() => document.activeElement?.tagName ?? ""));
  }
  expect(tabbed, "Tab never focuses a Framerate player").not.toContain("IFRAME");
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});

test("a player that can't reach framerate.tv is removed and the poster stays", async ({ page }) => {
  // Offline: the iframe still fires load (for Chrome's error page)
  await page.route("https://framerate.tv/**", route => route.abort("internetdisconnected"));
  await page.goto(PAGE);
  const slot = page.locator(".video-embed").first();
  await showSlot(page, 0, -0.5);
  await showSlot(page, 0, 1);
  await expect(page.locator(".video-embed__layer")).toHaveCount(0);
  await page.waitForTimeout(500);
  await expect(slot.locator("iframe")).toHaveCount(0);
  // The poster: the Figma image, or the slot fill when there is none
  await expect(slot.locator(".video-embed__frame img, .video-embed__poster").first()).toBeVisible();
});

test.describe("reduced motion", () => {
  test("on at load: poster only, nothing loads", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const requests = await stubbed(page);
    await page.goto(PAGE);
    await showSlot(page, 0, 1);
    await page.waitForTimeout(1000);
    await expect(page.locator(".video-embed__layer")).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test("switched on live: the player is removed, and returns when switched off", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await stubbed(page);
    await page.goto(PAGE);
    await showSlot(page, 0, 1);
    const frame = page.locator(".video-embed").first().locator("iframe.video-embed__iframe");
    await expect(frame).toHaveClass(/is-playing/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".video-embed__layer")).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(frame).toHaveClass(/is-playing/);
  });
});

test("the gallery shows the poster only (motion off) and loads nothing; a poster image keeps its alt text", async ({ page }) => {
  const requests = await stubbed(page);
  await page.goto("/components/");
  const single = page.locator('[data-gallery-component="VideoEmbed"] .cs-figure .video-embed img').first();
  expect(await single.getAttribute("alt"), "a Case Study Image / Single with a video keeps its image's alt text").toBeTruthy();
  const slot = page.locator('[data-gallery-component="VideoEmbed"] .video-embed').first();
  await slot.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await expect(page.locator(".video-embed__layer")).toHaveCount(0);
  expect(requests).toEqual([]);
});
