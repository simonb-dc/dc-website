/* Every case study page (/work/<slug>/): one JSON file each in ./case-studies/,
   written by `npm run pull:figma` from the frames named /work/<slug>/ on the
   DC-Website Figma file's Case studies page. Sorted by slug. */
import type { CaseStudy, GridColumn, Project, WorkContent } from "./types";
import { tags } from "./tags";
import workData from "./work.json";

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

/** A Related ("More work") column's two cards as Work cards: each is the
    work.json project that links to the card's case study page, with the Figma
    card's own Video URL. Fails the build when a card names no page, the page
    doesn't exist or has no Work card, or the column doesn't hold two cards. */
export function relatedProjects(col: Extract<GridColumn, { type: "related" }>, from: string): Project[] {
  const work = workData as WorkContent;
  const all = [...work.featured, ...work.projects];
  const cards = col.cards ?? [];
  if (cards.length !== 2) throw new Error(`Case study "${from}": the Related block holds ${cards.length} cards, not 2.`);
  return cards.map(card => {
    if (!card.page) throw new Error(`Case study "${from}": a Related card names no page (an old file? Run "Pull content from Figma").`);
    if (!caseStudies.some(s => s.slug === card.page)) throw new Error(`Case study "${from}": Related card links to /work/${card.page}/, which has no case study page.`);
    const project = all.find(p => p.href === `/work/${card.page}/`);
    if (!project) throw new Error(`Case study "${from}": no Work card in work.json links to /work/${card.page}/, so its Related card can't be drawn.`);
    const { video: _, ...rest } = project;
    return card.video ? { ...rest, video: card.video } : rest;
  });
}
