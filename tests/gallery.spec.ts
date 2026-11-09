import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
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

test("every component in src/components is rendered in the gallery", async ({ page }) => {
  /* The demos wrap each component they render in a data-gallery-component
     marker (src/gallery/Mark.astro). A component with no marker of its own
     passes only if a component that imports it (directly or further up) is
     marked: that is how Logo, ContactForm and CaseStudyCaption are shown. */
  const dir = "src/components";
  const files = readdirSync(dir).filter(f => f.endsWith(".astro")).map(f => f.replace(/\.astro$/, ""));
  expect(files.length).toBeGreaterThan(0);
  const importedBy: Record<string, string[]> = Object.fromEntries(files.map(f => [f, []]));
  for (const f of files) {
    for (const m of readFileSync(`${dir}/${f}.astro`, "utf8").matchAll(/import \w+ from "\.\/(\w+)\.astro"/g)) importedBy[m[1]]?.push(f);
  }
  await page.goto("/components/");
  const marked = new Set(await page.$$eval("[data-gallery-component]", els => els.map(el => el.getAttribute("data-gallery-component")!)));
  const rendered = (name: string, seen = new Set<string>()): boolean => {
    if (marked.has(name)) return true;
    seen.add(name);
    return importedBy[name].some(parent => !seen.has(parent) && rendered(parent, seen));
  };
  const missing = files.filter(f => !rendered(f)).map(f => `src/components/${f}.astro`);
  expect(missing, `Not rendered in the gallery: add them to src/data/gallery.ts and src/gallery/Demo.astro. Missing: ${missing.join(", ")}`).toEqual([]);
});

test("the Mobile Menu in the gallery is a static picture, not a dialog", async ({ page }) => {
  await page.goto("/components/");
  await expect(page.locator(".g-menu-box .menu")).not.toHaveAttribute("role", "dialog");
  await expect(page.locator(".g-menu-box .menu")).not.toHaveAttribute("aria-modal", /.*/);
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

for (const width of [320, 640, 1280]) {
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
  for (const w of [1280, 640, 320]) {
    const button = page.getByRole("button", { name: `${w} px wide`, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(frame).toBeVisible();
    // The width inside the frame (what media queries see) is exactly w
    expect(await frame.evaluate(el => (el as HTMLIFrameElement).contentWindow!.innerWidth)).toBe(w);
    expect(page.url()).toContain(`w=${w}`);
    // The toolbar and index are hidden inside the frame
    await expect(page.frameLocator("iframe").locator("[data-toolbar]")).toBeHidden();
    await expect(page.frameLocator("iframe").locator("[data-gallery-index]")).toBeHidden();
  }
  await page.getByRole("button", { name: "Fit to window" }).click();
  await expect(frame).toBeHidden();
  await expect(page.getByRole("button", { name: "Fit to window" })).toHaveAttribute("aria-pressed", "true");
});

test("a 1280 preview fits a 1280 window: the index is hidden while a width is chosen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/components/");
  await expect(page.locator("[data-gallery-index]")).toBeVisible();
  await page.getByRole("button", { name: "1280 px wide", exact: true }).click();
  await expect(page.locator("[data-gallery-index]")).toBeHidden();
  const fit = await page.evaluate(() => {
    const wrap = document.querySelector<HTMLElement>("[data-frame-wrap]")!;
    return { page: document.documentElement.scrollWidth, window: document.documentElement.clientWidth, wrap: wrap.scrollWidth - wrap.clientWidth };
  });
  expect(fit.page).toBe(fit.window);
  expect(fit.wrap).toBe(0);
  await page.getByRole("button", { name: "Fit to window" }).click();
  await expect(page.locator("[data-gallery-index]")).toBeVisible();
});

test("the index lists every component row once, with a status", async ({ page }) => {
  await page.goto("/components/");
  const rows = await page.$$eval("[data-gallery-entry]", els => els.map(el => el.id));
  const links = await page.$$eval(".g-index__link", as => as.map(a => (a as HTMLAnchorElement).hash.slice(1)));
  expect(links).toEqual(rows);
  const dots = await page.$$eval(".g-index__link", as => as.map(a => a.querySelectorAll(".g-dot--built, .g-dot--unbuilt").length));
  expect(dots.every(n => n === 1)).toBe(true);
});

test("light mode renders the components with the light tokens; the gallery frame stays dark", async ({ page }) => {
  /* The site's own light values, read from a real page in light mode */
  await page.addInitScript(() => { if (!sessionStorage.getItem("set")) { localStorage.setItem("dc-theme", "light"); sessionStorage.setItem("set", "1"); } });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const site = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(document.body).color }));

  /* Start the gallery in dark, then switch to light with the gallery bar */
  await page.evaluate(() => localStorage.setItem("dc-theme", "dark"));
  await page.goto("/components/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const plate = page.locator("#page-blocks-header .g-plate").first();
  const bar = page.locator("[data-toolbar]");
  const darkPlate = await plate.evaluate(el => getComputedStyle(el).backgroundColor);
  const darkBar = await bar.evaluate(el => getComputedStyle(el).backgroundColor);

  await page.getByRole("button", { name: "Light theme" }).click();
  await expect(page.getByRole("button", { name: "Light theme" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const light = await plate.evaluate(el => ({
    bg: getComputedStyle(el).backgroundColor,
    text: getComputedStyle(el).color,
    title: getComputedStyle(el.querySelector(".t-h1")!).color,
  }));
  expect(light.bg).toBe(site.bg);
  expect(light.text).toBe(site.text);
  expect(light.title).toBe(site.text);
  expect(light.bg).not.toBe(darkPlate);
  // The gallery's own frame does not change
  expect(await bar.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(darkBar);
  // The choice is kept, like the Footer's switch
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
