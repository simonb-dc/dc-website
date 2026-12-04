import { test, expect } from "@playwright/test";
import { filterPills, migrateSlugs, nextTags, serviceGroups, slugify, themeOf } from "../scripts/pull-tags.mjs";

/* scripts/pull-tags.mjs: tags come from the Filter on /work/ (78:10979), groups
   from the Service Sections, renamed tags redirect, and each page's theme is its
   Tokens mode. No Figma token needed. */
const components = { sel: { name: "State=Selected" }, def: { name: "State=Default" }, d: { name: "Breakpoint=Desktop, Service=Design" }, e: { name: "Breakpoint=Desktop, Service=Engineer" } };
const text = (characters: string) => ({ type: "TEXT", characters });
const pill = (id: string, layer: string, label: string, state = "def") => ({ id: `I79:10998;${id}`, type: "INSTANCE", name: layer, componentId: state, children: [{ type: "FRAME", children: [text(label)] }] });
const filter = (...pills: any[]) => ({ id: "79:10998", children: [pill("78:10980", "Tag / All", "All", "sel"), ...pills] });
const section = (componentId: string, labels: string[]) => ({ id: componentId, componentId, children: [{ type: "INSTANCE", name: "Tags", children: labels.map(l => ({ type: "FRAME", children: [text(l)] })) }] });

test("the Filter's pills after its Selected one are the tags, in order, with their node ids", () => {
  const pills = filterPills(filter(pill("78:10982", "Tag / Brand Strategy", "Brand Strategy"), pill("78:10984", "Tag / Graphic Design", "Design")), components);
  expect(pills).toEqual([
    { label: "Brand Strategy", figmaId: "78:10982", layer: "Tag / Brand Strategy" },
    { label: "Design", figmaId: "78:10984", layer: "Tag / Graphic Design" },
  ]);
  expect(() => filterPills({ id: "x", children: [pill("1", "a", "A")] }, components)).toThrow(/exactly one pill in the Selected state/);
});

test("each tag's group is the Service Section that shows it", () => {
  expect(serviceGroups([section("d", ["Brand Strategy", "Design"]), section("e", ["UX"])], components, ["design", "engineer", "activate"]))
    .toEqual({ "Brand Strategy": "design", Design: "design", UX: "engineer" });
  expect(() => serviceGroups([section("d", ["UX"]), section("e", ["UX"])], components, ["design", "engineer"])).toThrow(/two Service Sections/);
});

const old = [
  { slug: "brand-strategy", label: "Brand Strategy", group: "design" },
  { slug: "graphic-design", label: "Graphic Design", group: "design" },
];
const groups = { "Brand Strategy": "design", Design: "design" };

test("first migration: matched by position, checked against the old layer name; the rename redirects", () => {
  const pills = [{ label: "Brand Strategy", figmaId: "78:10982", layer: "Tag / Brand Strategy" }, { label: "Design", figmaId: "78:10984", layer: "Tag / Graphic Design" }];
  const r = nextTags(old, pills, groups, []);
  expect(r.tags.map(t => t.slug)).toEqual(["brand-strategy", "design"]);
  expect(r.redirects).toEqual([{ from: "graphic-design", to: "design" }]);
  // A layer name that disagrees with the stored tag at that position stops the pull
  expect(() => nextTags(old, [pills[1], pills[0]], groups, [])).toThrow(/does not match/);
});

test("later renames follow the pill's node id, and redirect chains collapse", () => {
  const now = [{ slug: "brand-strategy", label: "Brand Strategy", group: "design", figmaId: "78:10982" }, { slug: "design", label: "Design", group: "design", figmaId: "78:10984" }];
  const r = nextTags(now, [{ label: "Brand Strategy", figmaId: "78:10982", layer: "x" }, { label: "Visual Design", figmaId: "78:10984", layer: "y" }], { "Brand Strategy": "design", "Visual Design": "design" }, [{ from: "graphic-design", to: "design" }]);
  expect(r.redirects).toEqual([{ from: "graphic-design", to: "visual-design" }, { from: "design", to: "visual-design" }]);
  expect(migrateSlugs(["graphic-design", "design", "saas"], r.redirects)).toEqual(["visual-design", "saas"]);
});

test("a tag the Service Sections don't show stops the pull", () => {
  expect(() => nextTags(old, [{ label: "Brand Strategy", figmaId: "1", layer: "Tag / Brand Strategy" }, { label: "Web", figmaId: "2", layer: "Tag / Graphic Design" }], groups, [])).toThrow(/shown in no Service Section: Web/);
});

test("slugs come from labels", () => {
  expect(["UX", "Content Creation", "SaaS", "Brand Strategy"].map(slugify)).toEqual(["ux", "content-creation", "saas", "brand-strategy"]);
});

test("a page's theme is its Tokens mode name; none found is null (the pull then fails)", () => {
  const collections = { "VariableCollectionId:462e/2:178": { id: "VariableCollectionId:462e/2:178", name: "Tokens", modes: [{ modeId: "2:1", name: "Light" }, { modeId: "2:2", name: "Dark" }] } };
  expect(themeOf({ "VariableCollectionId:462e/2:178": "2:2" }, collections)).toBe("dark");
  expect(themeOf({ "VariableCollectionId:462e/2:178": "2:1" }, collections)).toBe("light");
  expect(themeOf({}, collections)).toBeNull();
});
