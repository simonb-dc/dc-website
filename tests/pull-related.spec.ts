import { test, expect } from "@playwright/test";
import { normTitle, relatedCards, relatedLoop } from "../scripts/pull-case-studies.mjs";

/* The Figma pull's "More work" rules (scripts/pull-case-studies.mjs): each
   card's title is matched to a case study page as Work cards are (title rules
   and overrides), and a page is blocked when a card matches no page, links to
   its own page, or both cards link to the same page. The pages' first cards
   must form one loop through every page, or nothing is written. */

const pages = new Map([
  ["Octagon", "octagon"],
  ["Tax Traders", "tax-traders"],
  ["Rest Superannuation", "rest-superannuation"],
  ["QT Hotels — Reds", "reds"],
  ["Govt.nz app", "govt-nz-app"],
].map(([title, slug]) => [normTitle(title), slug]));

test("cards link by title, with the Work page's title rules and overrides", () => {
  expect(relatedCards("octagon", ["Tax Traders", "Govt.nz App"], pages)).toEqual({ links: ["tax-traders", "govt-nz-app"], errors: [] });
  expect(relatedCards("octagon", ["Rest", "QT Hotels - Reds"], pages)).toEqual({ links: ["rest-superannuation", "reds"], errors: [] });
});

test("a card that matches no page blocks the page", () => {
  const { links, errors } = relatedCards("octagon", ["Tax Traders", "Nobody"], pages);
  expect(links).toEqual(["tax-traders", null]);
  expect(errors).toEqual(['More work card "Nobody" matches no case study page']);
});

test("a card that links to its own page blocks the page", () => {
  expect(relatedCards("octagon", ["Octagon", "Tax Traders"], pages).errors).toEqual(['More work card "Octagon" links to its own page (/work/octagon/)']);
});

test("two cards that link to the same page block the page", () => {
  expect(relatedCards("octagon", ["Rest", "Rest Superannuation"], pages).errors).toEqual(['both More work cards ("Rest", "Rest Superannuation") link to /work/rest-superannuation/']);
});

test("a More work block without exactly two cards blocks the page", () => {
  expect(relatedCards("octagon", ["Tax Traders"], pages).errors).toEqual(["the More work block holds 1 cards, not 2"]);
  expect(relatedCards("octagon", ["Tax Traders", "Rest", "Govt.nz app"], pages).errors).toEqual(["the More work block holds 3 cards, not 2"]);
});

test("first cards that form one loop pass, and the loop is printed from the first slug", () => {
  expect(relatedLoop({ octagon: "tax-traders", "tax-traders": "reds", reds: "octagon" })).toEqual({ loop: ["octagon", "tax-traders", "reds", "octagon"] });
});

test("two smaller loops fail", () => {
  expect(relatedLoop({ a: "b", b: "a", c: "d", d: "c" }).error).toBe("the loop a → b → a misses c, d");
});

test("a loop that skips a page fails", () => {
  expect(relatedLoop({ a: "b", b: "a", c: "a" }).error).toContain("misses c");
});

test("a page with no first card (an old file kept) fails", () => {
  expect(relatedLoop({ a: "b", b: null }).error).toContain("/work/b/ has no first More work card");
});

test("a first card that links to a page the site doesn't build fails", () => {
  expect(relatedLoop({ a: "b", b: "z" }).error).toContain("/work/z/, which isn't a case study page");
});

test("a chain that circles back before the start fails", () => {
  expect(relatedLoop({ a: "b", b: "c", c: "b" }).error).toBe("the first cards go round a smaller loop, b → c → b, that never returns to a");
});

test("a page whose first card is itself fails", () => {
  expect(relatedLoop({ a: "a", b: "a" }).error).toContain("misses b");
});
