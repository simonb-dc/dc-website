import { test, expect, type Page } from "@playwright/test";

/* Hover looks only on screens that can hover. iOS Safari keeps :hover on an element after a tap
   until the next tap elsewhere, so an unguarded hover rule leaves its look stuck on (the theme
   switch showed both dots filled). Every :hover rule in the site styles sits in @media (hover:hover). */

const filled = (page: Page) =>
  page.locator(".theme-toggle:visible .theme-toggle__dot").evaluateAll(els =>
    els.map(e => getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)"));

// Component styles load only on the pages that use the component, so this reads the component
// gallery, which renders every component (tests/gallery.spec.ts), and skips the gallery's own
// chrome (its cascade layer).
test("every :hover rule in the site styles is inside @media (hover: hover)", async ({ page }) => {
  await page.goto("/components/");
  const unguarded = await page.evaluate(() => {
    const out: string[] = [];
    let found = 0;
    const walk = (rules: CSSRuleList, guarded: boolean) => {
      for (const r of rules) {
        if (r instanceof CSSLayerBlockRule && r.name === "gallery") continue;
        if (r instanceof CSSMediaRule) walk(r.cssRules, guarded || /\(\s*hover\s*:\s*hover\s*\)/.test(r.conditionText));
        else if (r instanceof CSSStyleRule && r.selectorText.includes(":hover")) { found++; if (!guarded) out.push(r.selectorText); }
        else if (r instanceof CSSGroupingRule) walk(r.cssRules, guarded); // @layer, @supports
      }
    };
    for (const sheet of document.styleSheets) {
      try { walk(sheet.cssRules, false); } catch { /* cross-origin sheet */ }
    }
    return { out, found };
  });
  expect(unguarded.found, "the site's :hover rules were read").toBeGreaterThan(0);
  expect(unguarded.out).toEqual([]);
});

test.describe("touch screen", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("a hovered (tapped) theme switch still fills only the current theme's dot", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches), "touch emulation gives (hover: none)").toBe(true);
    const toggle = page.locator(".theme-toggle:visible");
    await toggle.hover();
    expect(await toggle.evaluate(e => e.matches(":hover"))).toBe(true);
    await expect.poll(() => filled(page)).toEqual([false, true]); // dark theme: the dark dot
    await toggle.tap();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await toggle.hover();
    await expect.poll(() => filled(page)).toEqual([true, false]);
  });
});

test("mouse: hovering the theme switch fills both dots", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(true);
  await page.locator(".theme-toggle:visible").hover();
  await expect.poll(() => filled(page)).toEqual([true, true]);
});
