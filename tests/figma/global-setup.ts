/* Reads Figma once per run and caches it for the tests (see figma-api.ts).
   Clears the last run's report first. */
import { rmSync } from "node:fs";
import { fetchFigma, writeCache } from "./figma-api";

export default async function globalSetup() {
  rmSync("figma-report", { recursive: true, force: true });
  writeCache(await fetchFigma());
}
