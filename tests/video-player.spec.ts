import { test, expect, type Frame, type Locator, type Page, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { framerateRequests, playerVideo, withOurHeaders } from "./helpers";

/* Framerate's real player on the Govt.nz app case study, the page with a
   video (its second Case Study Image / Single, 16:9; Figma's stand-in URL). CI only: this sandbox can't reach
   framerate.tv's video host (Mux), so it runs only in the "Framerate player"
   job of the Checks workflow (VIDEO_PLAYER=1). Branded Chrome, because Playwright's
   Chromium has no H.264, which Mux serves. Our pages are served with the
   vercel.json Content-Security-Policy, so this also proves our header lets the
   player load.

   Framerate's player has no API to pause or report play from the page (its
   WordPress plugin has no postMessage or player.js code), so the site keeps it
   playing off-screen and fades it in on load. These tests read the video
   inside the player frame directly (Playwright can) to prove it plays, and
   that no player interface ever shows. Each logs the video's state and the
   time from inserting the player to its first frame. */

test.use({ channel: "chrome" });
test.skip(!process.env.VIDEO_PLAYER, 'Runs in the "Framerate player" CI job: needs framerate.tv, Mux and Google Chrome');
test.setTimeout(120_000);

const PAGE = "/work/govt-nz-app/";

/** Anything of the player's interface that is showing in the frame: Mux
    player controls, buttons, links, sliders, the loading indicator, or text */
async function shownInterface(frame: Frame) {
  return frame.evaluate(() => {
    const all = (root: Document | ShadowRoot): Element[] => [
      ...root.querySelectorAll("*"),
      ...[...root.querySelectorAll("*")].flatMap(e => (e.shadowRoot ? all(e.shadowRoot) : [])),
    ];
    const ui = /^(media-[a-z-]*(button|bar|range|display|indicator|menu)[a-z-]*|button|a|input|select|textarea)$/i;
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      // Bigger than 2px: screen-reader-only text (1px, clipped) is not seen
      return r.width > 2 && r.height > 2 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const found = all(document).filter(e => (ui.test(e.tagName) || e.matches('[role="button"], [role="slider"], [role="dialog"]')) && shown(e))
      .map(e => `${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : ""}`);
    const text = all(document).filter(e => e.tagName !== "SCRIPT" && e.tagName !== "STYLE" && shown(e)
      && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent!.trim()))
      .map(e => `text "${e.textContent!.trim().slice(0, 60)}"`);
    return [...found, ...text];
  });
}

/** Record when each player is inserted (performance.now) */
async function timeInserts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __inserted: number[] };
    w.__inserted = [];
    new MutationObserver(list => {
      for (const m of list) for (const n of m.addedNodes) {
        if (n instanceof Element && n.matches(".video-embed__layer")) w.__inserted.push(performance.now());
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

async function playerFrame(slot: Locator) {
  const iframe = slot.locator("iframe.video-embed__iframe");
  await expect(iframe, "the player is inserted").toHaveCount(1, { timeout: 15_000 });
  const frame = await (await iframe.elementHandle())!.contentFrame();
  expect(frame, "the player frame exists").toBeTruthy();
  return frame!;
}

/** Wait for the first frame (currentTime > 0), polling every 100ms, and
    return the ms from the player's insertion */
async function startTime(page: Page, frame: Frame, each?: () => Promise<void>) {
  for (let i = 0; i < 300; i++) {
    if (each) await each();
    const v = await playerVideo(frame).catch(() => null);
    if (v?.found && v.currentTime > 0) {
      return page.evaluate(() => Math.round(performance.now() - (window as unknown as { __inserted: number[] }).__inserted[0]));
    }
    await page.waitForTimeout(100);
  }
  return null;
}

/** Keep a screenshot as a file (test-results/, kept by CI as the
    "video-player" artifact) and attach it to the report */
async function save(testInfo: TestInfo, name: string, body: Buffer) {
  const path = testInfo.outputPath(`${name}.png`);
  await writeFile(path, body);
  await testInfo.attach(name, { path, contentType: "image/png" });
}

function report(testInfo: TestInfo, type: string, value: unknown) {
  const description = typeof value === "string" ? value : JSON.stringify(value);
  testInfo.annotations.push({ type, description });
  console.log(`[${testInfo.title}] ${type}: ${description}`);
}

test("nothing loads from framerate.tv before scrolling", async ({ page }) => {
  const requests = framerateRequests(page);
  await withOurHeaders(page);
  await page.goto(PAGE);
  await page.waitForLoadState("load");
  const below = await page.locator(".video-embed").first().evaluate(s => s.getBoundingClientRect().top / window.innerHeight);
  expect(below, "the video starts more than one viewport below the screen").toBeGreaterThan(2);
  await page.waitForTimeout(2000);
  expect(requests).toEqual([]);
  await expect(page.locator(".video-embed__layer")).toHaveCount(0);
});

for (const width of [1280, 640, 375]) {
  test(`it plays once revealed, at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const refused: string[] = [];
    page.on("console", m => { if (/refused to (frame|display)|frame-ancestors|x-frame-options/i.test(m.text())) refused.push(m.text()); });
    await timeInserts(page);
    await withOurHeaders(page);
    await page.goto(PAGE);
    const slot = page.locator(".video-embed").first();
    await slot.scrollIntoViewIfNeeded();
    const frame = await playerFrame(slot);
    const ms = await startTime(page, frame);
    report(testInfo, "insert to first frame (ms)", ms ?? "never");
    await expect(slot.locator("iframe"), "faded in").toHaveClass(/is-playing/, { timeout: 30_000 });
    expect(frame.url(), "the frame shows framerate.tv, not a blocked-frame error page").toMatch(/^https:\/\/framerate\.tv\/embed\//);
    const src = new URL((await slot.locator("iframe").getAttribute("src"))!);
    for (const key of ["autoplay", "muted", "loop", "background", "dnt"]) expect(src.searchParams.get(key), key).toBe("1");

    let last = await playerVideo(frame);
    report(testInfo, "video", last);
    await expect(async () => {
      const a = await slot.screenshot();
      const before = await playerVideo(frame);
      await page.waitForTimeout(1000);
      const b = await slot.screenshot();
      last = await playerVideo(frame);
      if (!before.found || !last.found) throw new Error("the player has no <video> yet");
      expect(last.paused, "playing").toBe(false);
      expect(last.muted, "muted").toBe(true);
      expect(last.currentTime, "time moves on").toBeGreaterThan(before.currentTime);
      expect(Buffer.compare(a, b), "two screenshots 1s apart differ").not.toBe(0);
    }).toPass({ timeout: 30_000 });
    report(testInfo, "video (playing)", last);
    await save(testInfo, `playing-${width}`, await slot.screenshot());
    await save(testInfo, `page-${width}`, await page.screenshot());
    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp), "no CSP violations").toEqual([]);
    expect(refused, "the browser didn't refuse the frame").toEqual([]);
  });
}

test("no player interface shows: before the first frame, while playing, on hover or click", async ({ page }, testInfo) => {
  await timeInserts(page);
  await withOurHeaders(page);
  await page.goto(PAGE);
  const slot = page.locator(".video-embed").first();
  const iframe = slot.locator("iframe.video-embed__iframe");

  /* Pre-play window: jump straight to the slot, as a fast scroll would, so it
     is revealed as soon as the player loads. Watch it until the first frame. */
  await slot.evaluate(s => window.scrollTo(0, window.scrollY + s.getBoundingClientRect().top - 40));
  const frame = await playerFrame(slot);
  const seen: string[] = [];
  let shot = 0;
  let shownAt: number | null = null;
  const ms = await startTime(page, frame, async () => {
    const visible = Number(await iframe.evaluate(f => getComputedStyle(f).opacity)) > 0;
    if (visible && shownAt === null) shownAt = await page.evaluate(() => performance.now());
    const ui = await shownInterface(frame).catch(() => [] as string[]);
    if (ui.length) seen.push(`${visible ? "VISIBLE" : "hidden (opacity 0)"}: ${ui.join(", ")}`);
    if (shot++ % 3 === 0) await save(testInfo, `pre-play-${String(shot).padStart(3, "0")}${visible ? "" : "-hidden"}`, await slot.screenshot());
  });
  report(testInfo, "insert to first frame (ms), jump scroll", ms ?? "never");
  /* How long the player showed (fading in) before its first frame: what it
     paints then is in the pre-play screenshots */
  const firstFrameAt = await page.evaluate(() => performance.now());
  report(testInfo, "player visible before its first frame (ms, about)", shownAt === null ? 0 : Math.round(firstFrameAt - shownAt));
  report(testInfo, "player interface before the first frame", seen.length ? seen : "none");
  expect(ms, "the video starts").not.toBeNull();
  expect(seen.filter(s => s.startsWith("VISIBLE")), "no player interface shows while the player is visible").toEqual([]);

  // While playing
  await expect(iframe).toHaveClass(/is-playing/);
  expect(await shownInterface(frame), "no player interface while playing").toEqual([]);
  await save(testInfo, "playing", await slot.screenshot());

  /* Hover and click: count pointer events reaching the player, and freeze the
     video so screenshots can be compared exactly. */
  await frame.evaluate(() => {
    const w = window as unknown as { __pointer: number };
    w.__pointer = 0;
    for (const t of ["pointermove", "pointerover", "pointerdown", "pointerup", "mousemove", "mousedown", "click"]) {
      window.addEventListener(t, () => { w.__pointer++; }, true);
    }
    const all = (root: Document | ShadowRoot): HTMLVideoElement[] => [
      ...root.querySelectorAll("video"),
      ...[...root.querySelectorAll("*")].flatMap(e => (e.shadowRoot ? all(e.shadowRoot) : [])),
    ];
    // Hold it paused, even if the player tries to play again
    all(document).forEach(v => { v.addEventListener("play", () => v.pause()); v.pause(); });
  });
  // A steady frame first: two shots 1s apart that match
  let still: Buffer = Buffer.alloc(0);
  await expect(async () => {
    const a = await slot.screenshot();
    await page.waitForTimeout(1000);
    still = await slot.screenshot();
    expect(Buffer.compare(a, still)).toBe(0);
  }).toPass({ timeout: 15_000 });
  await save(testInfo, "frozen", still);

  const box = (await slot.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await page.waitForTimeout(1000);
  const hover = await slot.screenshot();
  await save(testInfo, "hover", hover);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1000);
  const click = await slot.screenshot();
  await save(testInfo, "click", click);

  expect(Buffer.compare(hover, still), "hovering changes nothing").toBe(0);
  expect(Buffer.compare(click, still), "clicking changes nothing").toBe(0);
  expect(await frame.evaluate(() => (window as unknown as { __pointer: number }).__pointer), "no pointer event reaches the player").toBe(0);
  expect(await shownInterface(frame), "no player interface after hover and click").toEqual([]);
  expect(page.url(), "the click went nowhere").toContain(PAGE);
});

/* Background mode loops (loop=1). The player loops on its own (the inner
   <video>'s loop flag stays false), so prove it: seek to just before the end
   and check it wraps round to the start and keeps playing, with no end screen
   or other interface. */
test("at the end it loops, with no end screen", async ({ page }, testInfo) => {
  await withOurHeaders(page);
  await page.goto(PAGE);
  const slot = page.locator(".video-embed").first();
  await slot.scrollIntoViewIfNeeded();
  const frame = await playerFrame(slot);
  await expect(slot.locator("iframe")).toHaveClass(/is-playing/, { timeout: 30_000 });
  await expect(async () => {
    const v = await playerVideo(frame);
    expect(v.found && v.currentTime > 0.5, "playing").toBe(true);
  }).toPass({ timeout: 30_000 });
  const duration = await frame.evaluate(() => {
    const all = (root: Document | ShadowRoot): HTMLVideoElement[] => [
      ...root.querySelectorAll("video"),
      ...[...root.querySelectorAll("*")].flatMap(e => (e.shadowRoot ? all(e.shadowRoot) : [])),
    ];
    const v = all(document)[0];
    v.currentTime = Math.max(0, v.duration - 1.5);
    return v.duration;
  });
  report(testInfo, "video duration (s)", duration);
  const ends: string[] = [];
  let wrapped = false;
  for (let i = 0; i < 40 && !wrapped; i++) {
    await page.waitForTimeout(250);
    const v = await playerVideo(frame);
    const ui = await shownInterface(frame);
    if (ui.length) ends.push(ui.join(", "));
    if (v.found && v.currentTime < duration / 2 && v.currentTime > 0 && !v.paused) wrapped = true;
  }
  await save(testInfo, "after-the-end", await slot.screenshot());
  expect(ends, "no interface at the end").toEqual([]);
  expect(wrapped, "it wrapped round to the start and plays on").toBe(true);
  await expect(async () => {
    const a = await playerVideo(frame);
    await page.waitForTimeout(1000);
    const b = await playerVideo(frame);
    if (!a.found || !b.found) throw new Error("the player has no <video>");
    expect(!b.paused && b.currentTime > a.currentTime, "playing after the loop").toBe(true);
  }).toPass({ timeout: 15_000 });
});

/* Framerate has no pause API, so the site never pauses or removes the player.
   Whether Chrome itself pauses a muted video out of view is the browser's
   choice: reported, not failed. Back in view, it must be playing. */
test("off-screen the site keeps the player; back in view it is playing", async ({ page }, testInfo) => {
  await withOurHeaders(page);
  await page.goto(PAGE);
  const slot = page.locator(".video-embed").first();
  const iframe = slot.locator("iframe.video-embed__iframe");
  await slot.scrollIntoViewIfNeeded();
  const frame = await playerFrame(slot);
  await expect(iframe).toHaveClass(/is-playing/, { timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(3000);
  await expect(iframe, "the player stays").toHaveCount(1);
  await expect(iframe).toHaveClass(/is-playing/);
  const a = await playerVideo(frame);
  await page.waitForTimeout(1000);
  const b = await playerVideo(frame);
  report(testInfo, "off-screen", a.found && b.found ? (!b.paused && b.currentTime > a.currentTime ? "playing" : "paused by the browser") : "no <video>");
  await slot.scrollIntoViewIfNeeded();
  await expect(async () => {
    const c = await playerVideo(frame);
    await page.waitForTimeout(1000);
    const d = await playerVideo(frame);
    if (!c.found || !d.found) throw new Error("the player has no <video>");
    expect(!d.paused && d.currentTime > c.currentTime, "playing again in view").toBe(true);
  }).toPass({ timeout: 30_000 });
});

test("reduced motion: nothing loads from framerate.tv", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests = framerateRequests(page);
  await withOurHeaders(page);
  await page.goto(PAGE);
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 100));
    }
  });
  await page.waitForTimeout(2000);
  expect(requests).toEqual([]);
  await expect(page.locator(".video-embed__layer")).toHaveCount(0);
});
