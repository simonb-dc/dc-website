# Typography: Matter and its fallback

How `src/styles/fonts.css` registers Matter, and where the "Matter Fallback" descriptors come from.

## Faces

| Family | Weight | File | Descriptors |
|---|---|---|---|
| Matter | 400 | `/fonts/matter/matter-regular.woff2` | `font-display: swap` |
| Matter | 500 | `/fonts/matter/matter-medium.woff2` | as above |
| Matter Fallback | 400 | `@fontsource/inter` 5.3.0 `inter-latin-400-normal.woff2` | `size-adjust 95.81%; ascent-override 105.41%; descent-override 19.83%; line-gap-override 0%` |
| Matter Fallback | 500 | `@fontsource/inter` 5.3.0 `inter-latin-500-normal.woff2` | `size-adjust 96.21%; ascent-override 104.98%; descent-override 19.75%; line-gap-override 0%` |

`--font-primary: "Matter", "Matter Fallback", system-ui, sans-serif`. The Displaay Web licence is outstanding (`docs/open-items.md` → Before launch).

**A Matter face exists only while its file does.** Simon adds the files to `public/fonts/matter/`.
- The build drops the `@font-face` of any file that is missing at build time (`scripts/font-faces.mjs`, wired in `astro.config.mjs`). A missing face is never declared or requested, so no page logs a 404.
- `BaseLayout.astro` preloads only the files that are present.
- Add a file and rebuild: its face is declared and preloaded, with no code change.

## Where the values come from

**Source.** Simon supplied the descriptor values on 4 Dec 2026 as the project's measured values. The measurement itself is not in this repository.

**Status: unverified here.**
- Re-running the measurement needs Matter's files, and `public/fonts/matter/` is empty.
- The values are used as supplied.

**Formulas.** These are the standard ones for a metric-matched fallback:
- `size-adjust` = Matter's average advance width ÷ Inter's, at the same size.
- `ascent-override` = Matter ascender ÷ unitsPerEm ÷ `size-adjust`. `descent-override` and `line-gap-override` work the same way.

**What the supplied values imply.** This is arithmetic on the values, not a measurement.

| Weight | ascent × size-adjust | descent × size-adjust | line gap |
|---|---|---|---|
| 400 | 1.0541 × 0.9581 = **1.0099 em** | 0.1983 × 0.9581 = **0.1900 em** | 0 |
| 500 | 1.0498 × 0.9621 = **1.0100 em** | 0.1975 × 0.9621 = **0.1900 em** | 0 |

- Both weights imply the same Matter vertical metrics: ascender 1.010 em, descender 0.190 em, line gap 0.
- That consistency suggests the overrides were derived from Matter's own `hhea`/`OS/2` tables, but it can't be confirmed without the files.

**A known gap: `size-adjust` doesn't match the repo's probe.**
- The probe uses Simon's Matter widths from the earlier brief: 1236.0px at 400 and 1253.0px at 500.
- That gives 1236.0 ÷ 1290.58 = **95.77%** at 400 and 1253.0 ÷ 1304.69 = **96.04%** at 500.
- The supplied values are 95.81% and 96.21%. They were probably measured another way, for example from average character width rather than this one sentence. Unverified.

## Probe

Text `What you build defines you`, 100px, `font-kerning: none`, `letter-spacing: 0`. Measured in Chromium (Playwright 1.63.0) on the built site, 4 Dec 2026.

| Font | 400 width | 500 width | Line box at `line-height: normal` |
|---|---|---|---|
| Matter (Simon's measurement) | 1236.0px | 1253.0px | — |
| Inter (`@fontsource/inter` 5.3.0, unscaled; 3 Dec) | 1290.58px | 1304.69px | — |
| Matter Fallback (built site) | 1236.34px (+0.34) | 1255.16px (+2.16) | 120.00px (= 1.010 + 0.190 em) |

## To re-derive once the files are added
1. Read `unitsPerEm`, `hhea.ascender`, `hhea.descender` and `hhea.lineGap` (or `OS/2` typo metrics if `USE_TYPO_METRICS` is set) from both Matter files, for example with fontTools.
2. Recompute the overrides with the formulas above and compare them with the supplied values.
3. Run `tests/fonts.spec.ts`. Checks 1 to 3 then run against the real files.

If any value differs, update `fonts.css` and this file together.

## Checks

`tests/fonts.spec.ts` (Chromium) and `tests/fonts.webkit.spec.ts` (iPhone WebKit), both from `tests/fonts-checks.ts`, at 375, 640 and 1280:

0. **While a file is missing:** no `@font-face` names it, `document.fonts` has no Matter face of that weight, and nothing requests `/fonts/matter/`.
1. Both `/fonts/matter/*.woff2` return 200.
2. `document.fonts` reports Matter 400 and 500 as `loaded`.
3. The probe in `Matter, monospace` measures 1236.0 ±1px (400) and 1253.0 ±1px (500).
4. Headings, body, nav, buttons, tags and form fields compute to `--font-primary`.

When they run:
- Check 0 runs while a file is missing.
- Checks 1 to 3 run once it is present.
- If a file is in `public/` but not in `dist/`, checks 1 to 3 fail and ask for `npm run build`.
- Check 4 always runs.

Other font tests:
- `tests/font-faces.spec.ts` checks the build filter without a browser: a missing file drops only its own face, and the built CSS declares exactly the faces whose files exist.
- The gallery's no-console-errors check has no font exemption.

The fallback covers Inter's latin subset only. Characters outside it, such as te reo Māori macrons (ā ē ī ō ū), draw in `system-ui` until Matter is added. No content uses them today.
