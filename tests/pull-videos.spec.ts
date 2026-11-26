import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { framerateVideo } from "../scripts/pull-case-studies.mjs";

/* The Figma pull checks every Video URL with Framerate's oEmbed API
   (framerateVideo in scripts/pull-case-studies.mjs), so Framerate's own error
   message never reaches a page: a missing or private video is left out, and
   one that can't be checked stops that page (or the cards pull). Framerate's
   answers are mocked here; each case uses its own video id (answers are
   cached per video). */

const embed = (id: string) => `https://framerate.tv/embed/${id}?theme=minimal`;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("a public video is kept; the check asks for the watch URL and names this site", async () => {
  const asked: { url: string; referer: string | null }[] = [];
  const result = await framerateVideo(embed("public-1"), {
    fetch: async (url: string | URL | Request, init?: RequestInit) => {
      asked.push({ url: String(url), referer: new Headers(init?.headers).get("referer") });
      return json(200, { type: "video", title: "Reel", html: '<iframe src="https://framerate.tv/embed/public-1"></iframe>' });
    },
  });
  expect(result).toEqual({ ok: true, title: "Reel" });
  const site = readFileSync("astro.config.mjs", "utf8").match(/site:\s*"([^"]+)"/)![1];
  expect(asked).toEqual([{ url: `https://framerate.tv/api/oembed?format=json&url=${encodeURIComponent("https://framerate.tv/watch/public-1")}`, referer: `${site}/` }]);
});

for (const status of [404, 403, 401, 410]) {
  test(`a video Framerate answers ${status} for is left out`, async () => {
    const result = await framerateVideo(embed(`gone-${status}`), { fetch: async () => json(status, { error: "Video not found" }) });
    expect(result).toHaveProperty("gone");
    expect((result as { gone: string }).gone).toContain(String(status));
  });
}

test("no answer, a server error or an unexpected answer can't be checked (the page is not published on a guess)", async () => {
  let calls = 0;
  const down = await framerateVideo(embed("down-1"), { fetch: async () => { calls++; throw new Error("ECONNRESET"); } });
  expect(down).toHaveProperty("unknown");
  expect(calls, "retried").toBe(3);
  expect(await framerateVideo(embed("error-1"), { fetch: async () => json(503, {}) })).toHaveProperty("unknown");
  expect(await framerateVideo(embed("odd-1"), { fetch: async () => json(200, { type: "video" }) })).toHaveProperty("unknown");
  expect(await framerateVideo(embed("odd-2"), { fetch: async () => json(200, { html: '<iframe src="https://framerate.tv/embed/someone-else"></iframe>' }) })).toHaveProperty("unknown");
});
