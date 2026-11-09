import { test, expect } from "@playwright/test";
import { readdirSync } from "node:fs";
import { pages } from "./pages";
import { settle } from "./helpers";

/* The hidden component gallery at /components/ (code version of the Figma
   Components page).

   It is NOT in tests/pages.ts on purpose: its structure is not Section-based,
   so the layout test's rules do not apply, and a full-page screenshot of every
   component in every state would be enormous and change with every sample
   edit. This file checks it instead: every component is in it, it is
   noindex, nothing links to it, it loads without console errors and the width
   toolbar works. */

test("every component in src/components is in the gallery", async ({ page }) => {
  const files = readdirSync("src/components").filter(f => f.endsWith(".astro")).map(f => f.replace(/\.astro$/, ""));
  expect(files.length).toBeGreaterThan(0);
  await page.goto("/components/");
  const marked = await page.$$eval("[data-gallery-component]", els => els.map(el => el.getAttribute("data-gallery-component")));
  const missing = files.filter(f => !marked.includes(f)).map(f => `src/components/${f}.astro`);
  expect(missing, `Not in the gallery: add them to src/data/gallery.ts and src/gallery/Demo.astro. Missing: ${missing.join(", ")}`).toEqual([]);
});

test("the gallery is noindex", async ({ page }) => {
  await page.goto("/components/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
});

test("no page links to the gallery", async ({ page }) => {
  for (const { path } of pages) {
    await page.goto(path);
    const links = await page.$$eval("a[href]", as => as.map(a => (a as HTMLAnchorElement).getAttribute("href")).filter(h => h?.includes("/components")));
    expect(links, `${path} links to /components/`).toEqual([]);
  }
});

for (const width of [375, 640, 1280]) {
  test(`the gallery loads at ${width}px with no console errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
    page.on("pageerror", e => problems.push(e.message));
    page.on("requestfailed", r => problems.push(`request failed: ${r.url()}`));
    page.on("response", r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/components/?frame=1");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1, name: "Components" })).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test("duplicate ids do not exist in the gallery", async ({ page }) => {
  await page.goto("/components/");
  const dupes = await page.evaluate(() => {
    const seen = new Map<string, number>();
    document.querySelectorAll("[id]").forEach(el => seen.set(el.id, (seen.get(el.id) ?? 0) + 1));
    return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
  });
  expect(dupes).toEqual([]);
});

test("the width buttons set the iframe width", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/components/");
  const frame = page.locator("iframe");
  await expect(frame).toBeHidden();
  for (const w of [375, 640, 1280]) {
    const button = page.getByRole("button", { name: String(w), exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(frame).toBeVisible();
    // The width inside the frame (what media queries see) is exactly w
    expect(await frame.evaluate(el => (el as HTMLIFrameElement).contentWindow!.innerWidth)).toBe(w);
    expect(page.url()).toContain(`w=${w}`);
    // The toolbar is hidden inside the frame
    await expect(page.frameLocator("iframe").locator("[data-toolbar]")).toBeHidden();
  }
  await page.getByRole("button", { name: "Full width" }).click();
  await expect(frame).toBeHidden();
  await expect(page.getByRole("button", { name: "Full width" })).toHaveAttribute("aria-pressed", "true");
});
