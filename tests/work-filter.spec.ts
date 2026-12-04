import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { filterLeftAligned } from "./work-filter-align";

/* The Work filter matches a card on its project's tags plus every tag on its
   case study page (filterTags in src/data/case-studies.ts); the card itself
   still shows at most 3 of the project's own tags. */

const work = JSON.parse(readFileSync("src/data/work.json", "utf8"));
const pages = Object.fromEntries(
  readdirSync("src/data/case-studies").filter(f => f.endsWith(".json")).map(f => {
    const s = JSON.parse(readFileSync(`src/data/case-studies/${f}`, "utf8"));
    return [s.slug, s.tags as string[]];
  }),
);

test("every Work card's filter tags hold its project's tags and its case study page's", async ({ page }) => {
  await page.goto("/work/");
  for (const p of [...work.featured, ...work.projects]) {
    const slug = p.href?.match(/^\/work\/([^/]+)\/$/)?.[1];
    const want = new Set<string>([...p.tags, ...(slug ? pages[slug] ?? [] : [])]);
    const card = page.locator(".image-grid .image-text", { has: page.locator(`.image-text__name:text-is("${p.title}")`) }).first();
    const got = ((await card.getAttribute("data-tags")) ?? "").split(" ").filter(Boolean);
    expect(new Set(got), p.title).toEqual(want);
  }
});

for (const tag of ["brand-strategy", "digital"]) {
  test(`Forsyth Barr shows under ${tag} (a tag on its page, not on its card)`, async ({ page }) => {
    await page.goto(`/work/?tag=${tag}`);
    const item = page.locator(".image-grid__list > li", { hasText: "Forsyth Barr" });
    await expect(item).toBeVisible();
    await expect(item.locator(".tag")).toHaveCount(3);
  });
}

/* A tag renamed in Figma keeps its old address working: every redirect in
   tag-redirects.json selects its new tag and rewrites ?tag= in place. */
const redirects: { from: string; to: string }[] = JSON.parse(readFileSync("src/data/tag-redirects.json", "utf8"));
const tagLabels: Record<string, string> = Object.fromEntries(JSON.parse(readFileSync("src/data/tags.json", "utf8")).map((t: { slug: string; label: string }) => [t.slug, t.label]));
test("old tag addresses show their renamed tag (?tag=graphic-design is Design)", async ({ page }) => {
  expect(redirects).toContainEqual({ from: "graphic-design", to: "design" });
  for (const { from, to } of redirects) {
    await page.goto(`/work/?tag=${from}`);
    await expect(page.locator(`button[data-filter="${to}"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(`button[data-filter="${to}"]`)).toHaveText(tagLabels[to]);
    expect(new URL(page.url()).searchParams.get("tag"), from).toBe(to);
  }
});

// Rows start at the left edge at 320, 375, 640 and 1280 (Figma Filter, 2 Dec)
filterLeftAligned();
