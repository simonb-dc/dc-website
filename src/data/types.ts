/* The shape of the site content. A headless CMS will supply data in this
   shape later; for now it comes from the JSON files in this folder.

   - services.json: the three capability sections and their carousel slides
   - team.json: the people shown in "Who you'll hear from", one per office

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
