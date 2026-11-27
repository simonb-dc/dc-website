import type { Frame, Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/** A blank page served in place of Framerate's player, so tests need no network */
export const STUB_PLAYER = "<!doctype html><title>Stub player</title>";

/* Load every lazy image, wait for each one to be decoded, wait for fonts, reveal every section (scroll through, back to top, wait for motion to finish),
   so full-page measurements and screenshots see the finished page. Images use
   decoding="async", so "loaded" alone is not enough: Chrome can paint them a
   moment later and two consecutive screenshots then differ. */
export async function settle(page: Page) {
  /* Framerate background videos (VideoEmbed) load as the scroll nears them:
     serve a blank player instead, and remove the players below, so
     screenshots and measurements see the poster, not a frame of video. */
  /* Only where a player can load: routing makes Playwright report the Home
     videos' requests, which the reload below cancels, as failed. */
  const players = await page.evaluate(() => document.documentElement.dataset.motion !== "off" && !!document.querySelector(".video-embed[data-video]"));
  if (players) await page.route("https://framerate.tv/**", route => route.fulfill({ contentType: "text/html", body: STUB_PLAYER }));
  await page.evaluate(async () => {
    document.querySelectorAll<HTMLImageElement>("img[loading=lazy]").forEach(img => { img.loading = "eager"; });
    await Promise.all([...document.images].map(img =>
      img.complete ? null : new Promise(done => { img.onload = img.onerror = done; })));
    await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
    await document.fonts.ready;
    /* Videos: take each out of motion.js's in-view loader (data-src) and back
       to its poster (no src), then wait for the posters, so screenshots don't
       depend on how far a video has played and the scroll below loads none. */
    const videos = [...document.querySelectorAll("video")];
    videos.forEach(v => { v.removeAttribute("data-src"); v.removeAttribute("autoplay"); v.pause(); v.removeAttribute("src"); v.load(); });
    await Promise.all(videos.filter(v => v.poster).map(v => {
      const img = new Image(); img.src = v.poster;
      return img.decode().catch(() => {});
    }));
    /* Scroll through the page so every section has revealed (motion is on in
       tests), then return to the top. */
    const step = Math.max(window.innerHeight - 100, 200);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    window.scrollTo(0, 0);
    /* Content photos fade in once loaded (is-loaded); wait for that, then
       for the fade, so every image rests at opacity 1. */
    for (let i = 0; i < 50; i++) {
      const pending = [...document.querySelectorAll("main img[data-fade]")].filter(img => !img.classList.contains("is-loaded"));
      if (!pending.length || !document.documentElement.classList.contains("motion-ready")) break;
      await new Promise(r => setTimeout(r, 50));
    }
    const stuck = [...document.querySelectorAll<HTMLImageElement>("main img[data-fade]")]
      .filter(img => !img.classList.contains("is-loaded") && document.documentElement.classList.contains("motion-ready"));
    if (stuck.length) throw new Error("Images still not faded in: " + stuck.map(i => i.getAttribute("src")).join(", "));
    /* Framerate players: remove them (each slot inserts its player once, so
       none comes back), twice in case an observer was still due to fire. */
    const strip = () => document.querySelectorAll(".video-embed__layer").forEach(l => l.remove());
    strip();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    strip();
    if (document.querySelector(".video-embed__layer")) throw new Error("A Framerate player came back after settle() removed it");
    /* Wait for every transition and animation to reach its resting state. */
    for (let i = 0; i < 20; i++) {
      const running = document.getAnimations().filter(a => a.playState === "running");
      if (!running.length) break;
      await Promise.all(running.map(a => a.finished.catch(() => {})));
    }
  });
}

/** The Content-Security-Policy vercel.json sends on every page */
export function csp() {
  const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const value = config.headers.filter(h => h.source === "/(.*)").flatMap(h => h.headers).find(h => h.key.toLowerCase() === "content-security-policy")?.value;
  if (!value) throw new Error('vercel.json sends no Content-Security-Policy on "/(.*)"');
  return value;
}

/** Serve our own pages with the vercel.json CSP (astro preview doesn't apply
    vercel.json headers), and record CSP violations in window.__csp */
export async function withOurHeaders(page: Page) {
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

/** Requests to framerate.tv made by the page (and its frames) */
export function framerateRequests(page: Page) {
  const urls: string[] = [];
  page.on("request", r => { if (/^https:\/\/([^/]+\.)?framerate\.tv\//.test(r.url())) urls.push(r.url()); });
  return urls;
}

/** The state of the <video> inside a Framerate player frame (searched through
    open shadow roots), and whether the browser can play H.264 through MSE */
export async function playerVideo(frame: Frame) {
  return frame.evaluate(() => {
    const all = (root: Document | ShadowRoot, sel: string): Element[] => [
      ...root.querySelectorAll(sel),
      ...[...root.querySelectorAll("*")].flatMap(e => (e.shadowRoot ? all(e.shadowRoot, sel) : [])),
    ];
    const v = all(document, "video")[0] as HTMLVideoElement | undefined;
    const h264 = typeof MediaSource !== "undefined" && MediaSource.isTypeSupported('video/mp4; codecs="avc1.64001f"');
    if (!v) return { found: false as const, h264 };
    return {
      found: true as const, h264, paused: v.paused, muted: v.muted, loop: v.loop, currentTime: v.currentTime,
      readyState: v.readyState, error: v.error ? `${v.error.code} ${v.error.message}` : null,
      videoWidth: v.videoWidth, videoHeight: v.videoHeight,
    };
  });
}
