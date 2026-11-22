# Parity report: Figma page frames vs built site at 1280

Checked 2026-11-22 against `main` at the branch point. Read only: no code, Figma, drift-log or open-items changes.

## How this was made
- **Figma:** every frame on the design pages (Home, About, Leadership, Services, Work, Case studies, Contact) of `jflBE0QjXmZldgiO0i8i8t` whose name starts with `/`. That's 15 frames. The Archive page was not searched. Each was rendered at 1x (1280 wide) with the Figma connector.
- **Built:** `npm run build` + `npm run preview`, Chromium at a 1280 viewport, scale 1. The same settle steps as `tests/helpers.ts` (lazy images loaded, fades finished, video posters showing). Full-page screenshot. Block positions came from `getBoundingClientRect`. No console errors on any page.
- **Theme: dark, not light.** The Figma frames are drawn in dark mode, so the built pages were shot in dark (agreed with Simon during the run). Light mode was not compared.
- **Images:** `docs/parity/<page>.jpg`, Figma on the left and built on the right, top-aligned.
- **"Figma vs built" values** are block heights from Figma metadata vs the DOM, or pixel measurements from the renders. They are accurate to within a few px.

### Rating scale
- **match:** no visible difference apart from the global items below.
- **minor:** spacing, size, colour or content differences. The structure is the same.
- **major:** a block is missing, added or reordered, or the layout is clearly different.

Each page is rated on its own blocks. The shared Nav, Contact block and Footer are rated once, under Shared blocks.

### Global items (listed once, left out of every rating)
- **Font.** Inter stands in for Matter, and Inter sets wider. Text wraps differently in many places. For example: the Home hero intro (Figma 2 lines, 777px; built 2 lines with a different break, 649px), the `/work/` title (Figma 2 lines; built 3 lines in the same 600px box), the About Staff Grid "Group Creative Director/Partner" (built wraps to 2 lines), Wider Team "Business Development Manager", the Services Activate caption, and the profile bios. Most block-height differences of 20 to 60px on text-heavy blocks come from this.
- **Video posters vs Figma stills.** These are the Home hero cards and the feature band.
- **Placeholder or low-res images.** For example, Figma's checkerboard images in the case study Related cards.

## Tax Traders frame changed during the run
At planning time, `/work/tax-traders/` (`1:1704`) was 3260 wide, with 1512 content at x 874. By the time of the render it was **1280 wide** (1216 content), so someone edited it in Figma in between. So the rated comparison is the normal 1280 pair. The 1512 built shot asked for is in `work-tax-traders-1512.jpg` for reference only. No 1512 Figma frame exists any more to compare it with.

## The two `/contact/` frames
`1:1929` and `201:10945` differ by 5 pixels in total, so they are visually identical. Both side-by-sides are included. The drift log already lists the duplicate under "Figma mistakes to fix".

## Shared blocks

| Block | What differs | Figma | Built | In drift log? |
|---|---|---|---|---|
| Nav | Nothing visible | — | — | — |
| Contact block | Gap from the form to "Who you'll hear from" | ~88px | ~134px (block 1393 → 1447) | **New** |
| Contact block | Form fields slightly taller | — | +~3px each | **New** (minor) |
| Footer | Link row pitch | 28px | ~25px (block 530 → 517) | **New** |
| Footer | "Github" label | Github | GitHub | **New** (Figma is likely the typo) |
| Footer | "Department of Internal Affairs" and "Privacy policy" | not underlined | underlined | **New** |

**Ratings:** Nav **match** · Contact block **minor** · Footer **minor**

## Per page

### `/` Home (`1:1252`) → `home.jpg`
| What differs | Figma | Built | In drift log? |
|---|---|---|---|
| Hero logo tiles (Kia, Tencent, ANZ): vertical position | about 244px from the card top (mid-left edge) | bottom-left corner (487px from top) | **New** |
| Hero logo tile size | ~96px measured in the `192:2905` render | 96px | open-items "Home logo tile size" says Figma is 92. **The render suggests it now matches; the open item may be stale.** |
| Facts row height | ~152px per row (block 584) | 131px (block 522) | Q "Facts row heights" (the log says Home Figma is 117. The frame now draws ~152.) |
| Facts description colour | primary (white) | secondary (grey) | **New** (About's Figma Facts use secondary) |
| Facts links underlined | not underlined | underlined | open-items "Facts link underline" says Figma underlines them (closed, kept). **Figma now shows no underline on Home or About. Check.** |
| Feature video to Contact divider | ~96 | ~192 | Q "Section rhythm" (Home feature video and Home Contact rows, "Gaps this gives") |

**Rating: minor**

### `/about-us/` (`1:1520`) → `about-us.jpg`
| What differs | Figma | Built | In drift log? |
|---|---|---|---|
| Facts row height | ~152px (block 584) | 131px (block 522) | Q "Facts row heights" |
| Facts row 3 "About us →" link | present | missing | **New**. Deliberate in code: `Facts.astro` leaves out links to the current page. |
| Facts links underlined | not underlined | underlined | Same conflict as Home (open-items "Facts link underline") |
| Staff Grid padding | 96 at every size | 96 at 1280 (matches here) | Q "Section rhythm" (differs at other widths only) |
| Wider Team block height | 2128 | 2179 | font (rows wrap) |
| Header, Text Lockup, Grid 1x3, Accordion + Image | match | match | — |

**Rating: minor**

### `/services/` (`1:1576`) → `services.jpg`
| What differs | Figma | Built | In drift log? |
|---|---|---|---|
| Content carousels height | 1645 | 1669 | font (Activate caption wraps to 2 lines) |
| Pill text colour | `Text/Inverse` | `--color-service-on-*` | Q "Services" (not visible in dark at this size) |

**Rating: match**

### `/work/` (`1:1681`) → `work.jpg`
| What differs | Figma | Built | In drift log? |
|---|---|---|---|
| Header height | 356 | 422 | font (title wraps to 3 lines) |
| Work Feature top/bottom padding | 0 | 48 / 48 (block 1458 → 1537) | Q "Section rhythm" (Work Feature row) |
| Tax Traders card subtitle | "…next chapterSubtitle" | "…next chapter" | Q "Figma mistakes to fix" |
| Filter, Image Grid | match | match | — |

**Rating: minor**

### `/work/tax-traders/` (`1:1704`) → `work-tax-traders.jpg` (and `work-tax-traders-1512.jpg`, reference)
| What differs | Figma | Built | In drift log? |
|---|---|---|---|
| Text Lockup tags | 5 tags, one row | 7 tags (+ Content Creation, Motion Design), two rows (block 450 → 493) | **New** (content: `case-studies.json` vs Figma) |
| Case Study Image / Single ratio (all three) | 16:9 (1216×684 full, 1088×612 inset) | 5:3 (1216×729, 1088×653) | **Conflicts with closed Q "Single ratio: now 5:3, as in Figma".** The page frame draws 16:9. |
| Single image block heights | 924 / 852 / 852 | 970 / 894 / 894 | follows from the ratio |
| Quote padding | 64 top, 96 bottom (block 403) | 96 / 96 (block 436) | Q "Section rhythm" (Quote row) |
| Second Grid 1x2 gap | 64 (columns at x 0 and 640, 576 wide) | 64 | Matches at 1280. Q "Case study Grid 1x2 gap" (says Figma uses 96) **may be stale or about another breakpoint.** |
| Related cards | placeholder image, "Subtitle", location "NZ" at right | real image and subtitle, no location label | Q "Related" (spec) + global (placeholder). The missing "NZ" label is **New**. |
| Case Study Image / Double, Grid 1x2 (first) | match | match | — |

**Rating: minor**

### `/contact/` (`1:1929`, and duplicate `201:10945`) → `contact-1-1929.jpg`, `contact-201-10945.jpg`
| What differs | Figma | Built | In drift log? |
|---|---|---|---|
| Title space below Nav | 128 | 96 | Q "Section rhythm" (Contact block row) |
| Contact block height | 1297 | 1414 | Q "Section rhythm" + shared form→team gap (New) |
| Offices "Email" row | on all five cards | absent | Q "Offices Email row" |
| Offices block height | 1097 | 1036 | follows from the Email row |

**Rating: minor**

### Profiles (`1:1769` … `1:1909`) → `<slug>.jpg`
These share one template. The Profile block is 800 wide in both.

| Page | Profile block, Figma → built | What differs | In drift log? |
|---|---|---|---|
| `/andy-brown/` | 763 → 764 | Support image overhang (56 vs 48) | Q "Leadership" |
| `/andrew-smith/` | 820 → 821 | Support image overhang | Q "Leadership" |
| `/jonathan-tillick/` | 801 → 821 | Support image overhang; bio wraps one extra line (font) | Q "Leadership" |
| `/georgie-mccowan/` | 915 → 834 | LinkedIn link missing; overhang | Q "Leadership" (5 URLs to supply) |
| `/katie-tat/` | 801 → 757 | LinkedIn link missing; overhang | Q "Leadership" |
| `/gligor-kotushevski/` | 839 → 795 | LinkedIn link missing; overhang | Q "Leadership" |
| `/geoffrey-ballenden/` | 801 → 757 | LinkedIn link missing; overhang | Q "Leadership" |
| `/lynne-paynter/` | 782 → 719 | LinkedIn link missing; overhang | Q "Leadership" |

**Ratings: minor** on all eight. The only visible differences are the overhang, and the missing LinkedIn on five pages, and both are already logged.

## Summary

| Page | Rating |
|---|---|
| `/` | minor |
| `/about-us/` | minor |
| `/services/` | match |
| `/work/` | minor |
| `/work/tax-traders/` | minor |
| `/contact/` (both frames) | minor |
| `/andy-brown/`, `/andrew-smith/`, `/jonathan-tillick/` | minor |
| `/georgie-mccowan/`, `/katie-tat/`, `/gligor-kotushevski/`, `/geoffrey-ballenden/`, `/lynne-paynter/` | minor |
| Shared: Nav / Contact block / Footer | match / minor / minor |

No page is major. Every structure matches: same blocks, same order.

## New items, not in the drift log (not added; for Simon to decide)
1. Home hero logo tiles sit mid-left in Figma, bottom-left in code.
2. Home Facts descriptions are primary (white) in Figma, secondary in code. About's Figma Facts use secondary.
3. The Home and About Facts links show no underline in Figma, but open-items says Figma underlines them. Check. (Also: Home logo tiles now measure ~96 in Figma, and the second Grid 1x2 gap is 64 at 1280, so the open item on tile size and the drift question on the Grid 1x2 gap may be stale.)
4. About Facts row 3 has no "About us →" link in code. This is deliberate: there are no links to the current page.
5. Case Study Image / Single is drawn 16:9 in the Tax Traders frame, but the closed drift item says 5:3 matches Figma.
6. Tax Traders lockup has 7 tags in code and 5 in Figma.
7. Related cards: Figma shows a location label ("NZ"); code doesn't.
8. Contact block: the gap from the form to "Who you'll hear from" is ~50px larger in code.
9. Footer: link pitch 28 in Figma vs ~25; "Github" vs "GitHub"; legal links underlined in code only.
10. The Tax Traders frame was resized from 3260 to 1280 wide in Figma during this check.
