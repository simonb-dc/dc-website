/* Structure and sample data for the hidden component gallery (/components/).
   The gallery mirrors the Figma "Components" page of DC-Website
   (jflBE0QjXmZldgiO0i8i8t, page node 51:10920): the same numbered sections, the
   same component names (leading dots included) and the same order. Section is
   the one exception: it lives in the DC Design System library and is listed
   under 01 Site-wide.
   This is gallery-only data. It is not site content and is not part of the
   CMS shape in types.ts. */
import type { AccordionItem, Image, Leader, Person, Project, TeamMember } from "./types";
import { tags } from "./tags";

export const FIGMA_FILE = "jflBE0QjXmZldgiO0i8i8t";
/** The DC Design System library (Section and the Layout rules live there) */
export const LIBRARY_FILE = "Cqgnv95u1nRFuvZmxSLy0S";
/** Link to a node of the DC-Website Figma file, or of another file (the library) */
export const figmaUrl = (nodeId: string, file = FIGMA_FILE) =>
  `https://www.figma.com/design/${file}/${file === LIBRARY_FILE ? "DC-Design-System" : "DC-Website"}?node-id=${nodeId.replace(":", "-")}`;

export interface GalleryState {
  /** The Figma variant name, shown as the label */
  name: string;
  nodeId: string;
}

export interface GalleryEntry {
  /** Used by the page to pick the demo */
  key: string;
  /** Exact Figma name, leading dot included */
  figmaName: string;
  nodeId: string;
  /** Files in src/components/ that this entry renders (directly or inside another). Each gets a data-gallery-component marker. */
  components: string[];
  states?: GalleryState[];
  /** Shown under the title */
  note?: string;
  /** No code counterpart of its own: the demo is the closest rendering, or a "Not built in code" note */
  notBuilt?: boolean;
  /** Status text when notBuilt (default: "Shared style, not a separate component") */
  badge?: string;
  /** Figma file key when the component lives in another file (the DC Design System library) */
  figmaFile?: string;
}

export interface GallerySection {
  id: string;
  title: string;
  nodeId: string;
  entries: GalleryEntry[];
}

const e = (key: string, figmaName: string, nodeId: string, components: string[], rest: Partial<GalleryEntry> = {}): GalleryEntry =>
  ({ key, figmaName, nodeId, components, ...rest });
const s = (name: string, nodeId: string): GalleryState => ({ name, nodeId });

const TOOLBAR = "Responsive variants are shown with the width switch at the top.";
/** Desktop / Tablet / Mobile variants (Quote has no Tablet) */
const resp = (d: string, t: string, m: string, noTablet = false, prop = "Responsive"): GalleryState[] =>
  noTablet
    ? [s(`${prop}=Desktop`, d), s(`${prop}=Mobile`, t)]
    : [s(`${prop}=Desktop`, d), s(`${prop}=Tablet`, t), s(`${prop}=Mobile`, m)];

export const sections: GallerySection[] = [
  {
    id: "site-wide", title: "01 Site-wide", nodeId: "200:2775",
    entries: [
      e("nav", "Nav", "1:1469", ["Nav", "Logo"], {
        states: [s("Breakpoint=Mobile", "1:1470"), s("Breakpoint=Tablet", "1:1478"), s("Breakpoint=Desktop", "1:1492")],
        note: "Breakpoint variants are shown with the width switch at the top. Below 640px the links collapse into the Menu button. The two dots are the light/dark switch (Figma's hidden Nav indicator; filled dot = theme in use). It does nothing here: use the Light / Dark switch in the gallery bar.",
      }),
      e("footer", "Footer", "1:2168", ["Footer", "Logo"]),
      e("mobileMenuButtons", "Mobile Menu Buttons", "1:2249", [], {
        states: [s("State=Menu", "1:2250"), s("State=Close", "1:2254")], notBuilt: true,
        note: "Shared style, not a separate component: the .menu-btn style, written out in Nav (Menu) and MobileMenu (Close). Shown as the same markup.",
      }),
      e("mobileMenu", ".Mobile Menu", "1:2262", ["MobileMenu", "Logo"], {
        note: "Shown open inside a contained box, as a static picture: in the gallery the Menu and Close buttons do nothing and it is not a dialog. On a real page it is fixed and covers the screen. The top bar has the theme switch beside Close, as the mobile Nav does (Figma, 2 Dec); it works here like the gallery bar's Light / Dark switch.",
      }),
      e("menuLinks", ".Menu Links", "1:2270", [], {
        states: [s("Property 1=default", "1:2271"), s("Property 1=hover", "1:2274"), s("Property 1=selected", "768:3727")], notBuilt: true,
        note: "Shared style, not a separate component: the .menu__link style used inside MobileMenu. Shown as the same markup.",
      }),
      e("iconMenu", ".Icon Menu", "1:2260", [], { notBuilt: true, note: "Shared style, not a separate component: an inline SVG inside Nav's Menu button. Shown as the same SVG." }),
      e("iconClose", ".Icon Close", "1:2258", [], { notBuilt: true, note: "Shared style, not a separate component: an inline SVG inside MobileMenu's Close button. Shown as the same SVG." }),
      e("section", "Section", "13:91", ["Section"], {
        figmaFile: LIBRARY_FILE,
        note: "From the DC Design System library (not the DC-Website Components page). The wrapper every block sits in. The optional flush prop (top or bottom) removes the padding on one side; Home uses it below the hero and above the feature image.",
      }),
    ],
  },
  {
    id: "actions-and-tags", title: "02 Actions and tags", nodeId: "200:2833",
    entries: [
      e("cta", "CTA", "1:2760", [], {
        states: [s("State=Default", "1:2761"), s("State=Hover", "1:2765")], notBuilt: true,
        note: "Shared style, not a separate component: the .cta class (Nav, MobileMenu, ContactForm). Shown as the same markup.",
      }),
      e("link", "Link", "1:2612", [], {
        states: [s("State=Default", "1:2613"), s("State=Hover", "1:2616"), s("State=Selected", "768:3721")], notBuilt: true,
        note: "Shared style, not a separate component: the .link class with .t-body (Nav, Footer, Profile). No underline: hover, focus and Selected (the current page, aria-current) dim the text to the secondary colour.",
      }),
      e("linkBold", "Link Bold", "1:2619", [], {
        states: [s("State=Default", "1:2620"), s("State=Hover", "1:2623"), s("State=Selected", "768:3724")], notBuilt: true,
        note: "Shared style, not a separate component: the .link class with .t-body-sub (Footer). Same states as Link.",
      }),
      e("filter", "Filter", "78:10979", ["WorkFilter", "ImageGrid", "ImageAndText", "TagList"], {
        note: "Live: the buttons filter the small grid under them (the gallery scopes each filter to its own demo).",
      }),
      e("tag", ".Tag", "78:10978", ["TagList", "WorkFilter"], {
        states: [s("State=Default", "78:10972"), s("State=Hover", "78:10974"), s("State=Selected", "78:10976")],
        note: "Default and Hover are links (TagList). Selected is the pressed button in the Work filter (aria-pressed).",
      }),
      e("tags", ".Tags", "1:2423", ["TagList"]),
      e("arrows", ".Arrows", "1:2418", ["Carousel"], {
        states: [s("Direction=Left", "1:2419"), s("Direction=Right", "1:2421")],
        note: "The arrows are part of Carousel: Left and Right sit side by side at the right of the caption. Carousel is shown as the closest rendering.",
      }),
    ],
  },
  {
    id: "page-sections", title: "03 Page sections", nodeId: "200:2889",
    entries: [
      e("hero", "Hero", "1:1385", ["Hero"]),
      e("header", "Header", "1:2785", ["Header"], {
        states: [
          s("Image=True, Text Size=Facts, Alignment=Center", "1:2786"), s("Image=True, Text Size=Facts, Alignment=Left", "1:2792"),
          s("Image=False, Text Size=Facts, Alignment=Center", "1:2798"), s("Image=False, Text Size=Facts, Alignment=Left", "1:2803"),
        ],
      }),
      e("textLockup", "Text Lockup", "1:3081", ["TextLockup", "TagList"], {
        states: [s("Text Size=Mega, Alignment=Center", "1:3082"), s("Text Size=Mega, Alignment=Left", "1:3087"), s("Text Size=H1, Alignment=Center", "1:3092"), s("Text Size=H1, Alignment=Left", "1:3098")],
      }),
      e("textColumn", "Text Column", "1:3051", ["TextColumn"]),
      e("whatWeDo", "What We Do", "192:636", ["WhatWeDo"], { states: resp("192:617", "192:626", "192:635", false, "Breakpoint"), note: `${TOOLBAR} Hover shows a word's pill (see Design, Engineer, Activate). On touch screens (no hover) the pill shows for the word nearest the vertical centre of the screen instead, one at a time, fading over Motion 300 ease-out; it runs on the Home page, not here, so the gallery's states stay as drawn.` }),
      e("facts", "Facts", "534:15402", ["Facts"], { states: resp("1:1948", "534:15382", "534:15392", false, "Breakpoint"), note: `${TOOLBAR} Mobile stacks each number above its text.` }),
      e("quote", "Quote", "1:3136", ["Quote"], { states: resp("1:3137", "1:3141", "", true), note: TOOLBAR }),
      e("accordion", "Accordion", "1:2236", ["Accordion"], { note: "Figma has three closed rows and no open variant. Click a row to open it (one open at a time)." }),
      e("accordionImage", "Accordion + Image", "1:2965", ["AccordionImage", "Accordion"]),
      e("contact", "Contact", "1:2626", ["Contact", "ContactForm", "TeamSection"], { states: resp("1:2627", "1:2664", "1:2701"), note: TOOLBAR }),
      e("offices", "Offices", "1:2984", ["Offices"], { states: resp("1:2985", "1:3001", "1:3016"), note: TOOLBAR }),
    ],
  },
  {
    id: "services", title: "04 Services", nodeId: "200:2963",
    entries: [
      e("serviceSection", "Service Section", "192:3746", ["ServiceSection", "Carousel", "TagList"], {
        states: [
          s("Breakpoint=Desktop, Service=Design", "192:3673"), s("Breakpoint=Desktop, Service=Engineer", "192:3682"), s("Breakpoint=Desktop, Service=Activate", "192:3691"),
          s("Breakpoint=Tablet, Service=Design", "192:3700"), s("Breakpoint=Tablet, Service=Engineer", "192:3709"), s("Breakpoint=Tablet, Service=Activate", "192:3718"),
          s("Breakpoint=Mobile, Service=Design", "192:3727"), s("Breakpoint=Mobile, Service=Engineer", "192:3736"), s("Breakpoint=Mobile, Service=Activate", "192:3745"),
        ],
        note: "One capability on the Services page, with its tag group and carousel. Breakpoint variants are shown with the width switch at the top.",
      }),
      e("serviceDesign", "Design", "1:1451", ["WhatWeDo"], { states: [s("state=Default, responsive=Desktop", "1:1452"), s("state=Hover, responsive=Desktop", "1:1454"), s("state=Default, responsive=Tablet", "609:15481"), s("state=Hover, responsive=Tablet", "609:15487"), s("state=Default, responsive=Mobile", "609:15484"), s("state=Hover, responsive=Mobile", "609:15497")], note: "Responsive variants are shown with the width switch at the top. Mapped to a word in WhatWeDo (Home). Hover shows the pill. On touch screens (no hover) the pill shows instead for the word nearest the vertical centre of the screen, one at a time, fading over Motion 300 ease-out; that runs on the Home page only, not here." }),
      e("serviceEngineer", "Engineer", "1:1457", ["WhatWeDo"], { states: [s("state=Default, responsive=Desktop", "1:1458"), s("state=Hover, responsive=Desktop", "1:1460"), s("state=Default, responsive=Tablet", "609:15507"), s("state=Hover, responsive=Tablet", "609:15513"), s("state=Default, responsive=Mobile", "609:15510"), s("state=Hover, responsive=Mobile", "609:15522")], note: TOOLBAR }),
      e("serviceActivate", "Activate", "1:1463", ["WhatWeDo"], { states: [s("state=Default, responsive=Desktop", "1:1464"), s("state=Hover, responsive=Desktop", "1:1466"), s("state=Default, responsive=Tablet", "609:15531"), s("state=Hover, responsive=Tablet", "609:15534"), s("state=Default, responsive=Mobile", "609:15540"), s("state=Hover, responsive=Mobile", "609:15543")], note: TOOLBAR }),
      e("servicesButton", ".Services Button", "1:1448", ["WhatWeDo"], { note: "Figma's frame around the pill, centred on the word's row with Spacing/xs above the pill: `.what-we-do__pill-wrap` in WhatWeDo. Shown in all three service colours, forced visible." }),
    ],
  },
  {
    id: "work", title: "05 Work", nodeId: "200:3018",
    entries: [
      e("workFeature", "Work Feature", "1:3031", ["WorkFeature", "ImageAndText"], { states: resp("1:3032", "1:3039", "1:3046", false, "Breakpoint"), note: TOOLBAR }),
      e("related", "Related", "1:2038", ["Related", "ImageAndText"]),
      e("relatedCaseStudies", "Related Case Studies", "1:3154", ["Related", "GridOneByTwo", "ImageAndText"], {
        note: "No separate code component: the code Related block is used for both Figma components. Here it sits in one half of Grid 1x2, as on case study pages (Figma frame is 1452 wide, 24px gap), or across the full width where Figma hides Column 1 (Govt.nz app, Tencent). On case study pages its two cards are Work cards linked to other case studies (\"More work\").",
      }),
    ],
  },
  {
    id: "people", title: "06 People", nodeId: "200:3050",
    entries: [
      e("profile", "Profile", "1:2128", ["Profile"], {
        states: [s("Responsive=Desktop", "1:2129"), s("Responsive=Tablet", "1:2143"), s("Responsive=Mobile", "1:2157")],
        note: "A leader's profile page. Responsive variants are shown with the width switch.",
      }),
      e("staffGrid", "Staff Grid", "1:2004", ["StaffGrid"], { states: resp("1:2005", "1:2016", "1:2027"), note: TOOLBAR }),
      e("teamSection", "Team Section", "1:2043", ["TeamSection"], {
        states: [
          s("Location=NZ, Responsive=Desktop", "1:2044"), s("Location=NZ, Responsive=Tablet", "635:25105"), s("Location=NZ, Responsive=Mobile", "636:26433"),
          s("Location=AU, Responsive=Desktop", "1:2065"), s("Location=AU, Responsive=Tablet", "635:25135"), s("Location=AU, Responsive=Mobile", "636:26402"),
          s("Location=SG, Responsive=Desktop", "1:2086"), s("Location=SG, Responsive=Tablet", "635:25165"), s("Location=SG, Responsive=Mobile", "635:26371"),
          s("Location=HK, Responsive=Desktop", "1:2107"), s("Location=HK, Responsive=Tablet", "635:25195"), s("Location=HK, Responsive=Mobile", "635:26339"),
        ],
        note: `The office tabs and contact card, one location per tab (click a tab or use the arrow keys). Each location's person and photo are pulled from its variant (npm run pull:figma). ${TOOLBAR}`,
      }),
      e("widerTeam", "Wider Team", "1:2810", ["WiderTeam", "TeamMember"], { note: "The list of .Team Member rows (one open at a time)." }),
      e("teamMember", ".Team Member", "1:2948", ["TeamMember"], {
        states: [s("Open=false", "1:2949"), s("Open=true", "282:2636")],
        note: "Name, role, location, bio and photo are pulled from Figma (npm run pull:figma).",
      }),
      e("teamMemberHeader", ".Team Member / Header", "1:2954", ["TeamMember"], {
        states: [s("State=Default", "1:2955"), s("State=Hover", "1:2960")],
      }),
    ],
  },
  {
    id: "media", title: "07 Media", nodeId: "200:3098",
    entries: [
      e("image1x1", "Image 1x1", "1:2416", ["CaseStudyImage", "CaseStudyCaption"], { notBuilt: true, badge: "Closest rendering", note: "No component of its own. The square image of Case Study Image / Double." }),
      e("image3x5", "Image 3x5", "1:2412", [], { notBuilt: true, badge: "Not built in code", note: "Not built in code: no 3:5 image exists. (ImageAndText's wide image is 5:3, landscape.)" }),
      e("image16x9", "Image 16x9", "1:2414", ["CaseStudyImage", "CaseStudyCaption"], { notBuilt: true, badge: "Not built in code", note: "Not built in code: no 16:9 image exists. (Case Study Image / Single is 5:3, as in Figma.)" }),
      e("imageAndText", "Image and Text", "1:2738", ["ImageAndText", "TagList", "VideoEmbed"], {
        states: [s("Image Ratio=1:1", "1:2739"), s("Image Ratio=5:3", "1:2749")],
        note: "Image Ratio=5:3 is the code `wide` card (landscape) from 640px. The location line shows only where Figma's page shows it (Related), from card-display.json. With a Video URL the image is a silent background video (VideoEmbed): Framerate's player in background mode loads one screen ahead and fades in over the poster once 35% visible, with no controls, no pointer events and no focus. Nothing loads with reduced motion on, and not here (the gallery has motion off), so the poster shows.",
      }),
      e("caseStudyImageSingle", "Case Study Image / Single", "1:3120", ["CaseStudyImageSingle", "CaseStudyImage", "CaseStudyCaption", "VideoEmbed"], {
        note: "Figma has one variant. The code `inset` option is shown as well. With a Video URL the image is the poster of a silent background video (VideoEmbed; on pages only, motion is off here).",
      }),
      e("caseStudyImageDouble", "Case Study Image / Double", "1:3125", ["CaseStudyImageDouble", "CaseStudyImage", "CaseStudyCaption"]),
      e("grid1x2", "Grid 1x2", "1:3149", ["GridOneByTwo", "TextColumn"]),
      e("grid1x3", "Grid 1x3", "1:3145", ["GridOneByThree", "TextColumn"]),
      e("imageGrid", "Image Grid", "1:1958", ["ImageGrid", "ImageAndText"], { states: resp("1:1959", "1:1974", "1:1989"), note: TOOLBAR }),
    ],
  },
];

/** Code components with no Figma component of their own that are not listed under a Figma entry above */
export const codeOnly: { key: string; name: string; components: string[]; note: string }[] = [];

/** Built in code: the entry has a code component of its own. Shown as the
    green status dot in the gallery index; "not built" entries get a grey one. */
export const isBuilt = (en: GalleryEntry) => !en.notBuilt && en.components.length > 0;

/** The layout rule printed above each component's states in the gallery. Copied from
    the Layout rules in CLAUDE.md (a summary of the Layout rules page in the DC
    Design System library), where a rule there names the component or plainly
    covers it (for example "round buttons" for the carousel arrows). Entries
    with no rule there show "No rule in CLAUDE.md". */
export const rules: Record<string, string> = {
  nav: "Page order: Nav, Sections, Contact (where used), Footer. Nav links in Body. Below 640 the Mobile Menu overlay takes over; there the theme dots sit --space-sm from Menu (Figma Icon Group + Menu).",
  footer: "Feature rhythm: the Footer's own top padding is --space-xl (96 / 64 / 48); below the line, --space-sm (32 / 24 / 16). Legal text in Small Body.",
  mobileMenu: "Overlay below 640. Links in a Display style (Giga or Mega). The theme dots sit --space-sm from Close.",
  menuLinks: "Display style (Giga or Mega): mobile menu links.",
  cta: "Buttons in Body.",
  link: "Nav in Body.",
  tags: "Tags in Small Body: --space-5xs across, --space-4xs between rows, --space-6xs above (Figma .Tags). Pill padding --space-5xs by --space-2xs, label --space-6xs below; in lists the 1px stroke is inside the pill (24 tall), in the Filter it counts (26). Pills use --layout-corner-radius-full.",
  tag: "Small Body. Pills are --layout-corner-radius-full, padding --space-5xs / --space-2xs; the label sits on --space-6xs bottom padding (Figma .Tag 78:10978).",
  arrows: "Round buttons are --layout-corner-radius-full.",
  filter: "Tags and small items: --space-4xs apart. No top padding, --space-md below (Figma 78:10979). Rows start at the left edge at every breakpoint (Figma, 2 Dec).",
  hero: "Section rhythm feature (--space-xl: 96 / 64 / 48). Home headline in a Display style; intro in H3. Hero text and image --space-lg apart.",
  header: "Section rhythm standard (--space-lg: 64 / 48 / 32). Title in H1; eyebrow and intro in H4.",
  textLockup: "Section rhythm statement (--space-2xl: 128 / 96 / 64). Statement in a Display style; eyebrow in H4.",
  whatWeDo: "Section width large; padding --space-3xl (160 / 160 / 80), set directly. Eyebrow in Large Body Subheader, words in Giga, statement in H2.",
  facts: "Section rhythm standard (--space-lg). Numbers in Facts; title, description and link in Body (description and link secondary). Title to description 2px (--space-6xs), to the link 12px. Each row: number and text --space-xs apart, side by side on Desktop and Tablet, stacked on Mobile.",
  quote: "Quote in H2 (section title); attribution in Body Subheader.",
  profile: "Section width medium (profiles: 800 / 590 / 590), rhythm standard. Name in H3; bio in Small Body.",
  accordion: "Accordion titles in H4.",
  accordionImage: "Section width large (Life at Dave Clark: 1000 / 740 / 740), rhythm standard. Title in H2.",
  contact: "Section rhythm feature (--space-xl). Title in H1. Form fields two-up: 2 / 2 / 1 columns. Form to “Who you’ll hear from” gap 64 / 64 / 48 (Figma binds lg on Desktop, xl on Tablet and Mobile).",
  offices: "Location grid: 3 / 2 / 1 columns. Card image and text --space-2xs apart (1:2990); city, address and email --space-4xs (Primary + Secondary, …;1:2752). \"Our studios\" in H2; office subtitle in H3. City and address sized by --c-card-title-type (20 / 18 / 16); email Large Body.",
  staffGrid: "Section rhythm feature (--space-xl). Card grid: 4 / 3 / 2 columns. Title in H2. Name and role sized by --c-card-title-type (20 / 18 / 16).",
  teamMember: "List rows in Body Subheader. Bio in Small Body.",
  teamMemberHeader: "List rows in Body Subheader.",
  workFeature: "Images --layout-corner-radius (10 / 6 / 4).",
  related: "Images --layout-corner-radius (10 / 6 / 4).",
  image1x1: "Images --layout-corner-radius (10 / 6 / 4); placeholders --color-surface-subtle. Captions in Small Body.",
  image16x9: "Images --layout-corner-radius (10 / 6 / 4); placeholders --color-surface-subtle. Captions in Small Body.",
  caseStudyImageSingle: "Section rhythm feature (--space-xl: 96 / 64 / 48). Captions in Small Body.",
  caseStudyImageDouble: "Section width large (image pairs: 1000 / 740 / 740), rhythm compact (--space-md: 48 / 32 / 24).",
  grid1x2: "Section rhythm standard (--space-lg). Two-up: 2 / 2 / 1 columns. An empty column keeps its half from 1280; below 1280 it isn't drawn, as in Figma's previews.",
  grid1x3: "Section rhythm standard (--space-lg). Text columns: 3 / 3 / 1 (columns wrap below 192).",
  imageGrid: "Section rhythm feature (--space-xl). Project grid: 4 / 3 / 1 columns; row gap --space-md, Mobile --space-xl; column gap --space-xs.",
  imageAndText: "Card title and subtitle in Large Body with the size bound to --c-card-title-type (20 / 18 / 16), also on the Staff Grid and Offices cards; location in Large Body Subheader; tags in Small Body. Image --layout-corner-radius.",
  serviceDesign: "Service names in a Display style (Giga or Mega).",
  serviceEngineer: "Service names in a Display style (Giga or Mega).",
  serviceActivate: "Service names in a Display style (Giga or Mega).",
  section: "Width caps the content: full 1512, large 1000 / 740 / 740, medium 800 / 590 / 590, small 600 / 440 / 440. Rhythm sets equal top and bottom padding. The last section above the Footer keeps its bottom padding; the Footer's top padding adds to it.",
  serviceSection: "Service names in a Display style (Giga or Mega).",
  widerTeam: "List: 2 / 1 / 1 columns (column min 448). Rows in Body Subheader.",
};

/** Every component file this page claims to render (used for a quick sanity check) */
export const allGalleryComponents = [...new Set([...sections.flatMap(x => x.entries.flatMap(en => en.components)), ...codeOnly.flatMap(c => c.components)])];

/* ---------- Awkward-content samples ---------- */

/** Figma's stand-in Video URL (on the Govt.nz app case study's second image): a Framerate embed */
export const sampleVideo = "https://framerate.tv/embed/335940ae-13aa-418a-9fc8-9c9d3c8950db?primary_color=%23ffffff&track_color=%23ffffff&theme=minimal";
export const longWord = "Pneumonoultramicroscopicsilicovolcanoconiosis-Supercalifragilisticexpialidocious";
export const longTitle = "An extraordinarily long project title that keeps going and going so that it has to wrap over many lines";
export const longText = "This is a very long piece of supporting text. It keeps going well past the length anyone would choose on purpose, so that we can see how the component copes when an editor pastes a whole paragraph into a field that was designed for a short line. " + longWord + ".";
export const missingImage = (alt: string) => ({ src: "", alt, width: 1400, height: 840 });
export const noImage: Image & { alt: string } = { src: "", alt: "Missing image" };

export const allTagSlugs = tags.map(t => t.slug);

export const awkwardProject = (tags: string[]): Project => ({
  slug: "awkward",
  title: longTitle,
  subtitle: longText,
  tags,
  image: missingImage("Project image (missing)"),
  href: "/work/",
});

export const awkwardLeaders: Leader[] = [
  { slug: "a", name: longWord, role: longTitle, bio: [longText], profileImage: { src: "", alt: "Portrait (missing)" } },
  { slug: "b", name: "Al", role: "CEO", bio: [], profileImage: { src: "", alt: "Portrait (missing)" } },
  { slug: "c", name: "Alexandria Montgomery-Featherstonehaugh", role: "Senior Principal Associate Creative Technology Director", bio: [longText], profileImage: { src: "", alt: "Portrait (missing)" } },
];

export const awkwardLeader: Leader = {
  slug: "awkward", name: longWord, role: longTitle,
  bio: [longText, longText], linkedin: "https://www.linkedin.com/",
  profileImage: { src: "", alt: "Portrait (missing)" },
};

export const awkwardTeam: Person[] = [
  { id: "NZ", label: "New Zealand", name: longWord, role: [longTitle, "New Zealand and the rest of the Pacific region"] },
  { id: "AU", label: "Australia", name: "Al", role: ["GM"] },
  { id: "SG", label: "Singapore and South East Asia region", name: "Andrew Martin", role: ["General Manager Singapore"] },
  { id: "HK", label: "Hong Kong", name: "Jonathan Tillick", role: ["Group Digital Director/Partner"] },
];

export const awkwardAccordion: AccordionItem[] = [
  { title: longTitle, body: longText },
  { title: longWord, body: longText },
];

export const awkwardMember: TeamMember = { name: longWord, role: longTitle, location: "AUS", bio: longText };
export const awkwardMembers: TeamMember[] = [
  awkwardMember,
  { name: "Al", role: "CEO", location: "NZ" },
  { name: "Alexandria Montgomery-Featherstonehaugh", role: "Senior Principal Associate Creative Technology Director", location: "SG" },
];

export const awkwardFacts = [
  { value: "1,234,567,890+", label: longTitle, text: longText, link: { label: "A very long link label that goes on →", href: "/about-us/" } },
  { value: "1", label: "Short", text: "Short.", },
  { value: longWord, label: longWord, text: longWord },
];
