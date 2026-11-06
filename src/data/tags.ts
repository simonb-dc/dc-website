/* Helpers for the official tags (tags.json). Projects and text lockups store
   tag slugs; these turn them into labelled tags, in tags.json order. */
import type { Tag, TagGroup } from "./types";
import tagsData from "./tags.json";

export const tags: Tag[] = tagsData as Tag[];

/** The tags for these slugs, in tags.json order. An unknown slug fails the build. */
export function resolveTags(slugs: string[]): Tag[] {
  for (const slug of slugs) {
    if (!tags.some(t => t.slug === slug)) throw new Error(`Unknown tag slug "${slug}". Add it to src/data/tags.json first.`);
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
