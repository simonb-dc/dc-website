# Typography: Matter and its fallback

How `src/styles/fonts.css` registers Matter, and how the "Matter Fallback" descriptors were measured.

## Faces

| Family | Weight | File | Notes |
|---|---|---|---|
| Matter | 400 | `/fonts/matter/matter-regular.woff2` | Added by Simon. `font-display: swap`. Preloaded only if the file is in `public/` at build time. |
| Matter | 500 | `/fonts/matter/matter-medium.woff2` | As above. |
| Matter Fallback | 400 | `@fontsource/inter` `inter-latin-400-normal.woff2` | The site's own Inter, `size-adjust: 95.77%`. |
| Matter Fallback | 500 | `@fontsource/inter` `inter-latin-500-normal.woff2` | The site's own Inter, `size-adjust: 96.04%`. |

`--font-primary: "Matter", "Matter Fallback", system-ui, sans-serif`. The Displaay Web licence is outstanding (see `docs/open-items.md` → Before launch).

## Probe

Text: `What you build defines you`, at 100px, `font-kerning: none` (set after the `font` shorthand, which resets it), `letter-spacing: 0`. Width is the span's `getBoundingClientRect().width`.

| Font | 400 | 500 | Source |
|---|---|---|---|
| Matter | 1236.0px | 1253.0px | Simon's measurement (supplied with the brief) |
| Inter (the site's `@fontsource/inter` 5.3.0 latin files) | 1290.58px | 1304.69px | Measured in Chromium (Playwright 1.63.0), 3 Dec 2026 |
| Matter Fallback (built site) | 1235.94px | 1252.92px | Measured in Chromium on the built site, 3 Dec 2026 |

## Descriptors

- `size-adjust` (per weight) = Matter width ÷ Inter width.
  - 400: 1236.0 ÷ 1290.58 = 0.95771 → `95.77%`
  - 500: 1253.0 ÷ 1304.69 = 0.96038 → `96.04%`
- `ascent-override`, `descent-override`, `line-gap-override`: **not set.** They need Matter's own vertical metrics (ascender, descender, line gap, units per em), which can only be read from Matter's own files. Until then the fallback keeps Inter's vertical metrics (scaled by `size-adjust`). Line heights come from the `.t-*` text styles, so line boxes don't change; only where the glyphs sit inside the line can differ slightly while Matter loads.

## Pending

- The brief referred to a `typography-fallback.md` with measured descriptors; that file was not in the session, so the values above were derived from the probe widths in the brief. If Simon's file has different or additional descriptors (for example the vertical overrides), they replace these: update `fonts.css` and this file together.
- Once the Matter files are in `public/fonts/matter/`, read their `hhea`/`OS/2` metrics and add the three vertical overrides: `ascent-override = Matter ascender ÷ unitsPerEm ÷ size-adjust` (likewise descent and line gap).

## Checks

`tests/fonts.spec.ts` (Chromium) and `tests/fonts.webkit.spec.ts` (iPhone WebKit), both from `tests/fonts-checks.ts`, at 375, 640 and 1280:
1. Both `/fonts/matter/*.woff2` return 200.
2. `document.fonts` reports Matter 400 and 500 as `loaded`.
3. The probe above, in `Matter, monospace`, measures 1236.0 ±1px (400) and 1253.0 ±1px (500).
4. Headings, body, nav, buttons, tags and form fields compute to `--font-primary`.

Checks 1 to 3 are skipped, naming the missing path, while a file is missing from `public/fonts/matter/`; if it is in `public/` but not in `dist/`, they fail and ask for `npm run build`. Check 4 always runs.

The fallback covers Inter's latin subset only (as specified). Characters outside it, such as te reo Māori macrons (ā ē ī ō ū), would draw in `system-ui` while Matter is missing; no content uses them today.

While a Matter file is missing, every page logs one 404 per missing face in the console.
