# Figma drift log

**4 logged changes: 2 not in Figma, 2 unsure.** Rows 9, 34 and 36 are closed as kept as built; row 37 is open. Rows that match Figma are removed, so this is the only Figma ≠ code list. PRs #4 to #28, checked against `main` on 2026-11-16, tidied 2026-11-20 (numbers kept).

How this was made: each merged PR's description and diff was read; changes that affect how the site looks or behaves were checked against the DC-Website Figma file (`jflBE0QjXmZldgiO0i8i8t`, Components page `51:10920`) and the DC Design System library. Nothing was edited in Figma or code.

- **Basis** says how each row was judged. "Checked in Figma" means the node, variable or component description was read. "Per PR/open-items" means the PR or `docs/open-items.md` states the Figma value and it was not re-measured.
- **Unsure** means the Figma side could not be confirmed. The Motion section on the library Layout rules page (`103:14`) has since been read and covers the motion rows that were closed.
- Where a later PR replaced a change, the row describes what is live now and names both PRs.
- Left out: tooling, docs, gallery-only (#7, #12, #16, #17, #19, #20, #27), content-only changes, and PR #4 (three text-style fixes that bring code in line with Figma). #12 and #16 were opened to check for real changes and had none.

| # | PR | What changed | Where in code | Type | In Figma? | Suggested Figma action | Basis |
|---|----|--------------|---------------|------|-----------|------------------------|-------|
| 9 | #22 | Home hero card photos and the wide feature image are muted looping videos with a poster; paused under reduced motion; portrait videos cropped to 4:3 on mobile. No pause control. | Hero.astro; index.astro; motion.js | component | No | none (closed: no controls, by design; WCAG 2.2.2 logged as an accepted risk in open-items) | Checked in Figma: Hero frame has text only. Per PR/open-items: Figma note says "Animated with DC event photos". Closed by Simon. |
| 34 | #23 | Case study inset image is content width minus `--space-lg` each side from 640 (1088 at 1280, 496 at 640); grows above 1280 (1384 at 1920, was capped at 1000). | CaseStudyImageSingle.astro; site.css `.cs-single--inset` | layout | Unsure | none (closed: kept as built, grows above 1280, per Simon) | Per PR/open-items: matches Figma at 1280 and 640. Figma has no frame above 1280. |
| 36 | #14, #18 | Reduced motion zeroes the motion durations; hovers still animate colour at 150ms. | site.css | behaviour | Unsure | none (closed: colour hovers kept as built, per Simon) | Per PR/open-items. |
| 37 | Framerate PR | Video (Figma "Video URL" on Image and Text and Case Study Image / Single): no visible play cue in Figma; code uses the poster as the button (no glyph, per Simon), "Play video: <title>" for screen readers, the site focus ring, and Framerate's player only after the press. | VideoEmbed.astro; site.css `.video-embed` | behaviour | No | Add a play cue to Image and Text and Case Study Image / Single if one is wanted; code then follows it | Checked in Figma: no play or video component on the Components page; the property has no layer. |

## Questions for Simon (Figma match)

Found while matching the code to Figma. Nothing below has been changed in code yet.

Under CLAUDE.md → The one rule (Figma wins), the items below are not questions: each is a code fix to match Figma, made in its own pull request. The Figma match check (`tests/figma/`) reports them. Only values Figma doesn't have yet stay here, logged.

- [ ] **Unbound values in Figma (Figma match).** Code matches these exactly, but Figma has no token bound, so code uses a raw value or the primitive with that value. Bind them in Figma: Contact › Project Details › Button padding 13 / 17 and gap 10 (raw px in `site.css` `.details .cta`); Contact › Form Row grid gaps 20 on Tablet and Desktop (`--base-5`); Service Section Tablet and Mobile tag gap 12 (`--base-3`) and tag side padding 16.
- [ ] **Case study content in Figma (content pull).** `npm run pull:figma` blocks a page with placeholder text and keeps its previous file. No page is blocked now (Tax Traders and Foxtel Group built from Figma on 2026-11-25). Warnings to fix in Figma: images under 1100px wide (Worldline, Z Espress, All Blacks Silver Fern, Forsyth Barr, Level Infinite, Tax Traders), images set to Fit or Crop (exported as Figma draws them, letterbox included), empty image slots on Foxtel's two Related cards (they show Figma's fill as the video poster), and a link inside running text on Auckland Rugby League (shown as plain text). The full list is the pull's per-page report.
- [ ] **Offices "Email" row.** Figma shows an Email row on all five cards; `offices.json` has no emails. Supply them or drop the row in Figma.
- [ ] **Leadership.** Figma shows a LinkedIn link on all 8 profiles; the JSON has a URL for 3. Supply the other 5.
- [ ] **Tag pill height.** Figma cards and lockups draw tags 22px tall (5xs / 3xs in the new names); code keeps 4xs/xs (32px). `.Tags` is being rebuilt from `.Tag` in Figma; revisit after.
- [x] **Case Study Image / Single ratio.** The component's image is 5:3 ("Image 3x5"); every case study page swaps in "Image 16x9". Code follows the pages: 16:9 on `/work/<slug>/` (`ratio="video"`), 5:3 elsewhere (the gallery shows both).
- [x] **Header photo height.** Confirmed by Simon: fixed `--space-10xl` (256 / 384 / 448), as in Figma.
- [x] **Inverted `Spacing/2xs` / `3xs`.** Fixed in the library and code (see Decisions).
- [ ] **Facts row heights.** Figma rows are 117px (Home) and about 152px (About); code is 131px on both. Facts numbers have no text style in Figma.
- [ ] **Nav.** The Figma Icon Group + Menu frame is 96px wide and overflows; the logo widths (90 / 110 / 141) are raw px in Figma, so they are raw in code.
- [ ] **Services.** Pill text colour is `Text/Inverse` in Figma vs `--color-service-on-*` in code; the hover pill fill is a raw hex in Figma.
- [ ] **Related.** Figma has "Related" and "Related Case Studies" with different specs; code follows "Related".
- [ ] **Missing Tablet/Mobile variants (Figma match check).** Page blocks whose Figma component has no Tablet or Mobile variant, so the Figma match check cannot compare them at 640 / 320 (listed in `tests/figma/missing-in-figma.json`; remove both once the variant exists): Hero, Header, Text Lockup, Text Column, Facts, Quote (Tablet only), Accordion + Image, Wider Team, Related, Case Study Image / Single, Case Study Image / Double, Grid 1x2, Grid 1x3, Filter, Footer. Also without variants (not page blocks, so not in the check): Team Section, `.Team Member`. Code uses the nearest token until then. Text Lockup without tags has no variant (current gap kept). Accordion open state isn't drawn.
- [ ] **Card location placeholders.** Figma's cards have a Location line (`Secondary › Location`) and `.Tags`, but only Related turns them on. Elsewhere they are off, and their hidden text is placeholder ("NZ"; Staff Grid tags read "Tag"). Code follows the page (`card-display.json`, pulled by `npm run pull:figma`). To show them anywhere else, turn them on in Figma with real values and re-run the pull.
- [ ] **Card text weights.** Image Grid subtitles are Large Body on mobile (was Body); wide Work Feature subtitles are weight 500 from 640. Confirm.
- [ ] **Two-up min widths.** Figma binds `Spacing/8xl` (192 on mobile) for the Footer and Accordion + Image column minimum; code keeps 320 because 192 wraps two-up inside 320 to 639.
- [ ] **Figma mistakes to fix.** Two `/contact/` frames (code follows `1:1929`); Header "Text Size = Facts" stale on About, Work; Services intro layer named with About copy; Tax Traders subtitle has a stray "Subtitle"; Work Feature card A has a raw 4px bottom padding; `Spacing/3xl` reads 128 at tablet on the Profile frame (1:1777) (library says 160); Case Study Image / Double and Related descriptions say stacked gap 48 and row gap 8, but the drawn nodes still show 96 and 32; Offices Mobile is 480 wide with row 3 hidden and overflowing; Desktop Grid child order mismatch; mixed Base/Spacing bindings.
