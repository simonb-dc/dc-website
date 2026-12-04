/* Helpers for the official tags (tags.json). Projects and text lockups store
   tag slugs; these turn them into labelled tags, in tags.json order. */
import type { Tag, TagGroup } from "./types";
import tagsData from "./tags.json";
import redirectsData from "./tag-redirects.json";

/* Both files are written by the Figma pull from the Filter on /work/
   (scripts/pull-tags.mjs); don't edit by hand. */
export const tags: Tag[] = tagsData as Tag[];

/** Old slug → current slug, for tags renamed in Figma (the Work filter follows them) */
export const tagRedirects: { from: string; to: string }[] = redirectsData;

/** The tags for these slugs, in tags.json order. An unknown slug fails the build. */
export function resolveTags(slugs: string[]): Tag[] {
  for (const slug of slugs) {
    if (!tags.some(t => t.slug === slug)) throw new Error(`Unknown tag slug "${slug}". Tags come from the Filter on /work/ in Figma (npm run pull:figma).`);
  }
  return tags.filter(t => slugs.includes(t.slug));
}

/** The Work page filtered by this tag */
export function tagHref(slug: string): string {
  return `/work/?tag=${slug}`;
}

/** The tags in a group. A group with no tags fails the build. */
export function tagsForGroup(group: TagGroup): Tag[] {
  const found = tags.filter(t => t.group === group);
  if (!found.length) throw new Error(`No tags in group "${group}".`);
  return found;
}
