# CSS architecture

Every component owns its styles. Its stylesheet sits next to it and the component imports it. Global CSS holds only what applies to the whole site.

## Where styles go

| What | Where | Loaded by |
|---|---|---|
| Fonts | `src/styles/fonts.css` | `BaseLayout.astro` |
| Design tokens (generated, never edit) | `src/styles/tokens.css` | `BaseLayout.astro` |
| Root: nav height, safe areas, reduced motion, colour scheme | `src/styles/base/root.css` | `global.css` |
| Text styles (`.t-*`) | `src/styles/base/text-styles.css` | `global.css` |
| Body, focus ring, `.page`, `.wrap`, `.sr-only` | `src/styles/base/base.css` | `global.css` |
| Links (`.link`) and the card names that dim like them | `src/styles/base/links.css` | `global.css` |
| Image placeholder (`.ph`) | `src/styles/base/placeholder.css` | `global.css` |
| Section reveal, photo fade-in, theme cross-fade | `src/styles/motion.css` | `global.css` |
| One component | `src/components/<Name>.css`, next to `<Name>.astro` | `<Name>.astro` |
| A part that several components draw (CTA, logo link, menu button, tag, theme switch, card text rows) | `src/styles/shared/<part>.css` | each component that draws it |
| One page's own composition | `src/styles/pages/<page>.css` | that page |
| The component gallery's chrome | `src/gallery/gallery.css` | `/components/` only |

`src/styles/global.css` imports the global files. `BaseLayout.astro` imports `fonts.css`, `tokens.css` and `global.css`.

## Adding a component

1. Create `src/components/<Name>.css` next to `<Name>.astro`.
2. Put its rules in `@layer components { … }`. Put its motion rules in a separate `@layer motion { … }` block in the same file.
3. Add `import "./<Name>.css";` to the component's frontmatter.
4. If the component draws a shared part (for example a `.tag`), also import that part's file from `src/styles/shared/`.
5. Run `npm run test -- tests/css-cascade.spec.ts`.

A component owns its inside: image treatment, text spacing, states, and its own responsive rules. The parent owns placement: grid columns, card position, section spacing. A rule that styles a component inside another (`.related .image-text__main`) goes in the parent's file.

## What does not go in global CSS

- Rules for one component, even a component on every page (Nav and Footer have their own files).
- Rules for one page.
- New classes for convenience. Add a global rule only when every page needs it.

## The cascade contract

Each page loads only the stylesheets of the components on it. Astro does not fix the order of those stylesheets, so the cascade must not depend on their order.

- **Cascade layers set the order between groups**: `base` < `components` < `pages` < `motion` < `gallery`. `BaseLayout.astro` inlines this statement first in `<head>`, so it holds before any stylesheet loads. Unlayered styles (`fonts.css`, `tokens.css`, `base/root.css`) beat every layer.
- **Inside one layer, specificity decides.** Two rules in different files must not style one element with one property at the same specificity. If they would, put both rules in one file, or make the intended winner more specific.
- `tests/css-cascade.spec.ts` checks this from the source, with no build. It reads the markup of every `.astro` file, including what each component renders inside others. It fails on any rule whose result depends on load order. It also fails when an element is rendered where its stylesheet is not loaded.

### Known dependencies

- `base/links.css` is in the `components` layer, not `base`. Link hover, focus and current-page colours beat a component's own link colour by specificity (for example the LinkedIn link on profile pages). In a lower layer they would lose.
- `base/root.css` is unlayered. Under reduced motion it overrides the `--motion-duration-*` tokens from `tokens.css`, which is also unlayered and loads first.
- `gallery.css` is in the top layer, above the site's layers. Its rules style only the gallery chrome and the plates around the components.
- The `.is-hover` selectors force hover states for the gallery. Only `/components/` uses them.

## How this was checked (9 Dec 2026)

- **Same declarations:** all 1,869 declarations of the old `site.css` (with `tokens.css`, `fonts.css` and `gallery.css`) are present once in the new files. None was added or changed.
- **Same winners:** for every pair of declarations that can style one element with one property, the winner is the same as before (`scripts/css-cascade.mjs`; 0 differences, 0 order-dependent pairs).
- **Same result in the browser (10 Dec):** the main build and this branch's Vercel preview were compared on every page in the sitemap plus `/components/` (32 pages) at 375, 640, 1280 and 1920 wide: every computed style property of every element, and the `::before` / `::after` boxes, with motion and photo loading settled the same way on both. All 128 results are identical. The Light theme was compared the same way on 8 pages (Home, About, Work, a case study, Services, Contact, a profile, the gallery) at 375, 640 and 1280: identical.
- **Size:** each page now loads only its own CSS: Home 46.6 → 29.5 kB, About 46.6 → 31.3 kB, Work 46.6 → 24.4 kB, a case study 46.6 → 29.4 kB, Contact 46.6 → 25.7 kB, a profile 46.6 → 25.6 kB (uncompressed). The shared part (23.6 kB) is cached across pages. No rule is loaded twice on any page. The gallery grows 0.6 kB (the `@layer` wrappers).
- **Console:** no errors on the 8 pages above.
- **Unused CSS:** every selector matches markup. The only selectors with no match in the source are the 22 `.is-hover` gallery states, which the gallery adds at run time. Nothing was removed.
