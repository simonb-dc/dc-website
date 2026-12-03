import { test, expect, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

/* Team Section ("Who you'll hear from", Figma Location × Responsive, 3 Dec).
   Each location tab shows that location's person and photo (team.json, pulled
   from the Team Section variants: npm run pull:figma). Clicking a tab, the
   arrow keys and the contact form's location choice switch the card. */

type Person = { id: string; label: string; name: string; role: string[]; image: { src: string; alt: string } };
const team: Person[] = JSON.parse(readFileSync("src/data/team.json", "utf8"));

async function expectShows(page: Page, panel: Locator, p: Person) {
  await expect(panel.locator("[data-team-name]")).toHaveText(p.name);
  await expect(panel.locator("[data-team-role]")).toHaveText(p.role.join(""));
  const img = panel.locator("[data-team-img] img");
  await expect(img).toHaveAttribute("src", p.image.src);
  await expect(img).toHaveAttribute("alt", p.name);
  await expect(img).toHaveAttribute("width", "384");
  await expect(page.getByRole("tab", { name: p.label })).toHaveAttribute("aria-selected", "true");
  await expect(panel).toHaveAttribute("aria-labelledby", `tab-${p.id}`);
  // The photo loads (no broken image)
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(384);
}

test("every location has its own person and photo, with the name as alt text", () => {
  expect(team.map(p => p.id)).toEqual(["NZ", "AU", "SG", "HK"]);
  expect(new Set(team.map(p => p.name)).size).toBe(team.length);
  expect(new Set(team.map(p => p.image.src)).size).toBe(team.length);
  for (const p of team) expect(p.image.alt).toBe(p.name);
});

for (const width of [320, 640, 1280]) {
  test(`tabs swap the person and photo at ${width}px (click and arrow keys)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/contact/");
    const panel = page.getByRole("tabpanel");
    await expectShows(page, panel, team[0]);

    for (const p of team) {
      await page.getByRole("tab", { name: p.label }).click();
      await expectShows(page, panel, p);
    }

    // Arrow keys move between tabs, wrap round, and keep focus on the selected tab
    await page.getByRole("tab", { name: team[0].label }).click();
    for (const i of [1, 2, 3, 0]) {
      await page.keyboard.press("ArrowRight");
      await expectShows(page, panel, team[i]);
      await expect(page.getByRole("tab", { name: team[i].label })).toBeFocused();
    }
    await page.keyboard.press("ArrowLeft");
    await expectShows(page, panel, team[3]);
    await expect(page.getByRole("tab", { name: team[3].label })).toBeFocused();
    // Only the selected tab is in the tab order
    await expect(page.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
    // The panel itself takes focus (it holds nothing focusable), as the ARIA tabs pattern recommends
    await expect(panel).toHaveAttribute("tabindex", "0");
  });
}

test("choosing a location in the contact form switches the card", async ({ page }) => {
  await page.goto("/contact/");
  const panel = page.getByRole("tabpanel");
  for (const p of [...team.slice(1), team[0]]) {
    await page.locator(`input[name="location"][value="${p.id}"]`).check({ force: true });
    await expectShows(page, panel, p);
  }
});
