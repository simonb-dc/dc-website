# Dave Clark website — brief for Claude

Read this before making any change. It is the standing brief for this project.

## The one rule
Figma wins, always, including responsive values at Desktop, Tablet and Mobile. When code and Figma differ, change the code. Never ask Simon to choose. Only exception: a value Figma doesn't have yet. Use the nearest token and log it in the drift log.

## What this is
The Dave Clark agency website, rebuilt in code from the Figma designs.
It is client-facing and represents a premium design agency, so visual quality,
speed and accessibility matter as much as working code.

- Design tokens and text styles source of truth: Figma library `Cqgnv95u1nRFuvZmxSLy0S`
  (DC Design System): variable collections Primitaves, Motion, Tokens and Responsive, and its 12 text styles.
  Design tokens come from the DC Design System Figma library. To update, re-read the library and regenerate tokens.css. Never edit token values by hand.
- Visual source of truth: Figma design file `jflBE0QjXmZldgiO0i8i8t` (DC-Website).
  The Figma connector is available for reading this file (page structure, frames,
  screenshots, design context). Use it to check the design rather than guessing.
  Read only: do not edit the Figma file.
- Behaviour and structure source of truth: this repository.
- Design authority: Simon Brunton, through Figma. Claude implements; it does not make design decisions.
  Where Figma has a value, code follows it (see The one rule). Where Figma has no value yet, use the nearest token and log it in the drift log. Do not invent.

## Current state
A static Astro site (no UI framework; behaviour is plain JavaScript in `<script>` tags
inside the components). Astro builds every page to plain HTML at build time, and Vercel
deploys the `dist/` folder. Pages: Home (`/`), Services (`/services/`), About us (`/about-us/`), Work (`/work/`), Contact (`/contact/`), one profile page per leader (`/<slug>/`) and one case study page per file in `src/data/case-studies/` (`/work/<slug>/`), plus `/sitemap.xml`.
There is also a hidden component gallery at `/components/` (see Component gallery below).
Content lives in JSON files shaped for a headless CMS; the CMS itself has not been chosen
or added yet. Do not add one unless asked.

## Commands
- `npm ci` — install the exact pinned versions from `package-lock.json`.
- `npm run dev` — local dev server at http://localhost:4321/.
- `npm run build` — build the site into `dist/`. Vercel runs this (see `vercel.json`).
- `npm run preview` — serve the built `dist/` folder locally.
- `npm run check` — type-check the components and data.
- `npm run test` — layout and screenshot tests against the built site (run `npm run build` first).
  Screenshots are only compared in CI, because fonts render differently on each machine.
- Dependency versions are pinned exactly (`.npmrc` has `save-exact=true`). Keep them pinned.

## Files
- `src/styles/fonts.css` — the only place fonts are registered: Matter 400 / 500 (`public/fonts/matter/`), "Matter Fallback" and `--font-primary`. The build drops the `@font-face` of a Matter file missing from `public/` (`scripts/font-faces.mjs`, wired in `astro.config.mjs`), so a missing face is never requested. See Design rules → Typeface and `docs/typography-fallback.md`.
- `src/styles/tokens.css` — design tokens generated from the DC Design System Figma library. The only place values live. Never edit by hand.
- CSS: see `docs/css-architecture.md` (where styles go, adding a component, the cascade contract). In short:
  - `src/styles/global.css` — the global styles, loaded on every page by `BaseLayout.astro`: `base/root.css` (nav height, safe areas, reduced motion, colour scheme), `base/text-styles.css` (the `.t-*` classes), `base/base.css` (body, focus ring, `.page`, `.wrap`), `base/links.css` (`.link` and the card names that dim like it), `base/placeholder.css` (`.ph`) and `motion.css` (section reveal, photo fade-in, theme cross-fade; the `--motion-*` tokens are in `tokens.css`; the accordion rows' height animation is `src/scripts/details-motion.js`).
  - `src/components/<Name>.css` — each component's own styles, next to it and imported by it (`import "./<Name>.css";`). A component's motion rules are in its own file too, in `@layer motion`.
  - `src/styles/shared/` — parts several components draw: `cta.css`, `logo.css`, `menu-button.css`, `tag.css`, `theme-toggle.css`, `card-text.css`. Each component that draws one imports it.
  - `src/styles/pages/home.css` — the Home page's own styles, imported by `src/pages/index.astro`.
  - Cascade layers `base < components < pages < motion < gallery` (inlined first in `<head>` by `BaseLayout`) fix the order between groups, because each page loads only its components' stylesheets, in no fixed order. Inside a layer, two files must never style one element with one property at the same specificity: `tests/css-cascade.spec.ts` (`scripts/css-cascade.mjs`) fails if they do, or if an element renders where its stylesheet isn't loaded.
- `src/data/services.json` — the three service sections and their carousel slides.
- `src/data/work.json` — the Work page: header, the four featured projects and the grid projects (14 at the last pull) (images in `public/assets/img/work/`).
- `src/data/offices.json` — the Contact page's "Our studios" lockup and the five office cards (address lines, optional email; images in `public/assets/img/offices/`).
- `src/data/home.json` — the Home page: hero text and three looping video cards and the wide feature video (MP4s in `public/video/`, poster stills and logo tiles in `public/assets/img/home/`), "What we do" words and facts.
- `src/data/case-studies/<slug>.json` — one case study page each (`/work/<slug>/`), pulled from Figma by `npm run pull:figma`; don't edit by hand: title, intro, tags, description and an ordered list of content blocks (text lockup, single and double images, quote, grid 1x2 with Text Column and Related). The "More work" Related block holds two project cards, stored as `{ page, video? }` (the linked case study page and the Figma card's own Video URL) and drawn as that page's `work.json` Work card (`relatedProjects` in `src/data/case-studies.ts`: link, 3 tags, video; the build fails if a page has no Work card). A Grid 1x2 whose Column 1 Figma hides has `hidden: 1` (the other column takes the full width). Images in `public/assets/img/case-studies/<slug>/`. `src/data/case-studies.ts` loads them all (sorted by slug).
- `src/data/tags.json` — the eight official service tags (slug, label, group), in the order they show everywhere. Derived from Figma's Filter (`78:10979`): label and order from its pills, slug from the label, group from the Service Section whose tags hold it (`scripts/pull-tags.mjs`, `npm run pull:figma -- --only=tags`; don't edit by hand). Projects and case study lockups store tag slugs; each Services section shows the group whose id matches it.
- `src/data/tag-redirects.json` — old tag slugs and the slug each became (written by the tag pull when a pill's label changes); the Work filter turns `?tag=<old>` into the new slug.
- `src/data/page-themes.json` — each page's theme (light or dark): the Tokens mode of its Figma page component (`npm run pull:figma -- --only=themes`; the build fails for a page without one). See Design rules → Theme.
- `src/data/tags.ts` — `resolveTags` (slugs to tags in file order, fails the build on an unknown slug), `tagHref` (`/work/?tag=<slug>`) and `tagsForGroup`.
- `src/data/team.json` — the people in "Who you'll hear from" (Figma Team Section), one per location in tab order: id (the Location property), tab label, name, role and photo (`public/assets/img/contact/`, 384px, alt text the name). Pulled from Figma; don't edit by hand.
- `src/data/wider-team.json` — "Our wider team" (About): name, role, location, bio and photo (`public/assets/img/team/`, 448px). Pulled from Figma; don't edit by hand.
- `src/data/card-display.json` — per card block (Staff Grid, Image Grid, Work Feature, Related, Offices), whether its cards show the location line and tags, as the Figma page does. Pulled from Figma.
- `scripts/pull-figma-content.mjs` — `npm run pull:figma` (needs `FIGMA_TOKEN`): reads the Team Section (every Location × Responsive variant of the component set the `/contact/` page's Team Section comes from, read by position, never layer names: the selected tab's label, the card's text in reading order as name then role, and the photo; Desktop, Tablet and Mobile must agree or nothing is written; writes `team.json` and the photos in `public/assets/img/contact/`, 384 square, its own folder because the Wider Team part removes any photo in `img/team/` that isn't a Wider Team person; `--only=team-section`), reads the case study pages (`scripts/pull-case-studies.mjs`: every page component named `/work/<slug>/` on the Case studies page (pages are found by `scripts/figma-pages.mjs`, see Figma pages below); blocks by main component, text by its place in the component, never layer names; images as WebP up to 2560 wide (More work cards export no image); every page is read and checked before anything is written; content rules reported per page in `figma-pull-report.md`: placeholder text, a duplicate address, or a More work card that matches no page (matched by title with the Work page's title rules and overrides), links to its own page or links to the same page as the other card blocks that page only, its previous file is kept; if the pages' first More work cards don't form one loop through every case study the case study pass stops and writes nothing (the Wider Team, pulled first, may already be written locally; in the workflow nothing is committed); the loop is printed in the report; the "Video URL" property of Case Study Image / Single and Image and Text becomes `video` (only `https://framerate.tv/embed/<id>`, options kept; "none" is no video; anything else is a warning and left out), on case study blocks and More work cards and on `work.json` projects (a project's `video` comes from its card on the Work page only); each is checked with Framerate's oEmbed API (`https://framerate.tv/api/oembed`, the watch URL, the site's address as Referer, as Framerate's WordPress plugin does): a missing or private video is a warning and left out, so Framerate's error message never reaches a page, and one that can't be checked (no answer or an unexpected one) fails that page (its previous file is kept) or, for `work.json` cards, the pull; sets `href` on the `work.json` card with the same title, with overrides for Rest and QT Hotels - Reds), new Work cards (an Image Grid card on `/work/` that `work.json` doesn't have is added at its Figma position when a case study page has its title: title, subtitle, Figma's tags, `href`, its image as an 800-wide WebP in `public/assets/img/work/`, alt text the card title, listed in the report to replace; a card with no such page, no subtitle, no tags or a second card for the same page stops the pull), the Wider Team and the card location and tags from the DC-Website Figma file and writes `wider-team.json`, the team photos, `card-display.json` and `location` on matching entries in `work.json`, `leadership.json` and `offices.json`, and each Work card's subtitle from its card on the Work page (one that is empty or contains the placeholder "Subtitle" keeps the current text) (Figma's card tags are added if missing and must be the first 3 in `tags.json` order, as the card shows; a project's other tags are kept for the Work filter). `npm run pull:figma -- --dry-run` reads and checks everything and writes nothing (it lists what would change). Run by the "Pull content from Figma" workflow.
- `scripts/figma-pages.mjs` — finds the pages in the DC-Website Figma file for the pull and the Figma match (see Figma pages below). `tests/figma-pages.spec.ts` tests it without a token.
- `src/data/types.ts` — the shape of that content. This is the shape a CMS will supply later.
- `src/scripts/details-motion.js` — the Accordion and Wider Team rows' height animation (`details[data-details-motion]`): opens and closes over `--motion-duration-medium` with `--motion-ease-out` (Figma Motion "accordion expand"), read from the CSS at click time; opening a row closes the open one in its group with the same animation (its `name` is lifted while it runs); reduced motion (live), `data-motion="off"` (the gallery) and JS off keep the native instant toggle. Imported by `Accordion.astro` and `TeamMember.astro`.
- `src/scripts/motion.js` — the section scroll-reveal and image fade-in script (content photos marked `data-fade` fade in once loaded; logos and script-swapped images are not marked), also loads the Home videos (`video[data-src]`): each gets its `src` and plays when it scrolls into view and pauses when it leaves, and none loads below 640 wide, with Save-Data, on a slow-2g/2g/3g connection or with reduced motion (all followed live), inlined in `<head>` by `BaseLayout` (sets `motion-ready` on `<html>`; off for reduced motion, no JS, or `data-motion="off"`, which the gallery uses).
- `src/layouts/BaseLayout.astro` — the `<html>`/`<head>` shared by every page (fonts.css and the Matter preloads for files present at build time, CSS, noindex tag, default theme), with a `head` slot for page-specific head tags (Home: the Kia poster preload).
- `src/pages/services/index.astro` — the Services page. Puts the components together and passes in the data.
- `src/pages/work/index.astro` — the Work page (Header, Work Feature, Image Grid).
- `src/pages/work/[slug].astro` — the one case study template: a page per file in `src/data/case-studies/`; renders the blocks in order, then Contact.
- `src/pages/sitemap.xml.ts` — `/sitemap.xml`: the static pages, leaders and case studies (not `/components/`). Absolute URLs use `site` in `astro.config.mjs`.
- `src/pages/contact/index.astro` — the Contact page: Contact (form and team) as the page `<h1>` block, then Offices.
- `src/pages/components/index.astro`, `src/data/gallery.ts` (sections, Figma names and node ids, sample content) and `src/gallery/` (Entry, Panel, State, Demo, Mark and the gallery-only `gallery.css`) — the hidden component gallery (see Component gallery).
- `src/pages/index.astro` — the Home page (`/`): Hero, What we do, Facts, feature image, Contact.
- `src/components/` — one file per part of the page, each with its own behaviour script where needed:
  - `Section.astro` — the wrapper every page block sits in (width and rhythm). See Layout rules.
  - `Nav.astro` — top bar with logo, links, the light/dark theme switch and the mobile "Menu" button.
  - `MobileMenu.astro` — full-screen mobile menu: the top bar (logo, theme switch, Close) and Home, About, Work, Services, Contact (open, close, Escape, focus return).
  - `Hero.astro` — Home headline, intro and three photo cards with client logo tiles.
  - `WhatWeDo.astro` — Home "What we do": Design, Engineer, Activate words linking to the Services sections. Hover shows a word's "See services" pill, inside Figma's ".Services Button" frame (centred on the row, `--space-xs` above the pill); on screens without hover (`(hover: none)`, Figma TOUCH BEHAVIOUR) the pill shows instead for the word nearest the vertical centre of the screen, one at a time (an IntersectionObserver, no scroll listeners; Motion 300 ease-out, instant with reduced motion; not in the gallery).
  - `Header.astro` — "What we do" title, studio photo and intro.
  - `ServiceSection.astro` — one capability (title, overview, tags) plus its carousel.
  - `Carousel.astro` — slide track, caption and arrows (swipe, arrows, arrow keys, wrap-around).
  - `ContactForm.astro` — the contact form (sending is not connected yet).
  - `TeamSection.astro` (Figma "Team Section", Location × Responsive) — office tabs and contact card, linked to the form's location choice. Each tab shows its location's person and photo; values follow each breakpoint variant's bound variables, and the name and role are Body Subheader and Body below 640, Large Body Subheader and Large Body from 640 (`.t-640-*`).
  - `ImageAndText.astro` — the project card (Figma "Image and Text"): image, title, subtitle, tags. With a `video`, its image is a `VideoEmbed` and only the title and subtitle link.
  - `VideoEmbed.astro` — a Framerate video as a silent background video (Figma "Video URL" on Image and Text and Case Study Image / Single). Adds Framerate's background-mode parameters (`autoplay`, `muted`, `loop`, `background`, each `=1`, as Framerate's WordPress plugin emits them) and `dnt=1` to the Figma URL, keeping the editor's other options. Shows the poster (the image keeps its alt text); when the slot comes within one viewport it inserts Framerate's iframe at opacity 0 (`title` from the card or caption, Framerate's `allow` and `referrerpolicy`, `tabindex="-1"`, `inert`, `aria-hidden`, no pointer events), cover-cropped from 16:9 to the slot, and fades it in (`--motion-*`) once the slot is 35% visible, the player has loaded and a `no-cors` fetch reached framerate.tv (an iframe fires `load` for an error page too; if framerate.tv can't be reached the player is removed and the poster stays). It keeps playing off-screen (Framerate has no pause API). Nothing loads with reduced motion on (and the player is removed if it is turned on), with JS off, or with `data-motion="off"` (the gallery). No interface, ever.
  - `WorkFeature.astro` — the four staggered featured projects on the Work page.
  - `Offices.astro` — "Our studios" lockup and the studio cards grid (Contact page).
  - `ImageGrid.astro` — the grid of projects on the Work page.
  - `WorkFilter.astro` — the "All" plus eight tags filter under the Work header (filters in place, updates `?tag=`). It matches a card on its project's tags plus every tag on its case study page (`filterTags` in `src/data/case-studies.ts`, the card's `data-tags`); the card still shows at most 3.
  - `TagList.astro` — a list of tags as links to the filtered Work page, used by cards, text lockups and Services.
  - `CaseStudyImageSingle.astro`, `CaseStudyImageDouble.astro` (with `CaseStudyImage.astro` and `CaseStudyCaption.astro`), `Quote.astro`, `GridOneByTwo.astro` (empty or hidden column; an empty column keeps its half from 1280 and isn't drawn below, as in Figma's previews) and `Related.astro` ("More work": two linked Work cards) — the case study page blocks. `TextLockup.astro` also takes optional tags there.
  - `Footer.astro` — footer links, coat of arms and acknowledgement.
  - `Logo.astro` — the Dave Clark wordmark SVG, used by Nav, MobileMenu and Footer.
- `public/` — copied to the site unchanged: `fonts/matter/` (Matter woff2, added by Simon), `assets/img/` (images, WebP), `video/` (Home MP4s, never re-encoded; remuxed for fast start, see Images) and `robots.txt`.
- `tests/` — Playwright layout and screenshot tests (see Layout rules → Automatic checks). `npm run test`.
- `tests/figma/` and `playwright.figma.config.ts` — the Figma match check (see Layout rules → Automatic checks). `npm run test:figma`.
- `.claude/agents/` — the `researcher` and `reviewer` helpers (see How the work is split).
- `.claude/settings.json` — sets the main model (Sonnet) and the advisor (Opus) for every session.
- `.github/workflows/` — the pull request checks (including the "Framerate player" job, which installs branded Google Chrome, runs `tests/video-player.spec.ts` and keeps its screenshots and timings as the `video-player` artifact), the screenshot-update workflow, "Framerate plugin evidence" (downloads Framerate's official WordPress plugin and prints, with file and line, its embed parameters and any player messaging API; runs when the file changes, or by hand), "Clean up artifacts" (run by hand: deletes workflow artifacts older than a given number of days, default 1, and reports the space freed; report artifacts are kept 3 days) and "Pull content from Figma" (run by hand from the Actions tab: runs `npm run pull:figma` and opens a pull request into the branch it ran from; needs the "Allow GitHub Actions to create and approve pull requests" setting).
- `astro.config.mjs` — Astro settings (static output).
- `vercel.json` — tells Vercel to build with Astro and serve `dist/`, sends a noindex header for `/components/`, and a `Content-Security-Policy: frame-src 'self' https://framerate.tv https://vercel.live` on every page (Framerate videos; `'self'` for the gallery's preview frame; `vercel.live` for the Vercel toolbar and comments on previews).

## Figma pages
Since 2 Dec 2026 every page in the DC-Website Figma file is a **component** drawn at 1280 and named by its address
(`/`, `/about-us/`, `/work/forsyth-barr/`), with two **instances** of it beside it, named the same: the Tablet preview
(640 wide) and the Mobile preview (320 wide). In the previews the blocks are already swapped to their Tablet and Mobile
variants and every variable resolves in that mode.
- Only the component is the page and the content source: the pull reads it, never an instance.
- The Figma match compares the whole page at 1280 with the component, and at 640 and 320 with the previews.
- A frame named `/…` (the old structure) is ignored with a warning; two components with one address, or a page without
  both previews, fail the check.

## Design rules
- Breakpoints: mobile from 320px (base), tablet from 640px, desktop from 1280px. Mobile first. Do not add breakpoints.
- Use tokens for every colour, spacing value, type size and radius. Never hard-code a value that a token covers.
  If Figma has no value or token for something, use the nearest token and log it in the drift log (The one rule); never add a token in code.
- Spacing tokens are semantic and change per breakpoint (for example `--space-xl` is 48 / 64 / 96px).
- Typeface: Matter, weights 400 and 500, registered only in `src/styles/fonts.css` (imported first in `BaseLayout.astro`).
  Simon authorised the change; the Displaay Web licence is outstanding (`docs/open-items.md` → Before launch).
  Simon adds the files to `public/fonts/matter/` (`matter-regular.woff2`, `matter-medium.woff2`); never add font binaries or trial files.
  Every component and text style uses `--font-primary` (`"Matter", "Matter Fallback", system-ui, sans-serif`); never name a font family in a component or a style file (`tokens.css` still holds the generated, now unused `--font-sans`; the gallery chrome keeps its own `--gallery-font`).
  "Matter Fallback" is the site's own Inter latin 400 / 500 (pinned `@fontsource/inter`) with the `size-adjust` in `docs/typography-fallback.md`.
  A Matter face is declared and preloaded only if its file is in `public/` at build time; a missing file is never requested, falls back, and never breaks the build.
  The component gallery's own chrome also loads `@fontsource-variable/inter` (gallery page only). Do not load fonts from Google Fonts: the file can change between test runs and break the screenshot check.
- Every Figma component state and interaction must exist in code (hover, focus, open/close, selected).
- Every `:hover` rule goes inside `@media (hover:hover)` (touch screens keep `:hover` stuck after a tap); `:focus-visible` and the gallery's `.is-hover` stay outside it.
- Use the `--motion-*` tokens (in `tokens.css`) for every duration and easing. Never hard-code a duration or easing (an instant `0s` step for `visibility` is fine).
- Text styles: use the `.t-*` classes in `src/styles/base/text-styles.css`, which mirror the Figma text styles.
- Theme: each page starts in the Tokens mode (Light / Dark) its Figma page component is set to (`src/data/page-themes.json`), written on `<html data-theme>` at build so it never paints in the other theme. A visitor's choice with the Nav switch (saved as `dc-theme`) wins on every page. Both themes must keep working.
- Nav (Figma, 7 Dec): no background, blend mode Difference, and the Tokens Dark mode on the Nav alone (`data-mode="dark"` on `<header class="nav">`; `tokens.css` applies the Dark values to `[data-mode="dark"]`). Its light colours invert against what scrolls under it, so it reads on any page, photo or theme. Mid-grey areas give low contrast (accepted risk in `docs/open-items.md`).
- Maximum content width 1512px.

## Layout rules
Source of truth: the **Layout rules** page in the DC Design System Figma library
(`Cqgnv95u1nRFuvZmxSLy0S`) and its **Section** component. This is a summary; if the two
disagree, the Figma page wins. Read it with the Figma connector before changing layout.
Values are Desktop / Tablet / Mobile.

**Page structure**
- Three frames: Desktop (1280 and up, 12 columns, gutter 24, side margin 32),
  Tablet (640 to 1279, 12 columns, gutter 20, margin 24), Mobile (320 to 639, 1 column, gutter 16, margin 20).
  Margins and gutters are `--screen-margin` and `--screen-gutter`.
- Order: Nav → Sections → Contact (where used) → Footer. Mobile Menu overlay below 640.
- A page is a vertical stack of full-width Sections, centred, with no gap between them.
  Space between sections comes only from each section's own padding.
- Content never exceeds `--layout-max-width` (1512) and is always centred.

**Section** (`src/components/Section.astro`, mirrors the Figma component)
- Every block on a page sits in a `<Section width rhythm>`. The section fills the page;
  `width` caps the content and centres it:

  | width  | token                        | value            | use for |
  |--------|------------------------------|------------------|---------|
  | full   | `--layout-max-width`         | 1512             | grids, lists, full-width media, most sections |
  | large  | `--layout-content-width-lg`  | 1000 / 740 / 740 | feature media, image pairs, Life at Dave Clark |
  | medium | `--layout-content-width-md`  | 800 / 590 / 590  | long-form text, intros, profiles |
  | small  | `--layout-content-width-sm`  | 600 / 440 / 440  | headlines and short statements |

- `rhythm` sets equal top and bottom padding:

  | rhythm    | token         | value          | use for |
  |-----------|---------------|----------------|---------|
  | compact   | `--space-md`  | 48 / 32 / 24   | tight pairs (Case Study Image / Double) |
  | standard  | `--space-lg`  | 64 / 48 / 32   | most content blocks: Header, Facts, About, Grid 1x2/1x3, Accordion + Image |
  | feature   | `--space-xl`  | 96 / 64 / 48   | major blocks: Hero, Staff Grid, Image Grid, single case study images, Contact, Footer |
  | statement | `--space-2xl` | 128 / 96 / 64  | Text Lockup statements |

- The last section above the Footer keeps its rhythm padding (Figma "Page template"). The Footer's own
  top padding (`--space-xl`) adds to it, so the gap to the footer line is the section's bottom padding plus the Footer's.
- Exception: Home "What we do" uses `--space-3xl` (160 / 128 / 80) as its padding, set directly with `--section-rhythm`
  in `src/components/Section.css` (`data-spacing="3xl"`) because no Section rhythm covers it (see `docs/open-items.md`).
- Exception: `<Section flush="top|bottom|both">` removes the padding on that side, where the design butts two
  blocks together (Home: Client Cards and the feature image; Work Feature; Home Contact bottom). The layout test allows for it. Use sparingly.
- Exception: `<Section pad="…">` gives a block the padding its Figma component binds where no rhythm does
  (Desktop / Tablet / Mobile, as the 2 Dec previews resolve them): `quote` Standard top (`--space-lg`), Feature bottom (`--space-xl`);
  `contact-first` (Contact page) 64 / 48 / 48 top, 0 bottom; `offices` (Contact page) Feature top, Compact bottom (`--space-md`).
  Staff Grid, Image Grid (Feature) and Profile (Standard) use their rhythm. Values in `src/components/Section.css` (`.section--pad-*`) and the layout test's `pads` table.

**Spacing inside a section**
- Section title and its content: `--space-md` (48 / 32 / 24). This is the Section's built-in gap.
- Large blocks inside a section (hero text and image, columns): `--space-lg` (64 / 48 / 32).
- Text and its supporting text: `--space-xs` (24 / 16 / 12) or `--space-sm` (32 / 24 / 16).
- Tags and small items: `--space-4xs` (8 / 8 / 6).

**Responsive grids** (same order at every breakpoint; columns drop as the screen narrows)

| pattern       | desktop | tablet | mobile | components |
|---------------|---------|--------|--------|------------|
| Card grid     | 4 | 3 | 2 | Staff Grid |
| Project grid  | 4 | 3 | 1 | Image Grid (row gap `--space-md`, Mobile `--space-xl`) |
| Location grid | 3 | 2 | 1 | Offices |
| Text columns  | 3 | 1 | 1 | Grid 1x3 (column min `Spacing/8xl`) |
| Two-up        | 2 | 1 | 1 | Grid 1x2 (column min `Spacing/8xl`) |
| Form fields   | 2 | 2 | 1 | Contact form fields |
| List          | 2 | 1 | 1 | Wider Team (column min `Spacing/10xl`) |

**Adapts by design** (Figma, 2 Dec). A component has breakpoint variants only where variables and auto layout can't
express its smaller layouts. These adapt by design and have none: Hero, Header, Text Lockup, Text Column, Quote,
Accordion + Image, Wider Team, Related, Case Study Image / Single and Double, Grid 1x2, Grid 1x3, Filter, Footer.
Where Figma drops columns with a wrapping row and a minimum width, code does the same with the same token, so the
site stacks at the same width as Figma: a wrapping flex row whose items are `flex: 1 1 <token>` with that minimum
width, and Figma's gaps. `Spacing/8xl` (320 / 288 / 192): Grid 1x2, Grid 1x3, Case Study Image / Double, Accordion +
Image, Footer (Logo + Links, Other info). `Spacing/10xl` (448 / 384 / 256): Wider Team rows, at most two per row
(Figma's Row frames). `tests/layout.spec.ts` checks each either side of its threshold. The table above shows where
that lands at 1280, 640 and 320.

**Text styles by role** (always a `.t-*` class; never set size, line height or letter spacing by hand)
- Display: Giga, Mega — service names, home headline, statements, mobile menu links.
- Page title: H1 — Header title, Contact title.
- Section title: H2 — Leadership, Our studios, Life at Dave Clark, Quote.
- Lead / subtitle: H3 — hero intro, office subtitle, profile name.
- Eyebrow and intro line: H4 — Header eyebrow and intro, Text Lockup eyebrow, accordion titles.
- A component whose Mobile variant uses another text style takes the Mobile style's class plus a from-640 class (`.t-640-large-body`, `.t-640-large-body-sub` in `base/text-styles.css`): Team Section name and role.
- Card text: Large Body, Large Body Subheader — card titles and details in grids. Image and Text cards (Work, More work, and the Staff Grid and Offices cards, which are Image and Text instances in Figma) keep their text style for the title and subtitle (Primary, Secondary) but take the size from `--c-card-title-type` (20 / 18 / 16), as Figma binds it on top of the style; Location and the office email stay Large Body.
- Body: Body — paragraphs, nav, buttons, labels, fact descriptions.
- List rows: Body Subheader — Wider Team rows, quote attribution.
- Small print: Small Body — tags, captions, footer legal, bios.
- Numbers: Facts — statistics.

**Shape and colour**
- Images, cards, form fields: `--layout-corner-radius` (10 / 6 / 4).
- Pills and round buttons: fully rounded (999). Pill button padding `--base-3` top and bottom, `--base-4` sides.
- Page background `--color-surface-page`; headings and key text `--color-text-primary`;
  supporting text `--color-text-secondary` (never opacity on text: it fails contrast);
  dividers and field borders `--color-border-default`; image placeholders `--color-surface-subtle`.

**Always / never**
- Always link every colour, spacing, size and radius to a token. If one is missing, it is added to the
  Figma library first, then `tokens.css` is regenerated; never invent one in code.
- Always build pages from `Section` and existing components.
- Always build and check all three breakpoints.
- Always use a text style.
- Never use opacity to make text lighter; use `--color-text-secondary`.
- Never copy Figma Sites workarounds (variant-per-slide carousels, 60 accordion variables, padding used to position things).
- Code follows the Figma file: `tokens.css` and `Section.astro` mirror these rules.

**Automatic checks** (`.github/workflows/checks.yml`, run on every pull request; the pull request fails if any fails)
- Build and type check (`npm run build`, `npm run check`).
- Layout test (`tests/layout.spec.ts`): every section's width, centring and padding follow the tables above,
  at 375, 640, 1280 and 1920px.
- Screenshot test (`tests/visual.spec.ts`): every page at 375, 640, 1280 and 1920px compared with the
  approved screenshots in `tests/visual.spec.ts-snapshots/`. When a visual change is intended, add the
  `update screenshots` label to the pull request: a workflow re-takes the screenshots, commits them
  to the branch so the new images show up in the pull request for review, and re-runs the Checks.
  Merging approves them.
- Motion test (`tests/motion.spec.ts`): reveal on scroll, content visible with JS off, no motion with reduced motion, print shows everything, and the gallery opt-out.
  `settle()` in `tests/helpers.ts` scrolls through the page first, so screenshots and layout tests see the resting state with motion on. It also waits for every image fade to finish and fails, listing the image sources, if one never loads in. On pages with a Framerate video it serves a blank player instead of framerate.tv and removes the players after the scroll, so screenshots and the Figma match see the poster.
  The motion test also covers images: a held lazy photo is hidden then fades in, a held header photo (About, Profile) shows its grey frame at its final size and fades in fast without moving, a photo that fails (404) still shows, and photos show with JS off. Home: the Kia poster preload has `fetchpriority="high"` and the poster is fetched once with no unused-preload warning (1280 and 375). Home videos: no `src` or `autoplay` in the HTML (`data-src`, muted, loop, playsinline, `preload="none"`, aria-hidden, a poster); at 1280 only the videos in view are requested and play, and one pauses once it leaves; nothing is requested below 640, with Save-Data, on slow-2g/2g/3g or with reduced motion; reduced motion is followed live. Only requests, `src` and `paused` are checked (Playwright's Chromium can't decode H.264). `settle()` also takes every video back to its poster (removes `data-src` and `src`) and waits for the poster, so screenshots show the poster.
- What We Do touch test (`tests/what-we-do.spec.ts`): with touch emulated (`(hover: none)`), the pill follows the word nearest the centre of the screen, one at a time, over 300ms (0s with reduced motion), including after a jump straight past the words in either direction; hover shows no pill there; with a mouse, hover works as before and scrolling marks nothing; the gallery doesn't run it.
- Hover test (`tests/hover.spec.ts`): every `:hover` rule in the site styles (read on `/components/`, which loads every component) sits inside `@media (hover:hover)` (iOS Safari keeps `:hover` on after a tap, so an unguarded hover look sticks); with touch emulated a hovered theme switch fills only the current theme's dot; with a mouse, hover fills both.
- Wider Team tap test (`tests/wider-team.webkit.spec.ts`, iPhone WebKit): a tap on a row's header at 320 and 375 opens it and it is still open 500ms later.
- Work filter alignment (`tests/work-filter-align.ts`, run by `tests/work-filter.spec.ts` in Chromium and `tests/work-filter.webkit.spec.ts` in iPhone WebKit): every row of tags, wrapped rows included, is centred in the content at 320, 375, 640 and 1280 (Figma Filter, 10 Dec).
- Adapts by design (in `tests/layout.spec.ts`): Grid 1x2, Grid 1x3, Case Study Image / Double, Accordion + Image, Footer and Wider Team put as many columns on a row as fit at Figma's minimum width and gap, either side of each threshold.
- Accordion motion (in `tests/motion.spec.ts`): a row's height is part way at 120ms, opening another closes the first with the same animation, Enter and Space work, every row keeps its group name; instant with reduced motion and in the gallery.
- Safari hero logo test (`tests/hero-logo.webkit.spec.ts`, the `webkit-iphone` project in `playwright.config.ts`: WebKit with iPhone 13 emulation at 375 wide; only `*.webkit.spec.ts` files run there, every other test runs in the `chromium` project): on Home, each of the three hero logo tiles' corner pixel shows the tile colour in both themes (WebKit paints the poster-only `<video>` in its own layer, so the tile needs the card's `isolation` and its own `z-index`). Playwright's Linux WebKit may not layer video exactly as iOS Safari does, so this guards the stacking but can't stand in for a check on an iPhone. WebKit can't be downloaded in cloud sessions (network policy), so locally the project only runs where WebKit is installed; in CI it always runs.
- Profile test (in `tests/layout.spec.ts`): the supporting image stays on screen with no sideways scroll from 640 to 1279 wide.
- Video test (`tests/video.spec.ts`, Framerate stubbed): every `video` in the data is a Framerate embed URL; every slot's URL has the background parameters and `dnt=1` and keeps the Figma URL's options; on `/work/govt-nz-app/` (the one video: its second Single) nothing loads at the top, the player loads one viewport ahead at opacity 0, stays hidden at 20% visible and fades in at 35%, has the right attributes, covers the slot at 16:9, takes no pointer and is never reached by Tab; offline, the player is removed and the poster stays; reduced motion loads nothing (and removes the player live); the gallery loads nothing.
- Player test (`tests/video-player.spec.ts`, only in the "Framerate player" CI job, which sets `VIDEO_PLAYER=1`; branded Chrome because Mux serves H.264): the real Framerate player on `/work/govt-nz-app/` with the `vercel.json` CSP applied. Nothing loads before scrolling; once revealed it plays at 1280, 640 and 375 (not paused, muted, time moving, two screenshots 1s apart differ); no player interface shows before the first frame, while playing, or on hover or click (screenshots of a frozen frame compared exactly, and no pointer event reaches the player); the site keeps the player off-screen (whether Chrome pauses it there is reported) and it plays again in view; with reduced motion nothing loads. It logs the time from inserting the player to its first frame, and how long the player showed before its first frame.
- New pages must be added to `tests/pages.ts` so both tests cover them. Case studies are added automatically (one per file in `src/data/case-studies/`).
- CSS cascade test (`tests/css-cascade.spec.ts`, no browser): no two stylesheets style one element with one property at the same specificity in one layer, every element's stylesheet loads wherever it renders, and the layer order matches in `global.css` and `BaseLayout`.
- Gallery test (`tests/gallery.spec.ts`): fails if a component in `src/components/` is missing from the gallery, or on any console error (no exemptions).
- Font faces test (`tests/font-faces.spec.ts`): the built CSS declares a Matter face only for a file in `public/fonts/matter/`, and no page requests a missing one.
- Theme test (`tests/theme.spec.ts`): every page has a Figma theme, starts in it, has it in the built HTML; a saved choice wins on every page; the Nav switch flips, saves and keeps it.
- Font test (`tests/fonts.spec.ts` in Chromium, `tests/fonts.webkit.spec.ts` in iPhone WebKit, shared `tests/fonts-checks.ts`) at 375, 640 and 1280: both Matter files return 200, `document.fonts` reports Matter 400 and 500 loaded, a probe ("What you build defines you", 100px, `Matter, monospace`, no kerning) measures 1236.0 ±1px at 400 and 1253.0 ±1px at 500 (plain Inter 400: 1290.58px), and headings, body, nav, buttons, tags and form fields compute to `--font-primary`. While a Matter file is missing, its checks are skipped naming the path.
- Team Section test (`tests/team-section.spec.ts`): every location in `team.json` has its own person and photo with the name as alt text; at 320, 640 and 1280 a click on each tab, the arrow keys (wrapping, focus follows) and the contact form's location choice swap the name, role and 384px photo.
- Work filter test (`tests/work-filter.spec.ts`): every card's `data-tags` holds its project's tags and its case study page's; Forsyth Barr shows under Brand Strategy and Digital Design (page tags) while its card shows 3 tags.
- Pull More work check (`tests/pull-related.spec.ts`): card title matching (overrides), no match, own page, same page twice, and the loop (one loop passes and is printed; smaller loops, a skipped page, a missing first card fail).
- Pull video check (`tests/pull-videos.spec.ts`): the pull's Framerate oEmbed check (Framerate mocked): a public video is kept, 401/403/404/410 leave it out, no answer or an unexpected one can't be checked.
- Figma match (`tests/figma/`, own config `playwright.figma.config.ts`, `npm run test:figma` with `FIGMA_TOKEN` set; CI uses the `FIGMA_TOKEN` secret):
  compares each page with the DC-Website Figma file and fails on any difference. Each page is compared whole at 1280 with its page
  component and at 640 and 320 with its Tablet and Mobile preview instances (see Figma pages; found on every page except Archive and inside Figma sections).
  At all three, every Responsive variable in the DC Design System library must equal the CSS custom property with its code name.
  The previews carry the page's own settings and overrides (they are instances of the page), and the body of a closed `<details>` counts as hidden (Figma's hidden "Expanded Content").
  As in Figma, a block whose only child is a frame is read through it (Quote's figure), and a Grid column (`data-slot`, Figma's SLOT) never is.
  A font size bound to a variable (in the text style, or on the text layer on top of its style, as on the Image and Text card) is read from the library variable in the breakpoint compared (Desktop / Tablet / Mobile), and the line height and letter spacing follow it (`tests/figma-bound-size.spec.ts` tests this without a token).
  Checked: block order, x, width, padding, gap, radius, fixed heights, and the text styles, text colours, fills, border colours, spacing and radii used inside each block.
  Spacing is compared like with like: each value has a kind (padding top / right / bottom / left, vertical gap, horizontal gap, wrap gap, grid columns), and each Figma auto-layout frame meets the code element holding the same text and media (paired by role, in order). A gap counts only where it spaces something on screen (two items on different lines for a vertical gap, on one line for a horizontal one). Values that pair with nothing are still compared, by axis. Padding that an equal negative margin takes back, on a box that draws nothing (no background or border: the theme switch's tap target), moves nothing and isn't compared. A stroke drawn as an inset ring (`box-shadow: inset 0 0 0 1px`, the list tag pills: Figma's inside stroke left out of layout) is read as a shape colour, like a border (`tests/figma-strokes.spec.ts`). `tests/figma-spacing.spec.ts` runs this and the comparator it replaced (`tests/fixtures/compare-before.ts`, frozen) on the same fixtures without a token. `FIGMA_DEBUG="<block name>"` prints both sides' records for that block.
  Text is labelled and paired by role, never by layer name: a Figma text layer by its position and text style ("text 2 (H1)"), a code element by its `.t-*` class (a `.t-640-*` class from 640). A Figma-only style pairs with the code element of the same class first, then the nearest size.
  Not checked: text content, copy-driven heights, font family (Matter, or "Matter Fallback" while its files are missing).
  A slot or layer Figma hides isn't a block (a Grid 1x2 with "Show Column 1" off, as on Govt.nz app and Tencent), as the content pull reads it (`tests/figma-blocks.spec.ts`).
  Blocks are named by their main component (component set name, else component name), not the instance's layer name, which is often renamed.
  Each block carries `data-figma="<Figma component name>"` (on its Section or root element); a new block needs one.
  The components that adapt by design are listed in `tests/figma/missing-in-figma.json` and on their drift log line.
  The job posts one summary comment on the pull request and updates it on each run. Check name: `Figma match`.

## Component gallery
`/components/` is the code version of the Components page in the Figma design file, for Simon to compare
components with the design. It is hidden: not linked from the Nav or Footer, always noindex (meta tag via
`BaseLayout`'s `noindex` prop, plus an `X-Robots-Tag` header), and must be excluded from any sitemap. It follows the Figma page's sections and order, labels
each component with its exact Figma name and an "Open in Figma" link, shows every Figma state side by side
(hover and selected forced with a class such as `.is-hover`), shows ideal and awkward content, and has
a 1280 / 640 / 320 width switch. One row per component with its layout rule above its states, and a sticky index with a status dot per component.
Its chrome uses a page-scoped Linear style (`--gallery-*` properties in `src/gallery/gallery.css`, an exception to the tokens-only rule; see `docs/open-items.md`);
the components themselves are drawn with the real tokens on neutral plates. The chrome is always dark; the components follow the site's
light/dark theme, set with the Light / Dark switch in the gallery bar.
- **Every new or changed component must appear in the gallery.**

## Images
- WebP, resized for their largest display size at 2x. Carousel images 1000px wide, header 2000px wide, portraits 400px, Team Section photos 384px (2x the 192px slot), Wider Team photos 448px (2x the 224px slot).
- Content photos get `data-fade` and a grey frame (`.fade-frame`). Logos, SVGs, script-swapped images and priority (above-the-fold, `fetchpriority="high"`) images don't, except the page header photos (Header on About and Services, the Profile portrait): they use `data-fade="fast"`, whose grey frame shows from first paint whatever the motion setting (JS on; not shown with JS off), holds the photo's size and drops once the photo is in, and the photo fades in over `--motion-duration-fast`. The Home hero cards are videos (see Videos below).
- Every informative image needs meaningful alt text. Decorative images get `alt=""`.
- Framerate videos (case study Singles and cards with a Figma "Video URL"): silent background videos, via `VideoEmbed` (loaded one viewport ahead, faded in at 35% visible, no interface; nothing loads with reduced motion). The poster is the Figma image, or with none `--color-text-primary` (the fill Foxtel's former image-less Related cards had in Figma; no slot in Figma has a video and no image now; drift log row 37); it keeps the slot's Figma ratio. Never Vimeo or another host.
- Videos (Home hero cards and feature band): MP4 in `public/video/`, never re-encoded. The four current files were remuxed for fast start on 30 Nov (`ffmpeg -i in -c copy -map 0 -map_metadata 0 -movflags +faststart out`: index at the front; the video stream is bit-identical, only the container header changed, e.g. the brand and encoder tags). Each has a `poster` still (WebP in `public/assets/img/home/`), `data-src` (no `src`, no `autoplay`), `muted loop playsinline preload="none"`, `width`/`height` and `aria-hidden="true"` (decorative). No `data-fade`. `motion.js` sets `src` and plays each one only when it scrolls into view, and pauses it when it leaves; below 640 wide, with Save-Data, on a slow-2g/2g/3g connection, with reduced motion or with JS off, only the poster shows and no video downloads. `settle()` takes every video back to its poster, so tests and screenshots see the poster. The first hero card's poster (Kia; the Largest Contentful Paint image on mobile, the headline is from 640) is preloaded with `fetchpriority="high"` from `src/pages/index.astro` (BaseLayout's `head` slot); the motion test checks it is fetched once.
- Never reference temporary Figma asset URLs in code. Download assets into `public/assets/img/`.

## Accessibility (a release requirement, not a clean-up task)
- Keyboard access for every interaction, visible focus states, correct roles and labels.
- Respect `prefers-reduced-motion`.
- Check colour contrast in both light and dark modes.

## How the work is split
To keep costs down, each model does only the job it is best at:
- **Main session (Sonnet) plans and codes.** It agrees the plan with Simon, makes the changes and opens the pull request.
  Set in `.claude/settings.json`.
- **Advisor (Opus) gives a second opinion.** Consult it before locking a plan, after the same error happens twice,
  and before saying a task is done.
- **`researcher` searches** (Haiku, low effort, read-only). Use it for bigger lookups across many files or Figma.
  For a quick search of one or two files, search directly instead: starting a helper costs more.
- **`reviewer` checks before every pull request** (Opus, high effort, read-only). It checks the finished work
  against Figma and this file. Fix what it finds, or note it in the pull request, before opening one.
- Don't start a helper unless it saves work. Keep each session to one task, so the advisor has less to read.

## Working rules
- Never commit straight to `main`. Make a branch, open a pull request, and describe what changed and why in plain English.
- Keep each pull request to one change or one closely related set of changes.
- Every new or changed component must appear in the gallery (`/components/`).
- A new component's styles go in `src/components/<Name>.css`, imported by the component (`docs/css-architecture.md`). Don't add component or page rules to the global styles.
- Every pull request that changes how something looks includes images of the Figma frame and the built result side by side at 375, 640 and 1280px.
- Before opening a pull request, have `reviewer` check the work, run `npm run build` and `npm run check`, then check the page at 1280, 640 and 375px wide, and that there are no console errors.
- Things that were workarounds in Figma Sites (60 accordion variables, variant-per-slide carousels,
  query-string anchor scripts) must not be copied into code. Use the simple native approach instead.
  For carousels specifically, see Decisions in `docs/open-items.md`.

## Open items
Things waiting on Simon live in two places:
- `docs/open-items.md` holds content, brand, decisions and launch items (and accepted risks).
- `docs/figma-drift-log.md` holds anything where Figma and code differ, including its "Questions for Simon (Figma match)" section.

A difference between Figma and code is not a question: change the code to match Figma (The one rule). The "Questions for Simon (Figma match)" items are code fixes, one pull request each.
Content, brand, decisions and launch items in `docs/open-items.md` still wait on Simon; ask first.
When a PR raises something Simon needs to supply or decide, add it to the right file, and tick items off (or remove matching drift rows) when they're done.
