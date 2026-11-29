/* Every case study page (/work/<slug>/): one JSON file each in ./case-studies/,
   written by `npm run pull:figma` from the frames named /work/<slug>/ on the
   DC-Website Figma file's Case studies page. Sorted by slug. */
import type { CaseStudy } from "./types";
import { tags } from "./tags";

const files = import.meta.glob<{ default: CaseStudy }>("./case-studies/*.json", { eager: true });

export const caseStudies: CaseStudy[] = Object.values(files)
  .map(f => f.default)
  .sort((a, b) => a.slug.localeCompare(b.slug));

/** The tags the Work filter matches a project on: its own tags plus every tag
    on its case study page (the page its `href` links to), in tags.json order.
    The card itself still shows at most 3 of the project's own tags. */
export function filterTags(project: { tags: string[]; href?: string }): string[] {
  const slug = project.href?.match(/^\/work\/([^/]+)\/$/)?.[1];
  const page = slug ? caseStudies.find(s => s.slug === slug) : undefined;
  const all = new Set([...project.tags, ...(page?.tags ?? [])]);
  return tags.filter(t => all.has(t.slug)).map(t => t.slug);
}
