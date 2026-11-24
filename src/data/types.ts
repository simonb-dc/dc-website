/* The shape of the site content. A headless CMS will supply data in this
   shape later; for now it comes from the JSON files in this folder.

   - services.json: the three capability sections and their carousel slides
   - tags.json: the eight official service tags, in group order
   - team.json: the people shown in "Who you'll hear from", one per office
   - about.json: the About page text, facts and "Life at Dave Clark"
   - leadership.json: the Leadership staff grid on the About page and each leader's profile page
   - wider-team.json: everyone in "Our wider team" on the About page
   - work.json: the Work page header, the four featured projects and the image grid of projects
   - offices.json: the Contact page's "Our studios" lockup and office cards
   - home.json: the Home page hero cards (looping videos), "What we do" words, facts and feature video
   - case-studies.json: one case study page per entry (/work/<slug>/), as an ordered list of content blocks

   A slide or person without an `image` shows a grey placeholder. */

export interface Image {
  /** Path under /public, for example "/assets/img/studio.webp". WebP only. */
  src: string;
  /** Meaningful alt text. Team portraits generate theirs from the name. */
  alt?: string;
}

export interface Slide {
  client: string;
  outline: string;
  image?: Image & { alt: string };
}

/** The three groups of tags. A group's id matches a Service id, so each Services section shows its group's tags. */
export type TagGroup = "design" | "engineer" | "activate";

/** One official service tag (tags.json). The order of the file is the order tags show in everywhere. */
export interface Tag {
  /** Used in URLs and in `tags` on projects, for example "ux-design" */
  slug: string;
  label: string;
  group: TagGroup;
}

export interface Service {
  /** Used for the section's anchor, for example /services/#design */
  id: string;
  title: string;
  overview: string;
  slides: Slide[];
}

/* ---------- About page (about.json, leadership.json, wider-team.json) ---------- */

/** Page header: eyebrow, H1, intro, optional image (Figma "Header") */
export interface HeaderContent {
  /** Optional: the Work page header has none */
  eyebrow?: string;
  /** One entry per line */
  title: string[];
  intro: string;
  image?: Image & { alt: string; width: number; height: number };
}

/** One number in the Facts block */
export interface Fact {
  value: string;
  label: string;
  text: string;
  link?: { label: string; href: string };
}

/** A label and paragraph in a Text Column */
export interface Paragraph {
  title: string;
  text: string;
}

/** One person in the Leadership staff grid */
export interface Leader {
  /** Used for the profile page URL, for example /andy-brown/ */
  slug: string;
  name: string;
  role: string;
  /** Square portrait for the Leadership grid (400px) */
  image?: Image;
  /** Bio paragraphs on the profile page */
  bio: string[];
  /** Only shown on the profile page when present */
  linkedin?: string;
  /** Main profile image (800px wide) */
  profileImage: Image & { alt: string };
  /** Smaller overlapping profile image (400px). `alt: ""` means decorative. */
  supportingImage?: Image & { alt: string };
  /** Location line on the Staff Grid card, pulled from Figma. Shown only when card-display.json says so. */
  location?: string;
}

/** One person in "Our wider team". Without `image` or `bio` the open row
    shows a grey placeholder and placeholder bio. */
export interface TeamMember {
  name: string;
  role: string;
  location: "NZ" | "AUS" | "SG";
  image?: Image;
  bio?: string;
}

/** One item in an Accordion. `image` replaces the Accordion + Image picture
    while the item is open. */
export interface AccordionItem {
  title: string;
  body: string;
  image?: Image & { alt: string };
}

export interface AboutContent {
  header: HeaderContent;
  lockup: { eyebrow: string; lines: string[] };
  facts: Fact[];
  columns: Paragraph[][];
  leadershipTitle: string;
  widerTeamTitle: string;
  /** Shown in an open wider-team row until the person has their own bio */
  placeholderBio: string;
  life: {
    title: string;
    image: Image & { alt: string };
    items: AccordionItem[];
  };
}

export interface Person {
  /** Office code. Must match a location value in the contact form. */
  id: string;
  /** Office name shown on the tab */
  label: string;
  name: string;
  /** Job title, one entry per line */
  role: string[];
  image?: Image;
}

/* ---------- Work page (work.json) ---------- */

/** One project card (Figma "Image and Text"), used by Work Feature and Image Grid */
export interface Project {
  slug: string;
  title: string;
  subtitle: string;
  /** Tag slugs from tags.json */
  tags: string[];
  image: Image & { alt: string; width: number; height: number };
  /** Link to the project's case study page (src/data/case-studies.json). Empty for projects without one. */
  href?: string;
  /** Location line (Figma "Secondary › Location"), pulled from Figma. Shown only where the block shows it (card-display.json). */
  location?: string;
}

/** Whether a block's cards show their location line and tags (card-display.json, pulled from Figma) */
export interface CardDisplay {
  location: boolean;
  tags: boolean;
}

/** card-display.json: one entry per card block, by its Figma layer name */
export type CardDisplayContent = Record<"Staff Grid" | "Image Grid" | "Work Feature" | "Related" | "Offices", CardDisplay>;

export interface WorkContent {
  header: HeaderContent;
  /** The four projects in Work Feature, in order A, B, C, D */
  featured: Project[];
  /** The projects in Image Grid, in order 01 to 12 */
  projects: Project[];
}

/* ---------- Case study pages (case-studies.json) ---------- */

/** An image with its caption (Figma "Case Study Image" label: title, then text) */
export interface CaptionedImage extends Image {
  alt: string;
  width: number;
  height: number;
  /** Caption title, shown in the primary colour */
  title?: string;
  /** Caption text, shown in the secondary colour */
  caption?: string;
}

/** A column in a Grid 1x2 block */
export type GridColumn =
  | { type: "text-column"; sectionTitle?: string; paragraphs: Paragraph[] }
  /** `projects` are slugs from work.json (featured or grid); the page resolves them at build time */
  | { type: "related"; title: string; projects: string[] };

/** One content block of a case study. The page renders the blocks in order. */
export type CaseStudyBlock =
  | { type: "text-lockup"; eyebrow?: string; lines: string[]; /** Tag slugs from tags.json */ tags?: string[] }
  /** `inset` narrows the image (Figma pads the Single image on both sides) */
  | { type: "image-single"; image: CaptionedImage; inset?: boolean }
  | { type: "image-double"; images: [CaptionedImage, CaptionedImage] }
  | { type: "quote"; text: string; name: string; role: string }
  /** A null column is empty: it still takes its half on desktop and is hidden below 1280 */
  | { type: "grid-1x2"; columns: [GridColumn | null, GridColumn | null] };

export interface CaseStudy {
  /** The page is /work/<slug>/ */
  slug: string;
  /** Project name, used in the page <title> */
  title: string;
  /** Meta description */
  description: string;
  blocks: CaseStudyBlock[];
}

/* ---------- Contact page (offices.json) ---------- */

/** One studio card (Figma "Offices" grid item) */
export interface Office {
  id: string;
  city: string;
  /** One entry per line */
  address: string[];
  /** Optional: the email line is hidden when absent */
  email?: string;
  image: Image & { alt: string };
  /** Location line on the card, pulled from Figma. Shown only when card-display.json says so. */
  location?: string;
}

/** Figma "Offices": lockup and the location grid */
export interface OfficesContent {
  title: string;
  intro: string;
  offices: Office[];
}

/* ---------- Home page (home.json) ---------- */

/** The three services; picks each What we do pill's colour tokens */
export type ServiceKey = "design" | "engineer" | "activate";

/** A decorative looping video (MP4, H.264, muted) with a still `poster`. Not re-encoded by the site. */
export interface Video {
  /** Under /video/ */
  src: string;
  /** Still image shown before playback, or when playback is stopped */
  poster: string;
  width: number;
  height: number;
}

export interface HomeContent {
  hero: {
    title: string;
    intro: string;
    /** Three photo cards, each with a client logo tile on its left edge, centred top to bottom */
    cards: {
      video: Video;
      /** `themed`: src is a mark-only SVG drawn on an `--color-icon-primary` tile in `--color-icon-inverse` (flips with the theme); otherwise src is a ready-made tile image */
      logo: {
        src: string; alt: string; themed?: boolean;
        /** The tile's colour behind the logo (the client's brand colour, Figma "Logo Container"), as a hex value */
        tile?: string;
      };
    }[];
  };
  whatWeDo: {
    eyebrow: string;
    /** Each word links to its section on the Services page */
    items: { key: ServiceKey; label: string; href: string }[];
    text: string;
  };
  facts: Fact[];
  feature: Video;
}
