/* Turns the Figma match results (figma-report/results/*.json) into
   figma-report/summary.md (the pull request comment) and full.md (the job
   summary). Runs after every run as the Playwright global teardown, pass or fail.

   A difference that repeats (the same block, width, property and values on
   several pages, or several times on one page, such as Nav, Contact, Footer or
   each Case Study Image) is listed once under "Shared blocks", with its pages. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Row } from "./compare";

export const MARKER = "<!-- figma-match -->";
const LIMIT = 60000; // GitHub comments are capped at 65,536 characters

type Result = { title: string; page?: string; width?: number; rows: Row[]; notes: string[] };
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const keyOf = (width: number | undefined, x: Row) => [width ?? "", x.block, x.property, x.figma, x.code].join("\u0000");

export default function report() {
  const dir = "figma-report/results";
  const results: Result[] = existsSync(dir)
    ? readdirSync(dir).filter(f => f.endsWith(".json")).map(f => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")))
    : [];
  results.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));

  // Where each difference appears
  const seen = new Map<string, { width?: number; row: Row; where: string[] }>();
  for (const r of results) for (const row of r.rows) {
    const k = keyOf(r.width, row);
    const e = seen.get(k) ?? { width: r.width, row, where: [] };
    e.where.push(r.page ?? r.title);
    seen.set(k, e);
  }
  const shared = [...seen.values()].filter(e => e.where.length > 1);
  const isShared = (r: Result, row: Row) => (seen.get(keyOf(r.width, row))?.where.length ?? 0) > 1;
  const own = results.map(r => ({ ...r, rows: r.rows.filter(row => !isShared(r, row)) }));
  const failed = own.filter(r => r.rows.length);
  const unique = seen.size;
  const failing = results.filter(r => r.rows.length).length;

  const out: string[] = [MARKER];
  if (!results.length) out.push("## Figma match: ❌ did not run", "", "No results were written. Open the job log for the error (often a missing `FIGMA_TOKEN`).");
  else if (!unique) out.push(`## Figma match: ✅ the site matches Figma (${results.length} checks)`, "");
  else out.push(`## Figma match: ❌ ${unique} difference${unique === 1 ? "" : "s"} in ${failing} of ${results.length} checks`, "");
  if (results.length) out.push(
    "Compared with the [DC-Website Figma file](https://www.figma.com/design/jflBE0QjXmZldgiO0i8i8t): pages at 1280 against their Desktop frame, blocks at 640 and 320 against their component's Tablet and Mobile variants, and the Responsive variables at all three. Figma wins: change the code to match (CLAUDE.md → The one rule). Values in brackets say where each value came from (Figma layer › layer, or code element).",
    "",
  );
  const table = (rows: string[]) => ["| Block | Property | Figma | Code |", "|---|---|---|---|", ...rows, ""];
  const line = (x: Row) => `| ${cell(x.block)} | ${cell(x.property)} | ${cell(x.figma)} | ${cell(x.code)} |`;
  if (shared.length) {
    const byWidth = new Map<string, typeof shared>();
    for (const e of shared) byWidth.set(String(e.width ?? ""), [...(byWidth.get(String(e.width ?? "")) ?? []), e]);
    out.push(`### Shared blocks: ${shared.length} difference${shared.length === 1 ? "" : "s"}, each listed once`, "");
    for (const [w, entries] of byWidth) {
      out.push(`<details><summary><b>${w ? `${w}px` : "All widths"}</b>: ${entries.length}</summary>`, "",
        "| Block | Property | Figma | Code | Where |", "|---|---|---|---|---|",
        ...entries.map(e => {
          const pages = [...new Set(e.where)];
          const where = pages.length === 1 ? `${pages[0]} (×${e.where.length})` : `${pages.length} pages: ${pages.join(", ")}`;
          return `${line(e.row)} ${cell(where)} |`;
        }),
        "", "</details>", "");
    }
  }
  if (failed.length) {
    out.push("### Per page", "", "| Check | Differences |", "|---|---|", ...failed.map(r => `| ${cell(r.title)} | ${r.rows.length} |`), "");
    for (const r of failed) {
      out.push(`<details><summary><b>${r.title}</b>: ${r.rows.length} difference${r.rows.length === 1 ? "" : "s"}</summary>`, "",
        ...table(r.rows.map(line)), "</details>", "");
    }
  }
  const notes = [...new Set(results.flatMap(r => r.notes))];
  if (notes.length) out.push("<details><summary>Notes (not failures)</summary>", "", ...notes.map(n => `- ${n}`), "", "</details>");

  let md = out.join("\n");
  if (md.length > LIMIT) md = md.slice(0, LIMIT) + "\n\n…cut short. The full list is in the job summary and the `figma-report` artifact.";
  mkdirSync("figma-report", { recursive: true });
  writeFileSync("figma-report/summary.md", md + "\n");
  writeFileSync("figma-report/full.md", out.join("\n") + "\n");
}
