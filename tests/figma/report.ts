/* Turns the Figma match results (figma-report/results/*.json) into
   figma-report/summary.md: the pull request comment and the job summary.
   Runs after every run as the Playwright global teardown, pass or fail. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Row } from "./compare";

export const MARKER = "<!-- figma-match -->";
const LIMIT = 60000; // GitHub comments are capped at 65,536 characters

type Result = { title: string; page?: string; width?: number; rows: Row[]; notes: string[] };
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export default function report() {
  const dir = "figma-report/results";
  const results: Result[] = existsSync(dir)
    ? readdirSync(dir).filter(f => f.endsWith(".json")).map(f => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")))
    : [];
  results.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  const failed = results.filter(r => r.rows.length);
  const total = failed.reduce((n, r) => n + r.rows.length, 0);

  const out: string[] = [MARKER];
  if (!results.length) out.push("## Figma match: ❌ did not run", "", "No results were written. Open the job log for the error (often a missing `FIGMA_TOKEN`).");
  else if (!failed.length) out.push(`## Figma match: ✅ the site matches Figma (${results.length} checks)`, "");
  else out.push(`## Figma match: ❌ ${total} difference${total === 1 ? "" : "s"} in ${failed.length} of ${results.length} checks`, "");
  out.push(
    "Compared with the [DC-Website Figma file](https://www.figma.com/design/jflBE0QjXmZldgiO0i8i8t): pages at 1280 against their Desktop frame, blocks at 640 and 320 against their component's Tablet and Mobile variants, and the Responsive variables at all three. Figma wins: change the code to match (CLAUDE.md → The one rule).",
    "",
  );
  if (failed.length) {
    out.push("| Check | Differences |", "|---|---|");
    for (const r of failed) out.push(`| ${cell(r.title)} | ${r.rows.length} |`);
    out.push("");
    for (const r of failed) {
      out.push(`<details><summary><b>${r.title}</b>: ${r.rows.length} difference${r.rows.length === 1 ? "" : "s"}</summary>`, "",
        "| Block | Property | Figma | Code |", "|---|---|---|---|",
        ...r.rows.map(x => `| ${cell(x.block)} | ${cell(x.property)} | ${cell(x.figma)} | ${cell(x.code)} |`),
        "", "</details>", "");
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
