# Open items

Things that need Simon to supply or decide, and things to do before launch.
Tick items off when they are done. See `CLAUDE.md` for the full brief. Figma-vs-code differences are all in `docs/figma-drift-log.md` (including the "Questions for Simon" section there).

## Waiting on Simon

Content to confirm or supply.

- [x] Replace the five tags that are identical in all three service sections (placeholder copy).
- [ ] Activate slide 1 says "Activate placeholder": supply the real copy.
- [ ] **Wider Team roles in Figma.** Renaming the tags in Figma also renamed roles in the About page's Wider Team (`1:1533`): "Motioner" (Brad Avison, Peter Torckler), "Senior Motioner" (Pete Oliver, Stewart Van der Wal), "UXer" (Sandra Hoogerbrug), "Digitaler" (Jane Bennett), "Senior Digitaler" (Tim Cooke). `wider-team.json` keeps the old roles (not pulled on 4 Dec). Fix the roles in Figma; until then, the next "Pull content from Figma" run would copy them, so check its pull request.
- [ ] ANZ goMoney appears twice in Activate: confirm which is correct.
- [ ] Forsyth Barr's description may be borrowed from another slide: confirm it. Since 2 Dec Figma also gives Foxtel Group (Design slide 5) the same text, "SaaS, UX Design, Web Development", and the site follows Figma.
- [x] Supply real content for slides 2 to 5. Done 2 Dec: all 15 slides have their Figma image and caption.
- [ ] **Carousel slide 4 copy.** In Figma, slide 4 of each carousel (Forsyth Barr, Leveraged Equities, ANZ goMoney) still says "Loreming the ipsum…". Lorem ipsum never reaches a page, so the site keeps its own text there; supply the real copy in Figma. (Activate slide 1's client, "Activate placeholder", is different: it is the name Figma gives and the site shows it until it is replaced, item above.)
- [ ] Supply three of the four team portraits (still placeholders).
- [x] Supply the coat of arms. Exported from the Figma Footer (1:2186) to `public/assets/img/coat-of-arms.svg`; follows the light/dark theme.
- [ ] Studio email addresses (Contact page).
- [ ] Larger original photos for the case study and office cards.
- [ ] Higher-resolution Home videos. The hero videos are 720px wide but show at up to 488px (2x needs about 976px); the feature video is 1280px wide but shows at up to 1512px, so it is upscaled even on a standard screen.
- [ ] Real copy for placeholders: About page "Lorem"/"Dolar" text, Life at Dave Clark descriptions. (Work card subtitles are done: pulled from Figma since 29 Nov 2026.) (Case study text is done: no case study has placeholder text since the 2026-11-25 pull.)
- [x] Wider Team photos and bios (53 people). Pulled from Figma (`npm run pull:figma`).
- [ ] Review all Claude-written alt text. (The Home hero and feature videos are decorative, with no alt text.)
- [x] **Govt.nz app video: set it in Figma.** Done (3 Dec): Govt.nz app's second image (Case Study Image / Single 2) has the stand-in Video URL (`https://framerate.tv/embed/335940ae-…`, "DC Reel 2026") in Figma, and the pull reads it into `src/data/case-studies/govt-nz-app.json`. The video tests (`tests/video.spec.ts`, `tests/video-player.spec.ts`) run on `/work/govt-nz-app/`.
- [ ] **Alt text for Work cards added by the pull** (Forsyth Barr, Auckland Rugby League, and any later ones). Figma has no alt text, so the pull uses the card title, which sits right under the image (a screen reader hears it twice). Supply a description per image; the pull lists new cards in its report.
- [ ] **Case study alt text.** Figma has no alt text, so the pull uses each image's caption title. The caption sits right under the image, so a screen reader hears the title twice. Supply real alt text per image (a place for it in Figma, or in the CMS later).
- [x] Home feature image: Figma annotation says "Animated with DC event photos". Now a looping video (`/video/wide-purple.mp4`).
- [ ] Confirm the four Home videos are the right content for each slot (Kia, Tencent, ANZ cards and the feature band).
- [ ] Home Facts links: Figma gives no destinations. Assumed "Meet the team" to /about-us/#leadership, "Get in touch" to /contact/, "About us" to /about-us/.
- [ ] Footer "Ideas" link destination (no page yet).
- [x] Create a ServiceSection component in Figma. Done: "Service Section" (192:3746) on the Components page, 9 variants (Breakpoint × Service).
- [x] **Motion tokens in the Figma library.** Added to the library (Motion collection) and now in `tokens.css`.
- [ ] **Motion section on the Layout rules page (Figma library).** Add a Motion section to the Layout rules page in the DC Design System library, describing what moves, when and with which token (section entrance, hero sequence, hovers, carousel, accordion, theme cross-fade). Code follows `src/styles/site.css` (MOTION block) and `src/scripts/motion.js` until then.
- [ ] **Prototype interactions in the Figma design file.** Add the motion as prototype interactions in the DC-Website file, so the built motion can be compared with the design.

## Decisions

Not yet decided by Simon. Do not settle these in code.

- [ ] **Responsive image sizes (`srcset`).** Mobile downloads the same 1000px images as desktop. Not urgent; a later improvement: `srcset` / Astro image pipeline.
- [x] **Image fade-in duration.** Kept as built (Simon, 30 Nov): content photos fade in over 300ms (`--motion-duration-medium`) once loaded. Page header photos (Header, Profile portrait) fade over 150ms (`--motion-duration-fast`), as Simon asked.
- [x] **Image cache.** `vercel.json` caches `/assets/img/` for one day (`max-age=86400`, `stale-while-revalidate=604800`). A replaced image file with the same name may show the old one for up to a day. Confirm.
- [x] **Default theme.** Decided (Simon, 4 Dec): each page starts in its Figma page component's Tokens mode (`src/data/page-themes.json`), and a visitor's saved choice wins on every page.
- [ ] **Theme switch look.** The light/dark switch is in the top nav (next to "Get in touch" from 640, next to "Menu" on mobile). Its look is a minor call by Claude, from the hidden two-dot indicator in the Figma Nav: filled dot = theme in use (light left, dark right). Please confirm or supply a design; the 10px dots have no token (the gap is `--space-5xs`, 4px, as bound in Figma). Figma draws the same indicator on light and dark pages: left dot outlined, right dot filled (`I1:1705;1:1503` / `I1:1705;1:1504` on Tax Traders, light; `I1:1682;1:1503` / `I1:1682;1:1504` on Work, dark; only the colour follows the theme). Code fills the dot of the theme in use, so light pages differ from Figma (drift log → Theme switch on light pages).
- [ ] **Services heading break on tablet.** Figma keeps the line break after "building" on tablet (640) as well as desktop, so the build does too; mobile wraps naturally. Your review said desktop only: should tablet wrap naturally as well?
- [ ] **`flush` in the Figma library.** Code has a new Section option, `flush` (top or bottom), used on Home below the hero and above the feature image (Figma butts these blocks together). Please add it to the Section component and the Layout rules page in the DC Design System library, or say how these should be handled instead.
- [x] **Case study inset image above 1280.** Kept as built (Simon): the inset image is the content width less `--space-lg` each side (Figma 1088 at 1280), so it grows above 1280 (1384 at 1920).
- [x] **Theme switch hover.** Kept as built (Simon, 30 Nov): hovering the switch fills both dots (Figma has no hover for the indicator).
- [ ] **More work card video.** A More work card plays only its own Figma Video URL (the card on the case study page); it does not fall back to the project's Work-card video. No Work card has a video today, so nothing shows differently yet. Should a More work card play its Work card's video when its own has none?
- [ ] **Carousel implementation.** How carousels should work is undecided. Ask before changing how the existing carousels work.
- [x] **`--space-2xs` and `--space-3xs` token quirk.** Fixed: the Figma library swapped the names (3xs = 12 / 8 / 8, 2xs = 16 / 12 / 8); `tokens.css` regenerated and every use swapped, with no visual change.
- [x] Design for an opened Wider Team row (in Figma). `.Team Member` Open=true (`282:2636`); code follows its spacing tokens.
- [ ] Which CMS to use.
- [x] **Logo link to Home.** Done: the Nav, Mobile Menu and Footer logos all link to `/`.
- [x] **Section rhythm for `Spacing/3xl`.** Simon chose the token: Home "What we do" and the gap below the hero use `--space-3xl` via `data-spacing="3xl"` in `site.css`, not a Section rhythm (160 / 128 / 80 since the library's 2 Dec update; it was 160 / 160 / 80, see below). 
- [ ] **Library: Section rhythm for `Spacing/3xl`.** Add a Section rhythm giving 160 / 128 / 80 (the library's values since 2 Dec) to the Section component in the DC Design System library (Home "What we do" sets it directly until then).
- [x] **`Spacing/3xl` = 160 at tablet also changes the Footer and profile pages.** Confirmed by Simon: Figma is 160 / 160 / 80 and `tokens.css` matches; `CLAUDE.md` and the drift log are fixed. `--space-3xl` is also the Footer inner gap (`site.css`, `.footer__inner`, all pages) and the profile support image size (`.profile__support`, 8 profile pages). Both go from 128 to 160 at 640. The tablet Footer (1:1338) and andy-brown profile (1:1777) frames in DC-Website now read 160 too (Simon, 30 Nov). **Changed 2 Dec:** the library now gives `Spacing/3xl` 160 / 128 / 80, and `tokens.css` follows it (3 Dec), so these are 128 at 640 again. DC-Website still draws 160 until it accepts the library update (drift log).
- [ ] **Space above the Footer: Layout rules page vs Page template vs page frames.** The Layout rules page (text 15:2) says the last section has no bottom padding; the Page template (59:10839) keeps its rhythm (Standard 64 / 48 / 32); the real page frames differ again. Gap from last content to the footer line in the page frames (desktop / tablet / mobile): pages ending in Contact 96 / 64 / 48 (Contact has no bottom padding); Work (Image Grid) 192 / 128 / 96; Contact page (Offices) 144 / 96 / 72. Code now matches each frame: a last section keeps its padding by default, Contact is `flush="bottom"` except on the Contact page, Offices has 48 / 32 / 24 below (`data-pad-bottom="md"`). Please make the library consistent (Section component, Layout rules, Page template).
- [x] **Kia logo tile.** Done: the tile uses `--color-icon-primary` and the mark `--color-icon-inverse`, as bound in Figma, so both flip with the theme. The Tencent and ANZ tiles are fixed brand colours with white marks in Figma and code.
- [x] **Work filter empty state.** Kept as built (Simon, 30 Nov): "No projects match this tag yet." in Body, secondary colour (Figma has no design for it; it can't appear today: every tag has projects).
- [x] **Work filter spacing.** Done (4 Dec): Figma's Filter (`78:10979`) now has no top padding and `Spacing/md` below; code follows (`<Section pad="filter">`).
- [x] **Empty form status line.** Takes no space while empty, so the form to "Who you'll hear from" gap matches Figma (64 / 64 / 48; Figma has no status line). It still announces its message to screen readers.
- [x] Tax Traders: tags, Related 'NZ' label and heading. Now built from Figma like every case study (2026-11-25 pull): 5 tags, Related "More work" with 'NZ' on both cards, 16:9 Singles.
- [ ] **Full-width footer line (parked).** Idea: run the footer's top rule edge to edge across the window instead of stopping at the page margins (Figma Footer 1:1294 stops at the margins). Parked by Simon; not built. If wanted later: draw it with `.footer__inner::before` spanning `calc(50% - 50vw)` each side, with `overflow-x: clip` on `.footer`, and update Figma.
- [ ] **Temp form embed for testing.** The Figma Home page has an orange Figma Sites test placeholder between the feature image and Contact. It is skipped in code. Decide whether a form embed belongs there.
- [x] **Carousel arrow hover.** Kept as built (Simon, 30 Nov): the circle fills on hover (not in Figma).
- [x] **Team Member open state.** Figma now has Open=true (`282:2636`), which underlines the name as code does.
- [ ] **Engineer pill contrast.** White on the Engineer pink is about 3.5:1, below the 4.5:1 minimum. Built as designed; needs a brand decision (a darker pink or a different text colour).
- [x] **Pause control (WCAG 2.2.2).** Closed: no controls, by design (Simon). Logged as an accepted risk below.
- [ ] **Video cache.** `/video/` has the same one-day cache as images; a replaced file with the same name may show the old one for a day.
- [x] **Video posters.** Kept as built (Simon, 30 Nov): each poster is the first frame of its video.
- [ ] **Mobile crop.** Portrait 2:3 hero videos are cropped to the 4:3 mobile cards, losing about half their height; confirm or supply landscape cuts. The 16:9 band video is similarly cropped to 2.23:1.
- [x] **Video download size.** Done (PR #51): each video loads only as it scrolls into view, and none loads below 640 wide, with Save-Data, on a slow connection or with reduced motion.
- [x] **Video fast start.** Done (Simon, 30 Nov): all four MP4s remuxed with `ffmpeg -c copy -map 0 -map_metadata 0 -movflags +faststart`, so the index is at the front; no re-encode (the video stream is bit-identical, checked with ffprobe; only the container header changed).
- [x] **Videos with JavaScript off.** Done (PR #51): with JavaScript off no video loads; only the poster shows.
- [x] **Home hero first card priority.** Done (Simon, 30 Nov): the Kia poster (the Largest Contentful Paint image on mobile; from 640 it is the headline) is preloaded with `fetchpriority="high"`.
- [ ] **Home tablet offset.** Figma tablet shows the middle hero card offset by 64px; code uses `--space-lg` (48 at tablet). Pre-existing, not changed here.
- [x] **Motion: Home hero sequence.** Kept as built (Simon): title, intro, then the photo cards as step 3.
- [x] **Motion: colour hovers.** Kept as built (Simon): tag, arrow, office email and Wider Team hovers animate colour at 150ms.
- [x] **Motion: accordion.** Kept as built (Simon, 30 Nov): content fades in, height opens instantly, closing is instant.
- [ ] **Motion: carousel.** Arrows and arrow keys now take 300ms; swipe speed follows the finger and the browser.
- [ ] **Motion: theme cross-fade.** Uses the View Transitions API; Firefox before 144 and older Safari switch instantly.
- [ ] **Motion: Largest Contentful Paint.** The Home hero headline and cards stay hidden until the reveal runs, which may delay Largest Contentful Paint by up to about 300ms (estimated). Confirm this is acceptable.
- [ ] **Motion: no Figma spec.** Figma has no prototype or motion spec to compare against. Review the motion on the Vercel preview.
- [ ] **Framerate watch links.** Framerate's WordPress plugin takes watch links (`/watch/<id>`, `/watch/<user>/<slug>`, `/watch/<slug>`) and turns them into embed URLs through framerate.tv's oEmbed API. The Figma pull still accepts only `https://framerate.tv/embed/<id>` (anything else is a warning and left out). Allow watch links in Figma too (the pull would then call framerate.tv's oEmbed API)?

## Accepted risks

Known gaps Simon has chosen to accept. Revisit if the decision changes.

- **WCAG 2.2.2 (Pause, Stop, Hide), Level A.** The Home hero and feature videos autoplay and loop for longer than 5 seconds with no pause, stop or hide control. Accepted by Simon (2026-11-20): no controls, by design. The videos are muted and decorative (`aria-hidden`); with reduced motion, below 640 wide, on Save-Data or a 2g/3g connection, or without JavaScript they never load (poster only), and each plays only while it is in view. This is a conformance failure against 2.2.2 if the site is audited. Extended by Simon (2026-11-26) to the Framerate background videos on case studies (Figma "Video URL": the Govt.nz app's second image today; see "Govt.nz app video" above): they autoplay and loop with no control, by design ("no interface, ever"). They are muted, the player is `aria-hidden` and `inert`, and with reduced motion on (or JavaScript off) nothing loads and only the poster shows. Off-screen they keep playing: Framerate's player has no pause API.
- **WCAG 1.4.1 (Use of Color), Level A.** As in Figma, the Facts links ("Meet the team →", "Get in touch →", "About us →") and the Footer's Department of Internal Affairs link are the same colour as the text around them, with no underline at rest or on hover. Accepted by Simon (2026-11-22): exact Figma; the DIA link confirmed as is. The Facts links are marked only by the → arrow; the Department of Internal Affairs link has no visual cue at all except the keyboard focus ring. An audit may flag both.

## Before launch

- [ ] Matter Web licence (Displaay) outstanding; Simon arranging. Required before public release.
- [ ] **Matter Fallback values.** The `size-adjust` and overrides in `src/styles/fonts.css` are as supplied (4 Dec) and unverified here (`docs/typography-fallback.md`). At 500 the fallback is 2.16px from the repository's probe width (it was 0.08). Once the Matter files are in `public/fonts/matter/`, re-measure and confirm or replace them.
- [ ] **Framerate videos on iPhone.** Not verified in CI (no Safari there). iPhone Safari, especially in Low Power Mode (which blocks autoplay), may show Framerate's paused first frame instead of a playing video. Check on a real iPhone on the Vercel preview.
- [ ] **Framerate videos that stop working between pulls.** The Figma pull checks every Video URL with Framerate and leaves out a missing or private video, so Framerate's error message never reaches a page from a pull. A video deleted or made private on Framerate after the last pull still shows Framerate's own message (framerate.tv answers 200 for the player page, so the site can't tell) until the next pull. Re-run "Pull content from Figma" after removing a video on Framerate; check each case study video on the preview before launch.
- [ ] Remove the development-only `<meta name="robots" content="noindex, nofollow">` from every page (currently `src/layouts/BaseLayout.astro`, which every page including Home uses). It stops the preview site appearing in search results, so it must stay until launch. Keep the second tag next to it (the `noindex` prop): the hidden component gallery at `/components/` stays noindex after launch.
- [ ] Replace `public/robots.txt` with one that allows crawling and points to the sitemap. It also stops the preview site appearing in search results, so it must stay until launch.
- [ ] **Component gallery style.** The gallery (`/components/`) uses a page-scoped Linear style: its own `--gallery-*` properties in `src/gallery/gallery.css`, not tokens. This is an exception to the tokens-only rule. Revisit before launch (keep, or move to tokens). Only the gallery frame is forced dark; the components inside it use the real tokens and follow the site's light/dark theme (Light / Dark switch in the gallery bar).
- [ ] **Component gallery: open questions from the restyle.** (1) ~~Forced dark: chrome only, or specimens too?~~ Decided: chrome only; components follow the site theme. (2) A "Fit" option (the browser's own width) was added to the 1280 / 640 / 320 switch and is the default: keep it? At Fit, blocks are drawn narrower than the width their media queries see; use the switch to judge. (3) ~~Code-only entries show the green "built" dot: fine?~~ Moot: every entry now maps to a Figma component (Service Section mapped, Simon). (4) The gallery's own type sizes, spacing and radii are also `--gallery-*` values under the same exception: OK? (5) The gallery chrome loads `@fontsource-variable/inter` (the only family registered as Inter since Matter replaced it; the site's Inter files are now only "Matter Fallback") for weights 510 and 590. (6) Each state is now drawn at the full width of its row, one per screen width (scroll sideways for the next), so default and hover can no longer be compared at a glance, as they can on the Figma Components page. Keep this, or put small samples side by side again? This also decides how CLAUDE.md's "shows every Figma state side by side" should read. (7) If kept: should a row show a cue that more states lie to the right (for example "1 of 3")? Today the only cue is a thin scrollbar, which macOS hides.
- [x] **Case study quote links point at the old site.** Done (30 Nov): Figma now has no daveclarkdesign.com links; the 30 Nov pull removed them from the Quote attributions on Forsyth Barr, ANZ goMoney, ANZ Internal Brand and Kia Website (now plain text).
- [ ] **Sitemap domain.** `/sitemap.xml` (`src/pages/sitemap.xml.ts`) uses `site: "https://www.daveclarkdesign.com"` in `astro.config.mjs` (the current site this replaces). Confirm the launch domain. The sitemap leaves out `/components/` (kept out of search by the noindex tag and the `X-Robots-Tag` header in `vercel.json`; do not block it in `robots.txt`: crawlers must be able to read the noindex).
- [ ] Connect the contact form to a form service.
- [ ] **Branch protection.** `main` can't require the Checks to pass on the current GitHub plan (`GET branches/main/protection` returns 403 "Upgrade to GitHub Pro"), so a red pull request can be merged. Until it can: after adding the `update screenshots` label, wait for its "Update approved screenshots" commit and the re-run Checks before merging (on #69 the commit landed 7 minutes after the merge, so `main` kept the old screenshots and Layout failed 128 of 128).
- [ ] Link "Privacy policy" in the Footer to the privacy policy page once it exists (plain text until then, as in Figma).
- [ ] Move GitHub and Vercel to Dave Clark accounts, on paid plans or Cloudflare.
- [ ] Redirect the current site's 8 service pages and their ~32 sub-pages to the matching section of the Services page.
- [ ] Domain, analytics, cookie consent, and redirects from the old site's URLs.
- [ ] **Favicon.** Neither Figma file (DC-Website, DC Design System) has a favicon or app icon, so the site has none, and every fresh browser session logs a 404 for `/favicon.ico` on its first page. The only candidate is an unlabelled 512×512 frame named `icon` on the DC-Website Archive page (`48:11593`, a white "D" on charcoal). That page is "never published", so the frame is not used. Supply the favicon in Figma, or approve that frame. Code needs an SVG plus a 32px PNG or ICO; say whether an Apple touch icon (180px) is wanted too. Code then exports it into `public/` and links it from `src/layouts/BaseLayout.astro`.
