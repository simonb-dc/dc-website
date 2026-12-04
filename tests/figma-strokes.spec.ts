import { test, expect } from "@playwright/test";
import { measureDom } from "./figma/compare";

/* The Figma match reads a stroke drawn as an inset ring (box-shadow: inset
   0 0 0 1px) as a shape colour, as it reads a border: Figma's .Tags pills
   (1:2424) keep their stroke inside and out of layout, so code draws it that
   way. No Figma token needed. */
test("an inset ring is read as a stroke colour; an outer shadow isn't", async ({ page }) => {
  await page.setContent(`<div data-figma="Block">
    <a style="display:inline-block;box-shadow:inset 0 0 0 1px #404040">ring</a>
    <a style="display:inline-block;box-shadow:0 4px 8px #FF0000">shadow</a></div>`);
  const m = await page.evaluate(measureDom, 0);
  expect(Object.keys(m.sets["shape colours"])).toEqual(["#404040"]);
});
