# Figma drift log

**32 logged changes: 10 not in Figma, 14 differ, 8 unsure.** Four are closed as kept as built (rows 9, 30, 34, 36). Rows that match Figma are removed (row 13 stays: the library still needs a matching Section rhythm), so this is the only Figma ≠ code list. PRs #4 to #28, checked against `main` on 2026-11-16, tidied 2026-11-20 (numbers kept).

How this was made: each merged PR's description and diff was read; changes that affect how the site looks or behaves were checked against the DC-Website Figma file (`jflBE0QjXmZldgiO0i8i8t`, Components page `51:10920`) and the DC Design System library. Nothing was edited in Figma or code.

- **Basis** says how each row was judged. "Checked in Figma" means the node, variable or component description was read. "Per PR/open-items" means the PR or `docs/open-items.md` states the Figma value and it was not re-measured.
- **Unsure** means the Figma side could not be confirmed: motion behaviour has no spec or prototype that was found, and the Layout rules page was not read.
- Where a later PR replaced a change, the row describes what is live now and names both PRs.
- Left out: tooling, docs, gallery-only (#7, #12, #16, #17, #19, #20, #27), content-only changes, and PR #4 (three text-style fixes that bring code in line with Figma). #12 and #16 were opened to check for real changes and had none.
- The theme switch could be drawn from a hidden layer in the Figma Nav; hidden layers were not visible to this check.

| # | PR | What changed | Where in code | Type | In Figma? | Suggested Figma action | Basis |
|---|----|--------------|---------------|------|-----------|------------------------|-------|
| 1 | #23 | New light/dark theme switch in the Nav (and removed from Footer): two 10px outlined dots, 4px gap, filled dot = current theme, hover fills both dots, 56x42px tap area, fast fill transition. Saved choice restored before paint. | Nav.astro; site.css `.theme-toggle*`; BaseLayout.astro | component | No | add variant | Checked in Figma: Nav and Footer show no switch. PR 23 says it is drawn from a hidden two-dot layer (not visible to this check). The dots have no token (the gap is `--base-1`). |
| 2 | #23 | Section option `flush` (top or bottom) removes padding on one side; used under the Home hero and above the Home feature image. | Section.astro; site.css `.section--flush-*` | layout | No | update component | Checked in Figma: Section description lists only width and the four rhythms. |
| 3 | #25 | "Get in touch" CTA label lifts 2px on hover and focus (on top of the underline). | site.css `.cta:hover .cta__label` | state | No | add state | Checked in Figma: CTA hover is the underline only. (The label sits 1px higher in hover only because the underline frame grows from 1px to 3px.) |
| 4 | #15 | Work filter empty state: "No projects match this tag yet." in Body, secondary colour (cannot show today). | ImageGrid.astro; site.css `.image-grid__empty` | component | No | add variant | Checked in Figma: Filter has no empty state. Already in open-items. |
| 5 | #8 | Leadership cards are one link; name gets an animated underline on hover and a rounded focus ring. | site.css `.staff__link`, `.staff__name::after` | state | No | add state | Checked in Figma: Staff Grid has no hover or focus state. |
| 6 | #14 | Carousel arrow hover: circle fills on hover and keyboard focus. | site.css `.arrow` | state | No | add state | Checked in Figma: `.Arrows` has Direction variants only. Already in open-items. |
| 7 | #5, #14 | Wider Team row open state: name underlined while open, body fades in, two-column list leaves space beside an open row. | site.css `.member__*`, `.wider__list` | state | No | add variant | Checked in Figma: `.Team Member` has Open=false only. |
| 8 | #18 | Accordion and Wider Team bodies fade and rise 12px over 300ms on open; height opens instantly, closing is instant. | site.css `.accordion__item[open]`, `.member[open]` | state | No | add state | Checked in Figma: Accordion shows collapsed rows only. See also motion rows below. |
| 9 | #22 | Home hero card photos and the wide feature image are muted looping videos with a poster; paused under reduced motion; portrait videos cropped to 4:3 on mobile. No pause control. | Hero.astro; index.astro; motion.js | component | No | none (closed: no controls, by design; WCAG 2.2.2 logged as an accepted risk in open-items) | Checked in Figma: Hero frame has text only. Per PR/open-items: Figma note says "Animated with DC event photos". Closed by Simon. |
| 10 | #21, #24 | Image loading state: grey `--color-surface-subtle` frame at final size, then opacity fade-in (300ms content photos, 150ms header and profile photos); frame drops after the fade. | site.css MOTION block (`.fade-frame`); motion.js | state | No | document behaviour | Per PR/open-items: PRs say there is no Figma loading frame. #21 header-photo exclusion was replaced by #24. |
| 12 | #6 | The last section above the Footer keeps its bottom padding; Contact is flush at the bottom and Offices has 48/32/24 below, so each page matches its Figma frame. | Section.astro; Contact.astro; Offices.astro | layout | Yes | update component | Checked in Figma: Page template keeps the rhythm; page frames vary (see open-items). |
| 13 | #13, #23 | "What we do" block and the Hero-to-What-we-do gap use `Spacing/3xl` (160/160/80), the same as Figma. Outer and header gaps use tokens, not flat 64 and 24. | WhatWeDo.astro; Hero.astro; site.css `.what-we-do*` | layout | Yes (matches) | add Section rhythm | Checked in Figma: `Spacing/3xl` is 160 / 160 / 80 and `tokens.css` matches (Simon confirmed). No Section rhythm gives it, so it is set directly. |
| 14 | #13 | Hero logo tiles are 96/96/64px; Figma has 92/92/60 (no token). | site.css `.hero__logo` | token | Yes (differs) | add token | Per PR/open-items. |
| 15 | #13 | Hero middle card offset is `--space-lg` (48 at tablet); Figma shows 64. | site.css `.hero__cards` | layout | Yes (differs) | none | Per PR/open-items: open-items says pre-existing; code follows token. |
| 19 | #6 | Facts "About us" link is hidden on the About page (a page does not link to itself). | Facts.astro; about.json | behaviour | Yes (differs) | document behaviour | Per PR/open-items: Figma shows it. |
| 20 | #23 | Facts: mobile keeps two equal columns (Figma: 104px number column); numbers trimmed to cap height; row padding bound to base tokens. | site.css `.fact`, `.fact__value` | layout | Yes (differs) | none | Per PR/open-items: no token matches 104px. |
| 21 | #5 | Leadership order is the same at every breakpoint; Figma tablet moves Katie Tat to row 2. | StaffGrid.astro; leadership.json | layout | Yes (differs) | none | Per PR/open-items. |
| 22 | #5, #6 | Mobile Grid 1x3 text columns wrap to screen width (Figma: fixed 427px, runs off screen); tablet columns 590 wide. | site.css `.grid-1x3`, `.text-column` | layout | Yes (differs) | update component | Per PR/open-items. |
| 23 | #8 | Profile page: supporting image overlap 48px (Figma 56), clamped so it never clips between 640 and ~704px; hidden on mobile; bio-to-link gap bound to a token (Figma raw 24px). | site.css `.profile__*` | layout | Yes (differs) | add token | Per PR/open-items. |
| 24 | #8 | Profile Back and LinkedIn are links, not buttons; label "LinkedIn" (Figma "Linkedin", also in the Footer). | Profile.astro | component | Yes (differs) | update component | Checked in Figma: Footer reads "Linkedin". |
| 25 | #9 | Work Feature stagger built from token offsets, not Figma per-card padding; mobile gap to the grid 72px (Figma 48); card spacings rounded to tokens (8 to 12px, etc.). | site.css `.work-feature__*`, `.image-text*` | layout | Yes (differs) | none | Per PR/open-items. |
| 26 | #10 | Case study blocks: Grid 1x2 stacks below 1280 and drops Figma's 128px empty column; Image/Double stacked gap 48 (Figma variable 24 vs fallback 96); Related row gap 8 (Figma 32); Quote attribution colours bound to tokens. | site.css `.grid-1x2*`, `.cs-double`, `.related*`, `.quote*` | layout | Yes (differs) | update component | Per PR/open-items: decided with Simon (Grid 1x2). |
| 27 | #11 | Offices: card row gap 32/24/16 (Figma 32/32/24); cards ordered 01-05 at every width; mobile text built as Body (Figma has no named style). | site.css `.offices__grid`, `.office__text`; offices.json | layout | Yes (differs) | update component | Per PR/open-items. |
| 28 | #15 | CTA is about 43px tall (padding tokens, no fixed height); Figma CTA is 44px. | site.css `.cta` | component | Yes (differs) | none | Checked in Figma: CTA frame h=44. Tablet nav is about 1.8px short of `--nav-height`. |
| 29 | #18 | Section entrance: content fades in and rises 12px over 600ms once on scroll. | site.css MOTION; motion.js | behaviour | Unsure | document behaviour | Checked in Figma: Motion token descriptions name "section entrance" (slow, 600ms). No prototype or Layout rules motion section found on the Components page; Layout rules page not read. |
| 30 | #18 | Home hero sequence: title, intro (+150ms), cards (+300ms), each fade and 12px rise over 600ms. | site.css `[data-motion=stagger]`; Hero.astro | behaviour | Unsure | none (closed: kept as built, cards as step 3, per Simon) | Checked in Figma: token description names "hero intro"; cards as third step not specified. |
| 31 | #18 | Carousel arrows and arrow keys glide 300ms with ease-out. | Carousel.astro `glide()` | behaviour | Unsure | document behaviour | Checked in Figma: medium token names "carousel slide"; no prototype. |
| 32 | #18 | Light/dark switch cross-fades the page over 300ms (View Transitions). | site.css `::view-transition-*` | behaviour | Unsure | document behaviour | Checked in Figma: medium token names "colour cross-fade on light/dark switch". |
| 33 | #14 | Team tabs: selected tab turns primary with an 11px dot growing in (300ms); contact card fades in 600ms when the person changes; mobile menu fades 300ms. | site.css `.team__tab`, `.card.is-swapping`, `.menu` | state | Unsure | document behaviour | Checked in Figma: Team Section variants are Location only; transitions not specified. |
| 34 | #23 | Case study inset image is content width minus `--space-lg` each side from 640 (1088 at 1280, 496 at 640); grows above 1280 (1384 at 1920, was capped at 1000). | CaseStudyImageSingle.astro; site.css `.cs-single--inset` | layout | Unsure | none (closed: kept as built, grows above 1280, per Simon) | Per PR/open-items: matches Figma at 1280 and 640. Figma has no frame above 1280. |
| 35 | #26 | Nav, Mobile Menu and Footer logos link to `/`. | Nav.astro; MobileMenu.astro; Footer.astro | behaviour | Unsure | document behaviour | Checked in Figma: Nav logo alt is "Dave Clark Home"; Footer logo is a plain vector. No link behaviour stated. |
| 36 | #14, #18 | Reduced motion zeroes the motion durations; hovers still animate colour at 150ms. | site.css | behaviour | Unsure | none (closed: colour hovers kept as built, per Simon) | Per PR/open-items. |

## Questions for Simon (Figma match)

Found while matching the code to Figma. Nothing below was changed in code; each needs a decision (or a Figma fix).

- [ ] **Section rhythm vs Figma padding.** Figma uses constant or asymmetric paddings that the Section rhythms (pinned by the layout test) don't give. Code today, measured in the built site (top / bottom px at 320 / 640 / 1280):

  | Block | Rhythm | 320 | 640 | 1280 | Figma |
  |---|---|---|---|---|---|
  | Quote | feature | 48 / 48 | 64 / 64 | 96 / 96 | 96 on mobile; 64 top, 96 bottom on the case study frame |
  | Image Grid | feature | 48 / 48 | 64 / 64 | 96 / 96 | 96 at every size |
  | Staff Grid | feature | 48 / 48 | 64 / 64 | 96 / 96 | 96 at every size |
  | Profile | standard | 32 / 32 | 48 / 48 | 64 / 64 | 64 at every size |
  | Work Feature | compact | 24 / 24 | 32 / 32 | 48 / 48 | 0 |
  | Contact block (Contact page) | feature | 48 / 48 | 64 / 64 | 96 / 96 | title 128 below the nav, 0 bottom |
  | Offices (Contact page) | feature, bottom md | 48 / 24 | 64 / 32 | 96 / 48 | 96 top, 48 bottom |
  | Home feature video | feature, flush top | 0 / 48 | 0 / 64 | 0 / 96 | none |
  | Home Contact block | feature, flush bottom | 48 / 0 | 64 / 0 | 96 / 0 | 96 top, 0 bottom |

  Gaps this gives: Home video to Contact content 96 / 128 / 192 (Figma 96); Contact to Offices on the Contact page 96 / 128 / 192 (Figma 96).
- [ ] **Offices "Email" row.** Figma shows an Email row on all five cards; `offices.json` has no emails. Supply them or drop the row in Figma. Also: should the empty form status line reserve space?
- [ ] **Leadership.** Figma shows a LinkedIn link on all 8 profiles; the JSON has a URL for 3. Supply the other 5. The portrait overhang is 56px in Figma (not a token); code uses `--space-md` (48).
- [ ] **Case study Grid 1x2 gap.** Figma's second Grid 1x2 uses gap `xl` (96); the first uses `lg` (64). Code uses `lg` for both.
- [ ] **Tag pill height.** Figma cards and lockups draw tags 22px tall (5xs / 3xs in the new names); code keeps 4xs/xs (32px). `.Tags` is being rebuilt from `.Tag` in Figma; revisit after.
- [x] **Case Study Image / Single ratio.** Now 5:3, as in Figma.
- [x] **Header photo height.** Confirmed by Simon: fixed `--space-10xl` (256 / 384 / 448), as in Figma.
- [x] **Inverted `Spacing/2xs` / `3xs`.** Fixed in the library and code (see Decisions).
- [ ] **Facts row heights.** Figma rows are 117px (Home) and about 152px (About); code is 131px on both. Facts numbers have no text style in Figma.
- [ ] **Nav.** The Figma Icon Group + Menu frame is 96px wide and overflows; the logo widths (90 / 110 / 141) are raw px in Figma, so they are raw in code.
- [ ] **Services.** Pill text colour is `Text/Inverse` in Figma vs `--color-service-on-*` in code; the hover pill fill is a raw hex in Figma.
- [ ] **Related.** Figma has "Related" and "Related Case Studies" with different specs; code follows "Related".
- [ ] **Missing Tablet/Mobile variants in Figma.** Hero, Header, Accordion + Image, Team Section, Wider Team, `.Team Member`, Related, Case Study Single/Double, Grid 1x2/1x3. Existing code behaviour kept. Text Lockup without tags has no variant (current gap kept). Accordion open state isn't drawn.
- [ ] **Card text weights.** Image Grid subtitles are Large Body on mobile (was Body); wide Work Feature subtitles are weight 500 from 640. Confirm.
- [ ] **Profile spacing.** `.profile__text` top margin is now `--space-xl` (was md); mobile title margin 64 (was 32). Confirm.
- [ ] **Two-up min widths.** Figma binds `Spacing/8xl` (192 on mobile) for the Footer and Accordion + Image column minimum; code keeps 320 because 192 wraps two-up inside 320 to 639.
- [ ] **Figma mistakes to fix.** Two `/contact/` frames (code follows `1:1929`); Header "Text Size = Facts" stale on About, Work; Services intro layer named with About copy; Tax Traders subtitle has a stray "Subtitle"; Work Feature card A has a raw 4px bottom padding; `Spacing/3xl` reads 128 at tablet on the Profile frame (1:1777) and the tablet Footer (1:1338) (library says 160); Offices Mobile is 480 wide with row 3 hidden and overflowing; Desktop Grid child order mismatch; mixed Base/Spacing bindings.
