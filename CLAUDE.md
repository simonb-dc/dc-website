# Dave Clark website — brief for Claude

Read this before making any change. It is the standing brief for this project.

## What this is
The Dave Clark agency website, rebuilt in code from the Figma designs.
It is client-facing and represents a premium design agency, so visual quality,
speed and accessibility matter as much as working code.

- Design tokens and text styles source of truth: Figma library `Cqgnv95u1nRFuvZmxSLy0S`
  (DC Design System): variable collections Primitaves, Tokens and Responsive, and its 12 text styles.
  Design tokens come from the DC Design System Figma library. To update, re-read the library and regenerate tokens.css. Never edit token values by hand.
- Visual source of truth: Figma design file `jflBE0QjXmZldgiO0i8i8t` (DC-Website).
  The Figma connector is available for reading this file (page structure, frames,
  screenshots, design context). Use it to check the design rather than guessing.
  Read only: do not edit the Figma file.
- Behaviour and structure source of truth: this repository.
- Design authority: Simon Brunton. Claude implements; it does not make design decisions.
  When the design is unclear, ask, or leave a note in the pull request. Do not invent.

## Current state
A static Astro site (no UI framework; behaviour is plain JavaScript in `<script>` tags
inside the components). Astro builds every page to plain HTML at build time, and Vercel
deploys the `dist/` folder. Only the Services page exists (`/services/`).
Content lives in JSON files shaped for a headless CMS; the CMS itself has not been chosen
or added yet. Do not add one unless asked.

## Commands
- `npm ci` — install the exact pinned versions from `package-lock.json`.
- `npm run dev` — local dev server at http://localhost:4321/services/.
- `npm run build` — build the site into `dist/`. Vercel runs this (see `vercel.json`).
- `npm run preview` — serve the built `dist/` folder locally.
- `npm run check` — type-check the components and data.
- Dependency versions are pinned exactly (`.npmrc` has `save-exact=true`). Keep them pinned.

## Files
- `src/styles/tokens.css` — design tokens generated from the DC Design System Figma library. The only place values live. Never edit by hand.
- `src/styles/site.css` — component and page styles. Uses tokens only. Imported once, in `BaseLayout.astro`.
- `src/data/services.json` — the three service sections and their carousel slides.
- `src/data/team.json` — the people in "Who you'll hear from", one per office.
- `src/data/types.ts` — the shape of that content. This is the shape a CMS will supply later.
- `src/layouts/BaseLayout.astro` — the `<html>`/`<head>` shared by every page (fonts, CSS, noindex tag, default theme).
- `src/pages/services/index.astro` — the Services page. Puts the components together and passes in the data.
- `src/pages/index.astro` — the root URL; redirects to `/services/` until there is a home page.
- `src/components/` — one file per part of the page, each with its own behaviour script where needed:
  - `Nav.astro` — top bar with logo, links and the mobile "Menu" button.
  - `MobileMenu.astro` — full-screen mobile menu (open, close, Escape, focus return).
  - `Header.astro` — "What we do" title, studio photo and intro.
  - `ServiceSection.astro` — one capability (title, overview, tags) plus its carousel.
  - `Carousel.astro` — slide track, caption and arrows (swipe, arrows, arrow keys, wrap-around).
  - `ContactForm.astro` — the contact form (sending is not connected yet).
  - `TeamSelector.astro` — office tabs and contact card, linked to the form's location choice.
  - `Footer.astro` — footer links, acknowledgement and the light/dark theme switch.
  - `Logo.astro` — the Dave Clark wordmark SVG, used by Nav, MobileMenu and Footer.
- `public/` — copied to the site unchanged: `assets/img/` (images, WebP) and `robots.txt`.
- `astro.config.mjs` — Astro settings (static output).
- `vercel.json` — tells Vercel to build with Astro and serve `dist/`.

## Design rules
- Breakpoints: mobile from 320px (base), tablet from 640px, desktop from 1280px. Mobile first. Do not add breakpoints.
- Use tokens for every colour, spacing value, type size and radius. Never hard-code a value that a token covers.
  If a token seems to be missing, say so in the pull request rather than adding one.
- Spacing tokens are semantic and change per breakpoint (for example `--space-xl` is 48 / 64 / 96px).
- Known token quirk: `--space-2xs` and `--space-3xs` are inverted in size. Keep as exported until Simon decides.
- Typeface: Matter. Inter is a temporary stand-in until the Matter web licence is confirmed.
- Text styles: use the `.t-*` classes in `src/styles/site.css`, which mirror the Figma text styles.
- Dark mode is the default for now (see Open decisions). Light mode must keep working.
- Maximum content width 1512px.

## Images
- WebP, resized for their largest display size at 2x. Carousel images 1000px wide, header 2000px wide, portraits 400px.
- Every informative image needs meaningful alt text. Decorative images get `alt=""`.
- Never reference temporary Figma asset URLs in code. Download assets into `public/assets/img/`.

## Accessibility (a release requirement, not a clean-up task)
- Keyboard access for every interaction, visible focus states, correct roles and labels.
- Respect `prefers-reduced-motion`.
- Check colour contrast in both light and dark modes.

## Working rules
- Never commit straight to `main`. Make a branch, open a pull request, and describe what changed and why in plain English.
- Keep each pull request to one change or one closely related set of changes.
- Before opening a pull request, run `npm run build` and `npm run check`, then check the page at 1280, 640 and 375px wide, and that there are no console errors.
- Things that were workarounds in Figma Sites (60 accordion variables, variant-per-slide carousels,
  query-string anchor scripts) must not be copied into code. Use the simple native approach instead.
  For carousels specifically, see Open decisions.

## Open decisions
Not yet decided by Simon. Do not settle these in code; ask first.
- **Theme switch and default theme.** A light/dark switch will go in the top nav.
  The default theme is undecided, so keep dark as the default for now.
- **Carousel implementation.** How carousels should work is undecided. Do not copy the
  Figma Sites variant-per-slide setup (the separate 3x, 4x and 5x carousel frames).
  Ask before changing how the existing carousels work.

## Known content issues to confirm with Simon
- The five tags are identical in all three service sections (placeholder copy).
- Activate slide 1 says "Activate placeholder". ANZ goMoney appears twice in Activate.
- Forsyth Barr's description may be borrowed from another slide.
- Slides 2 to 5, three of the four team portraits and the coat of arms are still placeholders.

## Before launch
- Remove the `<meta name="robots" content="noindex, nofollow">` tag from every page
  (currently `src/layouts/BaseLayout.astro` and `src/pages/index.astro`).
- Replace `public/robots.txt` with one that allows crawling and points to the sitemap.
- Both were added so the in-development preview site isn't indexed by search engines.
