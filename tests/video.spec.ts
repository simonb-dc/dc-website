import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";

/* Framerate videos (VideoEmbed): click to play, Framerate's iframe only after
   the press, and our headers let it load.

   - "videos in the data" and "plays on press" run everywhere (Framerate is
     stubbed in the second, so it needs no network).
   - "Foxtel plays from framerate.tv" runs in CI only: it loads the real player
     (this sandbox can't reach framerate.tv). It serves our pages with the
     Content-Security-Policy from vercel.json (astro preview doesn't apply
     vercel.json headers), so it proves our header allows the frame, and that
     Framerate itself allows being framed (a blocked frame ends on chrome-error://). */

const FRAMERATE = /^https:\/\/framerate\.tv\/embed\/[A-Za-z0-9-]+\/?(\?[^#]*)?$/;
const ALLOW = "autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share";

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

/** The Content-Security-Policy vercel.json sends on every page */
function csp() {
  const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const value = config.headers.filter(h => h.source === "/(.*)").flatMap(h => h.headers).find(h => h.key.toLowerCase() === "content-security-policy")?.value;
  if (!value) throw new Error('vercel.json sends no Content-Security-Policy on "/(.*)"');
  return value;
}

/** Serve our own pages with the vercel.json CSP, and record CSP violations */
async function withOurHeaders(page: Page) {
  const policy = csp();
  await page.route(url => url.origin === "http://localhost:4321", async route => {
    if (route.request().resourceType() !== "document") return route.continue();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": policy } });
  });
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener("securitypolicyviolation", e => {
      (window as unknown as { __csp: string[] }).__csp.push(`${e.effectiveDirective} blocked ${e.blockedURI}`);
    });
  });
}

test("videos in the data are Framerate embed URLs", () => {
  const bad = videosInData().filter(v => !FRAMERATE.test(v.url));
  expect(bad, "every video is https://framerate.tv/embed/<id>").toEqual([]);
});

test("a video plays on press: Framerate's iframe, named, focused, and nothing loaded before", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", r => { if (r.url().includes("framerate.tv")) requests.push(r.url()); });
  await page.route("https://framerate.tv/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stub player</title>" }));
  await withOurHeaders(page);
  await page.goto("/components/");
  const button = page.locator('[data-gallery-component="VideoEmbed"] button.video-embed').first();
  await button.scrollIntoViewIfNeeded();
  const url = await button.getAttribute("data-video");
  const title = await button.getAttribute("data-title");
  expect(url).toMatch(FRAMERATE);
  await expect(button).toHaveAccessibleName(`Play video: ${title}`);
  expect(requests, "nothing loads from framerate.tv before the press").toEqual([]);

  const size = await button.boundingBox();
  await button.focus();
  await page.keyboard.press("Space");
  const frame = page.locator('[data-gallery-component="VideoEmbed"] iframe.video-embed__iframe').first();
  await expect(frame).toHaveAttribute("src", url!);
  await expect(frame).toHaveAttribute("title", title!);
  await expect(frame).toHaveAttribute("allow", ALLOW);
  await expect(frame).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  await expect(frame).toHaveAttribute("allowfullscreen", "");
  await expect(frame).toBeFocused();
  // Same slot: the iframe takes the poster's size
  const after = await frame.boundingBox();
  expect(Math.round(after!.width)).toBe(Math.round(size!.width));
  expect(Math.round(after!.height)).toBe(Math.round(size!.height));
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});

test("Foxtel plays from framerate.tv, allowed by our headers", async ({ page }) => {
  test.skip(!process.env.CI, "Needs framerate.tv, which only CI can reach");
  expect(existsSync("src/data/case-studies/foxtel-group.json"), "the Foxtel case study is built").toBe(true);
  const refused: string[] = [];
  page.on("console", m => { if (/refused to (frame|display)|frame-ancestors|x-frame-options/i.test(m.text())) refused.push(m.text()); });
  await withOurHeaders(page);
  await page.goto("/work/foxtel-group/");

  const button = page.locator("button.video-embed").first();
  await expect(button, "Foxtel has a video").toBeVisible();
  const url = (await button.getAttribute("data-video"))!;
  expect(url).toMatch(FRAMERATE);
  await button.scrollIntoViewIfNeeded();
  await button.focus();
  const response = page.waitForResponse(r => r.url().startsWith("https://framerate.tv/embed/") && r.request().resourceType() === "document");
  await page.keyboard.press("Enter");
  const res = await response;
  const headers = res.headers();
  console.log(`framerate.tv ${res.status()}; x-frame-options: ${headers["x-frame-options"] ?? "none"}; content-security-policy: ${headers["content-security-policy"] ?? "none"}`);
  expect(res.status(), "framerate.tv answers").toBeLessThan(400);

  const iframe = page.locator("iframe.video-embed__iframe").first();
  await expect(iframe).toBeFocused();
  const frame = await (await iframe.elementHandle())!.contentFrame();
  await frame!.waitForLoadState("load");
  expect(frame!.url(), "the frame shows framerate.tv, not a blocked-frame error page").toMatch(/^https:\/\/framerate\.tv\/embed\//);
  const violations = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
  expect(violations, "no Content-Security-Policy violations (a redirect off framerate.tv shows here)").toEqual([]);
  expect(refused, "the browser didn't refuse the frame").toEqual([]);
});
