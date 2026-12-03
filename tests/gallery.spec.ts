import { test, expect } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
    /* A Matter file Simon hasn't added yet (public/fonts/matter/) is a known
       404 and is ignored; once the file is there, a failure counts again. */
    const missingFont = (url: string) => {
      const path = new URL(url, "http://localhost").pathname;
      return path.startsWith("/fonts/matter/") && !existsSync(`public${path}`);
    };
    page.on("console", m => { if (m.type() === "error" && !missingFont(m.location().url)) problems.push(m.text()); });
    page.on("pageerror", e => problems.push(e.message));
    page.on("requestfailed", r => { if (!missingFont(r.url())) problems.push(`request failed: ${r.url()}`); });
    page.on("response", r => { if (r.status() >= 400 && !missingFont(r.url())) problems.push(`${r.status()} ${r.url()}`); });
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
  const plate = page.locator("#page-sections-header .g-plate").first();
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

/* Every specimen (plate) in a row, measured inside the width preview frame.
   Rows of small samples used to cap each specimen at 400px, so only the wide
   rows near the top followed the width switch. */
const plateWidths = (row: import("@playwright/test").Locator) =>
  row.locator(".g-plate").evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().width)));

test("at 640, specimens below Nav and in the last rows are exactly 640 wide", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/components/");
  await page.getByRole("button", { name: "640 px wide", exact: true }).click();
  const frame = page.frameLocator("iframe");
  const ids = ["site-wide-menuLinks", "page-sections-offices", "site-wide-footer"];
  // and the last row on the page, whichever it is
  ids.push(await frame.locator("[data-gallery-entry]").last().getAttribute("id") as string);
  for (const id of ids) {
    const widths = await plateWidths(frame.locator(`#${id}`));
    expect(widths.length, `${id} has specimens`).toBeGreaterThan(0);
    expect(widths, `${id} specimens`).toEqual(widths.map(() => 640));
  }
});

for (const w of [1280, 640, 320]) {
  test(`at ${w}, every specimen in every row is exactly ${w} wide, with no sideways page scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/components/?w=${w}`);
    const frame = page.frameLocator("iframe");
    await expect(frame.locator("[data-gallery-entry]").last()).toBeAttached();
    const wrong = await frame.locator(".g-plate").evaluateAll((els, w) => els
      .map(el => ({ row: el.closest("[data-gallery-entry]")!.id, width: Math.round(el.getBoundingClientRect().width) }))
      .filter(p => p.width !== w), w);
    expect(wrong).toEqual([]);
    expect(await frame.locator("html").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  });
}

test("at Fit, every specimen uses the full width of the stage", async ({ page }) => {
  for (const width of [1440, 900, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/components/");
    const stage = await page.locator(".g-stage").evaluate(el => Math.round(el.getBoundingClientRect().width));
    // Below 1280 the stage is the whole window; from 1280 the index sits beside it
    if (width < 1280) expect(stage).toBe(width);
    const wrong = await page.locator(".g-plate").evaluateAll((els, stage) => els
      .map(el => ({ row: el.closest("[data-gallery-entry]")!.id, width: Math.round(el.getBoundingClientRect().width) }))
      .filter(p => p.width !== stage), stage);
    expect(wrong, `at ${width}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

test("awkward content scrolls sideways inside its specimen; it is not clipped", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/components/?w=320");
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("[data-gallery-entry]").last()).toBeAttached();
  const plates = await frame.locator(".g-plate").evaluateAll(els => els.map(el => ({
    overflow: getComputedStyle(el).overflowX, wider: el.scrollWidth > el.clientWidth,
  })));
  // Every specimen is its own sideways scroller, and some awkward content does need it at 320
  expect(plates.every(p => p.overflow === "auto")).toBe(true);
  expect(plates.some(p => p.wider)).toBe(true);
  // Each row's strip of states also scrolls sideways, inside the row
  const strips = await frame.locator(".g-row__states").evaluateAll(els => els.map(el => getComputedStyle(el).overflowX));
  expect(strips.every(o => o === "auto")).toBe(true);
});
