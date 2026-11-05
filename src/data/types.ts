/* The shape of the site content. A headless CMS will supply data in this
   shape later; for now it comes from the JSON files in this folder.

   - services.json: the three capability sections and their carousel slides
   - team.json: the people shown in "Who you'll hear from", one per office
   - about.json: the About page text, facts and "Life at Dave Clark"
   - leadership.json: the Leadership staff grid on the About page and each leader's profile page
   - wider-team.json: everyone in "Our wider team" on the About page
   - work.json: the Work page header, the four featured projects and the image grid of projects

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

export interface Service {
  /** Used for the section's anchor, for example /services/#design */
  id: string;
  title: string;
  overview: string;
  tags: string[];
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
  tags: string[];
  image: Image & { alt: string; width: number; height: number };
  /** Link to the case study page. Empty until those pages exist. */
  href?: string;
}

export interface WorkContent {
  header: HeaderContent;
  /** The four projects in Work Feature, in order A, B, C, D */
  featured: Project[];
  /** The projects in Image Grid, in order 01 to 12 */
  projects: Project[];
}
