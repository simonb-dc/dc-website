# Open items

Things that need Simon to supply or decide, and things to do before launch.
Tick items off when they are done. See `CLAUDE.md` for the full brief.

## Waiting on Simon

Content to confirm or supply.

- [x] Replace the five tags that are identical in all three service sections (placeholder copy).
- [ ] Activate slide 1 says "Activate placeholder": supply the real copy.
- [ ] ANZ goMoney appears twice in Activate: confirm which is correct.
- [ ] Forsyth Barr's description may be borrowed from another slide: confirm it.
- [ ] Supply real content for slides 2 to 5 (still placeholders).
- [ ] Supply three of the four team portraits (still placeholders).
- [x] Supply the coat of arms. Exported from the Figma Footer (1:2186) to `public/assets/img/coat-of-arms.svg`; follows the light/dark theme.
- [ ] Studio email addresses (Contact page).
- [ ] Larger original photos for the case study and office cards.
- [ ] Higher-resolution Home videos. The hero videos are 720px wide but show at up to 488px (2x needs about 976px); the feature video is 1280px wide but shows at up to 1512px, so it is upscaled even on a standard screen.
- [ ] Real copy for placeholders: About page "Lorem"/"Dolar" text, Life at Dave Clark descriptions, case study text, "Subtitle" on QT Hotels and Octagon (Work page).
- [ ] Wider Team photos and bios (53 people).
- [ ] Review all Claude-written alt text. (The Home hero and feature videos are decorative, with no alt text.)
- [x] Home feature image: Figma annotation says "Animated with DC event photos". Now a looping video (`/video/wide-purple.mp4`).
- [ ] Confirm the four Home videos are the right content for each slot (Kia, Tencent, ANZ cards and the feature band).
- [ ] Home Facts links: Figma gives no destinations. Assumed "Meet the team" to /about-us/#leadership, "Get in touch" to /contact/, "About us" to /about-us/.
- [ ] Footer "Ideas" link destination (no page yet).
- [x] **Motion tokens in the Figma library.** Added to the library (Motion collection) and now in `tokens.css`.
- [ ] **Motion section on the Layout rules page (Figma library).** Add a Motion section to the Layout rules page in the DC Design System library, describing what moves, when and with which token (section entrance, hero sequence, hovers, carousel, accordion, theme cross-fade). Code follows `src/styles/site.css` (MOTION block) and `src/scripts/motion.js` until then.
- [ ] **Prototype interactions in the Figma design file.** Add the motion as prototype interactions in the DC-Website file, so the built motion can be compared with the design.

## Decisions

Not yet decided by Simon. Do not settle these in code.

- [ ] **Responsive image sizes (`srcset`).** Mobile downloads the same 1000px images as desktop. Not urgent; a later improvement: `srcset` / Astro image pipeline.
- [ ] **Image fade-in duration.** Content photos fade in over 300ms (`--motion-duration-medium`) once loaded. Confirm, or change to 600ms to match the section reveal. Page header photos (Header, Profile portrait) fade over 150ms (`--motion-duration-fast`), as Simon asked.
- [x] **Image cache.** `vercel.json` caches `/assets/img/` for one day (`max-age=86400`, `stale-while-revalidate=604800`). A replaced image file with the same name may show the old one for up to a day. Confirm.
- [ ] **Theme switch and default theme.** The light/dark switch is now in the top nav (next to "Get in touch" from 640, next to "Menu" on mobile). Its look is a minor call by Claude, from the hidden two-dot indicator in the Figma Nav: filled dot = theme in use (light left, dark right). Please confirm or supply a design; the 10px dots have no token (the gap is `--base-1`, 4px). The default theme is undecided; dark is the default for now.
- [ ] **Services heading break on tablet.** Figma keeps the line break after "building" on tablet (640) as well as desktop, so the build does too; mobile wraps naturally. Your review said desktop only: should tablet wrap naturally as well?
- [ ] **`flush` in the Figma library.** Code has a new Section option, `flush` (top or bottom), used on Home below the hero and above the feature image (Figma butts these blocks together). Please add it to the Section component and the Layout rules page in the DC Design System library, or say how these should be handled instead.
- [ ] **Case study inset image above 1280.** The inset image is the content width less `--space-lg` each side (Figma 1088 at 1280), so at 1920 it is 1384 wide. It used to be capped at 1000. Keep, or cap it?
- [ ] **Theme switch hover.** Hovering the switch fills both dots. Figma has no hover for the indicator: confirm or supply one.
- [ ] **Carousel implementation.** How carousels should work is undecided. Ask before changing how the existing carousels work.
- [x] **`--space-2xs` and `--space-3xs` token quirk.** Fixed: the Figma library swapped the names (3xs = 12 / 8 / 8, 2xs = 16 / 12 / 8); `tokens.css` regenerated and every use swapped, with no visual change.
- [ ] **Matter web licence.** Inter is a temporary stand-in until the licence is confirmed.
  - When Matter lands, re-check the Home "What we do" hover pills: `.what-we-do__pill` is `top: 41.5%` (in `src/styles/site.css`), tuned on the Inter stand-in so the pill centre sits 0.3623em below the top of the glyphs, which is the offset Figma draws (frames 1:1454, 1:1460, 1:1466, from node data). Matter's glyph top differs slightly, so re-measure at 375, 640 and 1280.
- [ ] Design for an opened Wider Team row (in Figma).
- [ ] Which CMS to use.
- [x] **Logo link to Home.** Done: the Nav, Mobile Menu and Footer logos all link to `/`.
- [x] **Section rhythm for `Spacing/3xl`.** Simon chose the token: Home "What we do" and the gap below the hero use `--space-3xl` (160 / 160 / 80) via `data-spacing="3xl"` in `site.css`, not a Section rhythm. Still to do in the library: add a matching Section rhythm.
- [ ] **`Spacing/3xl` = 160 at tablet also changes the Footer and profile pages.** `--space-3xl` is also the Footer inner gap (`site.css`, `.footer__inner`, all pages) and the profile support image size (`.profile__support`, 8 profile pages). Both go from 128 to 160 at 640. In DC-Website the tablet Footer (1:1338) and andy-brown profile (1:1777) frames still read 128, so the library update may not be published or accepted there. Confirm the library change is published and accepted in DC-Website, and that 160 is wanted for both. Also needs your edit: `CLAUDE.md` and `docs/figma-drift-log.md` (row 13 and its totals) still say 160 / 128 / 80.
- [ ] **Space above the Footer: Layout rules page vs Page template vs page frames.** The Layout rules page (text 15:2) says the last section has no bottom padding; the Page template (59:10839) keeps its rhythm (Standard 64 / 48 / 32); the real page frames differ again. Gap from last content to the footer line in the page frames (desktop / tablet / mobile): pages ending in Contact 96 / 64 / 48 (Contact has no bottom padding); Work (Image Grid) 192 / 128 / 96; Contact page (Offices) 144 / 96 / 72. Code now matches each frame: a last section keeps its padding by default, Contact is `flush="bottom"` except on the Contact page, Offices has 48 / 32 / 24 below (`data-pad-bottom="md"`). Please make the library consistent (Section component, Layout rules, Page template).
- [x] **Facts link underline.** Figma Home Facts (1:1284) draws all three links, including "Get in touch →", underlined. Simon chose to follow Figma: kept.
- [ ] **Home logo tile size.** Figma tiles are 92 / 92 / 60px, which has no token; code uses `--base-24` / `--base-24` / `--base-16` (96 / 96 / 64).
- [ ] **Kia logo tile in dark mode.** Figma colours it `--color-surface-subtle` (#404040 in dark mode); the exported SVG keeps it #D9D9D9 so the black Kia mark stays readable. Confirm. The mark is now black in code (approved by Simon); Figma Home still shows it white, so update Figma to match.
- [ ] **Work filter empty state.** Figma has no design for "no projects match". Code shows "No projects match this tag yet." in Body, secondary colour (it can't appear today: every tag has projects). Confirm the copy and design.
- [ ] **Work filter spacing.** Figma's Filter is a fixed 96px frame, so wrapped rows overflow into Work Feature on tablet and mobile. Code uses even `--space-md` padding above and below the pills (compact Section). Confirm, or give the gap below.
- [ ] **Full-width footer line (parked).** Idea: run the footer's top rule edge to edge across the window instead of stopping at the page margins (Figma Footer 1:1294 stops at the margins). Parked by Simon; not built. If wanted later: draw it with `.footer__inner::before` spanning `calc(50% - 50vw)` each side, with `overflow-x: clip` on `.footer`, and update Figma.
- [ ] **Temp form embed for testing.** The Figma Home page has an orange Figma Sites test placeholder between the feature image and Contact. It is skipped in code. Decide whether a form embed belongs there.
- [ ] **Carousel arrow hover.** Not in Figma. Code fills the circle on hover; confirm or supply the design.
- [ ] **Team Member open state.** Figma has no Open=true variant. Code keeps the name underline when a row is open; confirm.
- [ ] **Engineer pill contrast.** White on the Engineer pink is about 3.5:1, below the 4.5:1 minimum. Built as designed; needs a brand decision (a darker pink or a different text colour).
- [ ] **Component gallery mapping (`/components/`).** Please confirm: Figma "About" is the leader Profile block; "Team Section" is TeamSelector; "Related" and "Related Case Studies" both use the one code Related block; Figma "Design / Engineer / Activate" and ".Services Button" are the What we do words and pill; there are no code counterparts for "Image 3x5", ".Icon Menu" / ".Icon Close" as components; "Wider Team", "ServiceSection" and "Section" have no entry on the Figma Components page.
- [ ] **Pause control (WCAG 2.2.2).** The Home videos loop for longer than 5 seconds, so AA needs a visible pause control. Figma has none. Reduced motion stops them, but a pause button needs a design.
- [ ] **Video cache.** `/video/` has the same one-day cache as images; a replaced file with the same name may show the old one for a day.
- [ ] **Video posters.** Posters are the first frame of each video; confirm or supply stills.
- [ ] **Mobile crop.** Portrait 2:3 hero videos are cropped to the 4:3 mobile cards, losing about half their height; confirm or supply landscape cuts. The 16:9 band video is similarly cropped to 2.23:1.
- [ ] **Video download size.** `autoplay` overrides `preload="metadata"`, so every visitor downloads all four videos (about 3.9 MB) on load, including the off-screen feature video, mobile visitors and visitors with reduced motion on. Keep, or load the feature video only as it nears the screen and skip downloads with reduced motion on?
- [ ] **Video fast start.** All four MP4s keep their index at the end of the file, so playback starts only once more of the file has arrived. `ffmpeg -c copy -movflags +faststart` would move it to the front without re-encoding, but it changes the files, which were to be used as supplied. Allow it?
- [ ] **Videos with JavaScript off.** The reduced-motion pause needs JavaScript; with it off the videos autoplay even with reduced motion on.
- [ ] **Home hero first card priority.** The Kia poster is likely the Largest Contentful Paint image but is no longer fetched with high priority (the photo used `fetchpriority="high"`). A preload could be added.
- [ ] **Home tablet offset.** Figma tablet shows the middle hero card offset by 64px; code uses `--space-lg` (48 at tablet). Pre-existing, not changed here.
- [ ] **Motion: Home hero sequence.** Hero cards are the third step (title, intro, then photo cards). Simon asked for headline + intro. Confirm.
- [ ] **Motion: colour hovers.** Existing tag, arrow, office email and Wider Team hovers animate colour at 150ms. Keep, or move to opacity-only?
- [ ] **Motion: accordion.** Content fades in, height opens instantly, closing is instant. Confirm.
- [ ] **Motion: carousel.** Arrows and arrow keys now take 300ms; swipe speed follows the finger and the browser.
- [ ] **Motion: theme cross-fade.** Uses the View Transitions API; Firefox before 144 and older Safari switch instantly.
- [ ] **Motion: Largest Contentful Paint.** The Home hero headline and cards stay hidden until the reveal runs, which may delay Largest Contentful Paint by up to about 300ms (estimated). Confirm this is acceptable.
- [ ] **Motion: no Figma spec.** Figma has no prototype or motion spec to compare against. Review the motion on the Vercel preview.

## Figma match: questions for Simon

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
- [ ] **Case study Single crop.** The three Tax Traders Single images are 16:9 (1340x754); at 5:3 about 3% is trimmed from each side. Accept the crop, or supply 5:3 exports.
- [ ] **Offices "Email" row.** Figma shows an Email row on all five cards; `offices.json` has no emails. Supply them or drop the row in Figma. Also: should the empty form status line reserve space?
- [ ] **Leadership.** Figma shows a LinkedIn link on all 8 profiles; the JSON has a URL for 3. Supply the other 5. The portrait overhang is 56px in Figma (not a token); code uses `--space-md` (48).
- [ ] **Case study Grid 1x2 gap.** Figma's second Grid 1x2 uses gap `xl` (96); the first uses `lg` (64). Code uses `lg` for both.
- [ ] **Tag pill height.** Figma cards and lockups draw tags 22px tall (5xs / 3xs in the new names); code keeps 4xs/xs (32px). `.Tags` is being rebuilt from `.Tag` in Figma; revisit after.
- [x] **Case Study Image / Single ratio.** Now 5:3, as in Figma.
- [x] **Header photo height.** Confirmed by Simon: fixed `--space-10xl` (256 / 384 / 448), as in Figma.
- [x] **Inverted `Spacing/2xs` / `3xs`.** Fixed in the library and code (see Decisions).
- [ ] **Facts row heights.** Figma rows are 117px (Home) and about 152px (About); code is 131px on both. Facts numbers have no text style in Figma.
- [ ] **Nav.** The Figma Icon Group + Menu frame is 96px wide and overflows; the logo widths (90 / 110 / 141) are raw px in Figma, so they are raw in code.
- [ ] **Quote attribution.** You asked for one colour, but the Quote component in Figma (`1:3136`) still draws the name in `Text/Primary` and the role in `Text/Secondary`, both in Body Subheader; code matches the colours but sets the role in Body. Left as is until Figma shows one colour (say which). Alignment already matches: left on mobile, centred from 640 (Figma has Desktop and Mobile variants only).
- [ ] **Services.** Pill text colour is `Text/Inverse` in Figma vs `--color-service-on-*` in code; the hover pill fill is a raw hex in Figma.
- [ ] **Related.** Figma has "Related" and "Related Case Studies" with different specs; code follows "Related".
- [ ] **Missing Tablet/Mobile variants in Figma.** Hero, Header, Accordion + Image, Team Section, Wider Team, `.Team Member`, Related, Case Study Single/Double, Grid 1x2/1x3. Existing code behaviour kept. Text Lockup without tags has no variant (current gap kept). Accordion open state isn't drawn.
- [ ] **Card text weights.** Image Grid subtitles are Large Body on mobile (was Body); wide Work Feature subtitles are weight 500 from 640. Confirm.
- [ ] **Profile spacing.** `.profile__text` top margin is now `--space-xl` (was md); mobile title margin 64 (was 32). Confirm.
- [ ] **Two-up min widths.** Figma binds `Spacing/8xl` (192 on mobile) for the Footer and Accordion + Image column minimum; code keeps 320 because 192 wraps two-up inside 320 to 639.
- [ ] **Figma mistakes to fix.** Two `/contact/` frames (code follows `1:1929`); Header "Text Size = Facts" stale on About, Work; Services intro layer named with About copy; Tax Traders subtitle has a stray "Subtitle"; Work Feature card A has a raw 4px bottom padding; `Spacing/3xl` reads 128 at tablet on the Profile frame (library says 160); Offices Mobile is 480 wide with row 3 hidden and overflowing; Desktop Grid child order mismatch; mixed Base/Spacing bindings.

## Before launch

- [ ] Remove the development-only `<meta name="robots" content="noindex, nofollow">` from every page (currently `src/layouts/BaseLayout.astro`, which every page including Home uses). It stops the preview site appearing in search results, so it must stay until launch. Keep the second tag next to it (the `noindex` prop): the hidden component gallery at `/components/` stays noindex after launch.
- [ ] Replace `public/robots.txt` with one that allows crawling and points to the sitemap. It also stops the preview site appearing in search results, so it must stay until launch.
- [ ] **Component gallery style.** The gallery (`/components/`) uses a page-scoped Linear style: its own `--gallery-*` properties in `src/gallery/gallery.css`, not tokens. This is an exception to the tokens-only rule. Revisit before launch (keep, or move to tokens). Only the gallery frame is forced dark; the components inside it use the real tokens and follow the site's light/dark theme (Light / Dark switch in the gallery bar).
- [ ] **Component gallery: open questions from the restyle.** (1) ~~Forced dark: chrome only, or specimens too?~~ Decided: chrome only; components follow the site theme. (2) A "Fit" option (the browser's own width) was added to the 1280 / 640 / 320 switch and is the default: keep it? At Fit, blocks are drawn narrower than the width their media queries see; use the switch to judge. (3) Code-only entries (Section, ServiceSection, WiderTeam) show the green "built" dot: fine, or should they look different? (4) The gallery's own type sizes, spacing and radii are also `--gallery-*` values under the same exception: OK? (5) The gallery chrome loads a second Inter package, `@fontsource-variable/inter`, for weights 510 and 590. (6) Each state is now drawn at the full width of its row, one per screen width (scroll sideways for the next), so default and hover can no longer be compared at a glance, as they can on the Figma Components page. Keep this, or put small samples side by side again? This also decides how CLAUDE.md's "shows every Figma state side by side" should read. (7) If kept: should a row show a cue that more states lie to the right (for example "1 of 3")? Today the only cue is a thin scrollbar, which macOS hides.
- [ ] When a sitemap is added, make sure it excludes `/components/` (the hidden component gallery; it is kept out of search by the noindex tag and the `X-Robots-Tag` header in `vercel.json`, so do not block it in `robots.txt`: crawlers must be able to read the noindex).
- [ ] Connect the contact form to a form service.
- [ ] Move GitHub and Vercel to Dave Clark accounts, on paid plans or Cloudflare.
- [ ] Redirect the current site's 8 service pages and their ~32 sub-pages to the matching section of the Services page.
- [ ] Domain, analytics, cookie consent, and redirects from the old site's URLs.
