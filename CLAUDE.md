# Dave Clark website — brief for Claude

Read this before making any change. It is the standing brief for this project.

## What this is
The Dave Clark agency website, rebuilt in code from the Figma designs.
It is client-facing and represents a premium design agency, so visual quality,
speed and accessibility matter as much as working code.

- Visual source of truth: Figma design file `jflBE0QjXmZldgiO0i8i8t` (DC-Website).
  The Figma connector is available for reading this file (page structure, frames,
  screenshots, design context). Use it to check the design rather than guessing.
  Read only: do not edit the Figma file.
- Behaviour and structure source of truth: this repository.
- Design authority: Simon Brunton. Claude implements; it does not make design decisions.
  When the design is unclear, ask, or leave a note in the pull request. Do not invent.

## Current state
A static proof of concept: plain HTML, CSS and JavaScript, no build step.
Only the Services page exists (`/services/`). The plan is to move to Astro and a
headless CMS once the workflow is proven. Do not start that migration unless asked.

## Files
- `css/tokens.css` — design tokens generated from the Figma variable exports. The only place values live.
- `css/site.css` — component and page styles. Uses tokens only.
- `js/content.js` — page content (services, carousel slides, team). This is the shape a CMS will supply later.
- `js/site.js` — behaviour: carousels, location tabs, mobile menu, theme switch.
- `services/index.html` — the Services page markup.
- `assets/img/` — images, WebP.

## Design rules
- Breakpoints: mobile from 320px (base), tablet from 640px, desktop from 1280px. Mobile first. Do not add breakpoints.
- Use tokens for every colour, spacing value, type size and radius. Never hard-code a value that a token covers.
  If a token seems to be missing, say so in the pull request rather than adding one.
- Spacing tokens are semantic and change per breakpoint (for example `--space-xl` is 48 / 64 / 96px).
- Known token quirk: `--space-2xs` and `--space-3xs` are inverted in size. Keep as exported until Simon decides.
- Typeface: Matter. Inter is a temporary stand-in until the Matter web licence is confirmed.
- Text styles: use the `.t-*` classes in `site.css`, which mirror the Figma text styles.
- Dark mode is the default for now (see Open decisions). Light mode must keep working.
- Maximum content width 1512px.

## Images
- WebP, resized for their largest display size at 2x. Carousel images 1000px wide, header 2000px wide, portraits 400px.
- Every informative image needs meaningful alt text. Decorative images get `alt=""`.
- Never reference temporary Figma asset URLs in code. Download assets into `assets/img/`.

## Accessibility (a release requirement, not a clean-up task)
- Keyboard access for every interaction, visible focus states, correct roles and labels.
- Respect `prefers-reduced-motion`.
- Check colour contrast in both light and dark modes.

## Working rules
- Never commit straight to `main`. Make a branch, open a pull request, and describe what changed and why in plain English.
- Keep each pull request to one change or one closely related set of changes.
- Before opening a pull request, check the page at 1280, 640 and 375px wide, and that there are no console errors.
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
- Remove the `<meta name="robots" content="noindex, nofollow">` tag from every HTML page.
- Replace `robots.txt` with one that allows crawling and points to the sitemap.
- Both were added so the in-development preview site isn't indexed by search engines.
