import { test, expect } from "@playwright/test";
import { newWorkCard, normTitle, pageForCard } from "../scripts/pull-case-studies.mjs";

/* The Figma pull adds a Work card that work.json doesn't have yet only when a
   case study page has the card's title (newWorkCard in
   scripts/pull-case-studies.mjs), so a new card's link can't break. A card
   with no page returns null, and the pull stops on it. */

const pages = new Map(
  [["forsyth-barr", "Forsyth Barr"], ["reds", "QT Hotels — Reds"], ["rest-superannuation", "Rest Superannuation"]]
    .map(([slug, title]) => [normTitle(title), slug]),
);

test("a card with a case study page of the same title is added, linked to it", () => {
  expect(newWorkCard({ title: "Forsyth Barr", subtitle: "Next generation investment", pages })).toEqual({
    slug: "forsyth-barr",
    title: "Forsyth Barr",
    subtitle: "Next generation investment",
    tags: [],
    image: { src: "/assets/img/work/forsyth-barr.webp", alt: "Forsyth Barr", width: 0, height: 0 },
    href: "/work/forsyth-barr/",
  });
});

test("titles match as the Work links do: case, dashes and a trailing full stop", () => {
  expect(pageForCard("forsyth barr.", pages)).toBe("forsyth-barr");
  expect(pageForCard("QT Hotels - Reds", pages)).toBe("reds");
  expect(pageForCard("Rest", pages), "override").toBe("rest-superannuation");
});

test("a card with no case study page is not added (the pull stops)", () => {
  expect(newWorkCard({ title: "Auckland Rugby League", subtitle: "A brand for the future", pages })).toBeNull();
  expect(pageForCard("Auckland Rugby League", pages)).toBeNull();
});

test("an override to a page that isn't there links nothing", () => {
  expect(pageForCard("Rest", new Map())).toBeNull();
});
