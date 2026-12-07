import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pages } from "./pages";

/* Each page starts in the Tokens mode (Light / Dark) its Figma page component
   is set to (src/data/page-themes.json, written by the Figma pull). The
   visitor's own choice, made with the Nav switch and saved in localStorage,
   wins on every page. */

const themes: Record<string, "light" | "dark"> = JSON.parse(readFileSync("src/data/page-themes.json", "utf8"));
const addressOf = (path: string) => new URL(path, "http://x").pathname.replace(/\/?$/, "/");

test("every page in tests/pages.ts has a Figma theme, except the gallery", () => {
  const missing = pages.map(p => addressOf(p.path)).filter(a => a !== "/components/" && !themes[a]);
  expect(missing).toEqual([]);
});

for (const { name, path } of pages) {
  const address = addressOf(path);
  const expected = address === "/components/" ? "dark" : themes[address];
  test(`${name} starts in its Figma theme (${expected})`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", expected);
  });

  test(`${name}: the theme is in the built HTML, so the page never paints in the other theme`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    expect(html).toMatch(new RegExp(`<html[^>]*data-theme="${expected}"`));
  });
}

test("a saved choice wins on every page, whatever the page's Figma theme", async ({ page }) => {
  const dark = Object.keys(themes).find(a => themes[a] === "dark")!;
  // Every page may be Dark (Figma, 7 Dec): then the choice is checked against a Dark page only
  const light = Object.keys(themes).find(a => themes[a] === "light") ?? dark;
  await page.goto(dark);
  await page.evaluate(() => localStorage.setItem("dc-theme", "light"));
  await page.goto(dark);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.evaluate(() => localStorage.setItem("dc-theme", "dark"));
  await page.goto(light);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the Nav switch flips the theme, saves it, and the next page keeps it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const dark = Object.keys(themes).find(a => themes[a] === "dark")!;
  // Every page may be Dark (Figma, 7 Dec): then the choice is checked against a Dark page only
  const light = Object.keys(themes).find(a => themes[a] === "light") ?? dark;
  await page.goto(dark);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const toggle = page.locator(".theme-toggle:visible").first();
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light mode");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
  expect(await page.evaluate(() => localStorage.getItem("dc-theme"))).toBe("light");

  // A Light page after choosing dark: the choice wins
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("dc-theme"))).toBe("dark");
  await page.goto(light);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".theme-toggle:visible").first()).toHaveAttribute("aria-label", "Switch to light mode");
});
