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

test("a lazy photo fades in and ends at opacity 1 after scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/work/");
  await expect(page.locator("html")).toHaveClass(/motion-ready/);
  const img = page.locator("main img[data-fade][loading=lazy]").last();
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveClass(/is-loaded/);
  await expect(img).toHaveCSS("opacity", "1");
});

test("a broken photo still shows", async ({ page }) => {
  await page.route("**/assets/img/work/**", route => route.fulfill({ status: 404, body: "" }));
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/work/");
  await expect(page.locator("html")).toHaveClass(/motion-ready/);
  const img = page.locator("main img[data-fade][src*='/assets/img/work/']").first();
  await expect(img).toHaveClass(/is-loaded/);
  await expect(img).toHaveCSS("opacity", "1");
});
