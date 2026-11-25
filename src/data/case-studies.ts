/* Every case study page (/work/<slug>/): one JSON file each in ./case-studies/,
   written by `npm run pull:figma` from the frames named /work/<slug>/ on the
   DC-Website Figma file's Case studies page. Sorted by slug. */
import type { CaseStudy } from "./types";

const files = import.meta.glob<{ default: CaseStudy }>("./case-studies/*.json", { eager: true });

export const caseStudies: CaseStudy[] = Object.values(files)
  .map(f => f.default)
  .sort((a, b) => a.slug.localeCompare(b.slug));
