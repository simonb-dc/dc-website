# Open items

Things that need Simon to supply or decide, and things to do before launch.
Tick items off when they are done. See `CLAUDE.md` for the full brief.

## Waiting on Simon

Content to confirm or supply.

- [ ] Replace the five tags that are identical in all three service sections (placeholder copy).
- [ ] Activate slide 1 says "Activate placeholder": supply the real copy.
- [ ] ANZ goMoney appears twice in Activate: confirm which is correct.
- [ ] Forsyth Barr's description may be borrowed from another slide: confirm it.
- [ ] Supply real content for slides 2 to 5 (still placeholders).
- [ ] Supply three of the four team portraits (still placeholders).
- [ ] Supply the coat of arms (still a placeholder).
- [ ] Studio email addresses (Contact page).
- [ ] Larger original photos for the case study and office cards (Figma copies are low resolution).
- [ ] Real copy for placeholders: About page "Lorem"/"Dolar" text, Life at Dave Clark descriptions, case study text, "Subtitle" on QT Hotels and Octagon (Work page).
- [ ] Wider Team photos and bios (53 people).
- [ ] Review all Claude-written alt text.

## Decisions

Not yet decided by Simon. Do not settle these in code.

- [ ] **Theme switch and default theme.** A light/dark switch will go in the top nav. The default theme is undecided; dark is the default for now.
- [ ] **Carousel implementation.** How carousels should work is undecided. Ask before changing how the existing carousels work.
- [ ] **`--space-2xs` and `--space-3xs` token quirk.** They are inverted in size. Kept as exported until Simon decides.
- [ ] **Matter web licence.** Inter is a temporary stand-in until the licence is confirmed.
- [ ] Design for an opened Wider Team row (in Figma).
- [ ] Which CMS to use.

## Before launch

- [ ] Remove `<meta name="robots" content="noindex, nofollow">` from every page (currently `src/layouts/BaseLayout.astro` and `src/pages/index.astro`). It stops the preview site appearing in search results, so it must stay until launch.
- [ ] Replace `public/robots.txt` with one that allows crawling and points to the sitemap. It also stops the preview site appearing in search results, so it must stay until launch.
- [ ] Connect the contact form to a form service.
- [ ] Move GitHub and Vercel to Dave Clark accounts, on paid plans or Cloudflare.
- [ ] Domain, analytics, cookie consent, and redirects from the old site's URLs.
