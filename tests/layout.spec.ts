import { test, expect } from "@playwright/test";
import { pages, widths, type Frame } from "./pages";
import { settle } from "./helpers";

/* The Layout rules page in the DC Design System Figma library
   (Cqgnv95u1nRFuvZmxSLy0S), as numbers. These are written out here on
   purpose rather than read from tokens.css, so a token that drifts from the
   rules is caught too. */
const margin: Record<Frame, number> = { desktop: 32, tablet: 24, mobile: 20 };
const maxWidth: Record<string, Record<Frame, number>> = {
  full: { desktop: 1512, tablet: 1512, mobile: 1512 },
  large: { desktop: 1000, tablet: 740, mobile: 740 },
  medium: { desktop: 800, tablet: 590, mobile: 590 },
  small: { desktop: 600, tablet: 440, mobile: 440 },
};
const padding: Record<string, Record<Frame, number>> = {
  compact: { desktop: 48, tablet: 32, mobile: 24 },
  standard: { desktop: 64, tablet: 48, mobile: 32 },
  feature: { desktop: 96, tablet: 64, mobile: 48 },
  statement: { desktop: 128, tablet: 96, mobile: 64 },
};
/* Blocks whose Figma padding no rhythm gives (Section `pad`), top and bottom */
const all = (n: number): Record<Frame, number> => ({ desktop: n, tablet: n, mobile: n });
const pads: Record<string, { top: Record<Frame, number>; bottom: Record<Frame, number> }> = {
  quote: { top: padding.standard, bottom: padding.feature }, // Spacing/lg top, Spacing/xl bottom
  "contact-first": { top: { desktop: 64, tablet: 48, mobile: 48 }, bottom: all(0) }, // Contact page
  offices: { top: padding.feature, bottom: padding.compact }, // Contact page: Spacing/md below
  filter: { top: all(0), bottom: padding.compact }, // Work Filter (78:10979): Spacing/none top, Spacing/md bottom
};
const footerTop = padding.feature;
// Home "What we do" uses Spacing/3xl directly (no Section rhythm covers it)
const whatWeDo: Record<Frame, number> = { desktop: 160, tablet: 128, mobile: 80 };

for (const { name, path } of pages) {
  for (const { width, frame } of widths) {
    test(`${name} at ${width}px: sections follow the layout rules`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await settle(page);

      const m = await page.evaluate(() => {
        const px = (v: string) => parseFloat(v) || 0;
        const main = document.querySelector("main")!;
        const children = [...main.children].filter(el => el.tagName !== "SCRIPT" && !el.hasAttribute("hidden"));
        const footer = document.querySelector("footer")!;
        return {
          pageWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          footerTop: px(getComputedStyle(footer).paddingTop),
          mainBottom: main.getBoundingClientRect().bottom,
          footerStart: footer.getBoundingClientRect().top,
          nonSections: children.filter(el => !el.hasAttribute("data-section")).map(el => el.outerHTML.slice(0, 80)),
          sections: children.filter(el => el.hasAttribute("data-section")).map(el => {
            const s = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            const content = el.querySelector(":scope > .section__content")!;
            const c = content.getBoundingClientRect();
            return {
              label: el.id || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.className,
              width: el.getAttribute("data-width")!,
              rhythm: el.getAttribute("data-rhythm")!,
              flush: el.getAttribute("data-flush"),
              whatWeDo: el.getAttribute("data-spacing") === "3xl",
              pad: el.getAttribute("data-pad"),
              left: r.left, right: r.right, top: r.top, bottom: r.bottom,
              padTop: px(s.paddingTop), padBottom: px(s.paddingBottom),
              padLeft: px(s.paddingLeft), padRight: px(s.paddingRight),
              contentLeft: c.left, contentRight: c.right, contentWidth: c.width,
              scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
            };
          }),
        };
      });

      expect(m.scrollWidth, "page scrolls sideways").toBeLessThanOrEqual(m.pageWidth);
      expect(m.nonSections, "everything in <main> sits in a Section").toEqual([]);
      expect(m.sections.length, "page has sections").toBeGreaterThan(0);
      expect.soft(m.footerTop, "Footer top padding is Spacing/xl").toBe(footerTop[frame]);
      expect.soft(Math.round(m.footerStart - m.mainBottom), "last section ends where the Footer starts").toBe(0);

      m.sections.forEach((s, i) => {
        const at = `${s.label} (${s.width}, ${s.rhythm})`;
        const last = i === m.sections.length - 1;
        expect.soft(maxWidth[s.width], `${at}: known width`).toBeDefined();
        expect.soft(padding[s.rhythm], `${at}: known rhythm`).toBeDefined();
        if (s.pad) expect.soft(pads[s.pad], `${at}: known pad ${s.pad}`).toBeDefined();
        if (!maxWidth[s.width] || !padding[s.rhythm]) return;

        // The section fills the page and its side padding is the screen margin
        expect.soft(Math.round(s.left), `${at}: starts at the page edge`).toBe(0);
        expect.soft(Math.round(s.right), `${at}: ends at the page edge`).toBe(m.pageWidth);
        expect.soft(s.padLeft, `${at}: left margin`).toBe(margin[frame]);
        expect.soft(s.padRight, `${at}: right margin`).toBe(margin[frame]);

        // Width caps the content, and the content is centred
        const expected = Math.min(maxWidth[s.width][frame], m.pageWidth - 2 * margin[frame]);
        expect.soft(Math.abs(s.contentWidth - expected), `${at}: content width ${s.contentWidth} should be ${expected}`).toBeLessThan(1);
        const gapLeft = s.contentLeft - s.left;
        const gapRight = s.right - s.contentRight;
        expect.soft(Math.abs(gapLeft - gapRight), `${at}: content centred (${gapLeft} left, ${gapRight} right)`).toBeLessThan(1);
        expect.soft(s.scrollWidth, `${at}: nothing overflows the section`).toBeLessThanOrEqual(s.clientWidth);

        // Rhythm: equal top and bottom padding (a last section keeps its bottom
        // padding unless Figma has none: Contact is flush at the bottom), none on a side the
        // Section marks as flush (data-flush), and a block's own Figma padding where it has one (data-pad)
        const own = s.pad ? pads[s.pad] : undefined;
        const pad = s.whatWeDo ? whatWeDo[frame] : padding[s.rhythm][frame];
        const flushTop = s.flush === "top" || s.flush === "both", flushBottom = s.flush === "bottom" || s.flush === "both";
        expect.soft(s.padTop, `${at}: top padding`).toBe(flushTop ? 0 : own ? own.top[frame] : pad);
        expect.soft(s.padBottom, `${at}: bottom padding`).toBe(flushBottom ? 0 : own ? own.bottom[frame] : pad);

        // Sections stack with no gap between them
        if (!last) expect.soft(Math.round(m.sections[i + 1].top - s.bottom), `${at}: no gap to the next section`).toBe(0);
      });
    });
  }
}

/* Profile (Figma Tablet variant, 1:2143): the supporting image overlaps the
   portrait's bottom-left by 16 on Tablet. Between 640 and 1279 wide it must
   never pass the screen's edge or make the page scroll sideways. */
test("Profile: the supporting image stays on screen from 640 to 1279 wide", async ({ page }) => {
  await page.goto("/andy-brown/");
  for (const width of [640, 641, 703, 704, 800, 960, 1100, 1279]) {
    await page.setViewportSize({ width, height: 900 });
    const m = await page.evaluate(() => {
      const r = document.querySelector(".profile__support")!.getBoundingClientRect();
      return { left: r.left, right: r.right, width: r.width, inner: window.innerWidth, scroll: document.documentElement.scrollWidth };
    });
    expect.soft(m.width, `${width}px: the supporting image shows`).toBeGreaterThan(0);
    expect.soft(m.left, `${width}px: left edge on screen`).toBeGreaterThanOrEqual(0);
    expect.soft(m.right, `${width}px: right edge on screen`).toBeLessThanOrEqual(m.inner);
    expect.soft(m.scroll, `${width}px: no sideways scroll`).toBeLessThanOrEqual(m.inner);
  }
});

/* Adapts by design (Figma, 2 Dec): blocks with no breakpoint variant drop
   columns the way Figma's wrapping auto layout does. Each column has a
   minimum width bound to a Spacing token (Spacing/8xl: 320 / 288 / 192;
   Wider Team rows Spacing/10xl: 448 / 384 / 256); the columns sit side by
   side exactly when all of them fit at that minimum with the block's gap,
   and stack below that. Checked at widths either side of each threshold. */
const minWidth: Record<string, Record<Frame, number>> = {
  "8xl": { desktop: 320, tablet: 288, mobile: 192 },
  "10xl": { desktop: 448, tablet: 384, mobile: 256 },
};
const adapts = [
  { path: "/work/forsyth-barr/", block: ".grid-1x2", items: ":scope > .grid-1x2__col:not(.grid-1x2__col--empty)", min: "8xl" },
  { path: "/work/forsyth-barr/", block: ".cs-double", items: ":scope > .cs-figure", min: "8xl" },
  { path: "/about-us/", block: ".grid-1x3", items: ":scope > .grid-1x3__col", min: "8xl" },
  { path: "/about-us/", block: ".acc-img", items: ":scope > .acc-img__text, :scope > .acc-img__img", min: "8xl" },
  { path: "/about-us/", block: ".footer__top", items: ":scope > *", min: "8xl" },
  { path: "/about-us/", block: ".footer__bottom", items: ":scope > *", min: "8xl" },
  { path: "/about-us/", block: ".wider__list", items: ":scope > *", min: "10xl", max: 2 },
];
const frameAt = (w: number): Frame => (w >= 1280 ? "desktop" : w >= 640 ? "tablet" : "mobile");
for (const a of adapts) {
  test(`${a.block} on ${a.path} wraps at Figma's minimum column width`, async ({ page }) => {
    await page.goto(a.path);
    for (const width of [320, 375, 500, 640, 660, 700, 800, 1000, 1279, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const m = await page.evaluate(({ block, items }) => {
        const all = [...document.querySelectorAll(block)].filter(b => (b as HTMLElement).offsetParent);
        return all.map(b => {
          const cs = getComputedStyle(b);
          const kids = [...b.querySelectorAll(items)].filter(k => (k as HTMLElement).offsetParent || getComputedStyle(k).display !== "none")
            .map(k => k.getBoundingClientRect()).filter(r => r.width > 0);
          // On the first row: beside the first column (overlapping it vertically; Footer aligns its columns to the bottom)
          const perRow = kids.filter(r => r.top < kids[0].bottom - 1 && r.bottom > kids[0].top + 1).length;
          return { content: b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), gap: parseFloat(cs.columnGap) || 0, n: kids.length, perRow };
        });
      }, a);
      for (const [i, b] of m.entries()) {
        if (b.n < 2) continue;
        const min = minWidth[a.min][frameAt(width)];
        const want = Math.max(1, Math.min(a.max ?? b.n, Math.floor((b.content + b.gap) / (min + b.gap))));
        // Flex wrap puts as many as fit on the first row; a grid of rows of two (Wider Team) the same
        expect.soft(b.perRow, `${a.block} #${i + 1} at ${width}px (content ${b.content}, min ${min}, gap ${b.gap}): columns per row`).toBe(Math.min(want, b.n));
      }
    }
  });
}

/* Grid 1x2 with an empty column (Tax Traders): from 1280 the empty column is
   128 tall, as Figma's page component draws the empty slot, and the other
   column keeps its half (the right). Below 1280 Figma's Tablet and Mobile
   previews hide the empty slot (I609:36071;501:12971 on all-blacks-silver-fern),
   so the other column starts at the top, full width. */
test("Grid 1x2 with an empty column: the content keeps its half from 1280; below, the empty slot isn't drawn", async ({ page }) => {
  await page.goto("/work/tax-traders/");
  for (const width of [320, 375, 640, 671, 672, 1000, 1279, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const m = await page.evaluate(() => {
      const g = [...document.querySelectorAll(".grid-1x2")].find(b => b.querySelector(":scope > .grid-1x2__col--empty:first-child"))!;
      const cs = getComputedStyle(g), r = g.getBoundingClientRect(), c = g.querySelector(":scope > .grid-1x2__col:not(.grid-1x2__col--empty)")!.getBoundingClientRect();
      const left = r.left + parseFloat(cs.paddingLeft), content = g.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { content, gap: parseFloat(cs.columnGap), x: c.left - left, w: c.width, top: c.top - r.top - parseFloat(cs.paddingTop) };
    });
    // Figma's Tablet and Mobile previews hide the empty slot; the page component (1280) draws it
    const both = frameAt(width) === "desktop";
    const half = (m.content - m.gap) / 2;
    expect.soft(Math.round(m.top), `${width}px: content top`).toBe(0);
    expect.soft(Math.round(m.x), `${width}px: content x`).toBe(both ? Math.round(half + m.gap) : 0);
    expect.soft(Math.round(m.w), `${width}px: content width`).toBe(Math.round(both ? half : m.content));
  }
});

/* Image Grid (Figma 1:1958): columns and row gap per breakpoint variant.
   Desktop 1:1961: 4 columns, row gap Spacing/md 48. Tablet 1:1976: 3, Spacing/md 32.
   Mobile 1:1991: 1 column, row gap Spacing/xl 48. Column gap Spacing/xs (24 / 16 / 12). */
test("Image Grid: Figma's columns, row gap and column gap at each breakpoint", async ({ page }) => {
  await page.goto("/work/");
  const want: Record<Frame, { cols: number; row: number; col: number }> = {
    desktop: { cols: 4, row: 48, col: 24 }, tablet: { cols: 3, row: 32, col: 16 }, mobile: { cols: 1, row: 48, col: 12 },
  };
  for (const width of [320, 375, 639, 640, 1279, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const m = await page.evaluate(() => {
      const list = document.querySelector(".image-grid__list")!;
      const cs = getComputedStyle(list);
      const items = [...list.children].filter(k => (k as HTMLElement).offsetParent).map(k => k.getBoundingClientRect());
      const firstRow = items.filter(r => Math.abs(r.top - items[0].top) < 1);
      const secondTop = items.find(r => r.top > items[0].bottom)?.top;
      return { cols: firstRow.length, tracks: cs.gridTemplateColumns.split(" ").length, rowGap: secondTop! - Math.max(...firstRow.map(r => r.bottom)), col: parseFloat(cs.columnGap) };
    });
    const w = want[frameAt(width)];
    expect.soft(m.tracks, `columns at ${width}px`).toBe(w.cols);
    expect.soft(m.cols, `cards on the first row at ${width}px`).toBe(w.cols);
    expect.soft(m.rowGap, `row gap at ${width}px`).toBeCloseTo(w.row, 0);
    expect.soft(m.col, `column gap at ${width}px`).toBe(w.col);
  }
});
