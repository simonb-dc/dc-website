/* /sitemap.xml: every public page (the static pages, each leader's profile and
   each case study). The hidden component gallery (/components/) is left out on
   purpose. Absolute URLs use `site` in astro.config.mjs. */
import type { APIRoute } from "astro";
import type { Leader } from "../data/types";
import leadershipData from "../data/leadership.json";
import { caseStudies } from "../data/case-studies";

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error("Set `site` in astro.config.mjs: the sitemap needs absolute URLs.");
  const leaders: Leader[] = leadershipData;
  const paths = [
    "/", "/services/", "/about-us/", "/work/", "/contact/",
    ...leaders.map(l => `/${l.slug}/`),
    ...caseStudies.map(c => `/work/${c.slug}/`),
  ];
  const urls = paths.map(p => `  <url><loc>${new URL(p, site).href}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
};
