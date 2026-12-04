import { test, expect } from "@playwright/test";
import { classifyPages, findPages } from "../scripts/figma-pages.mjs";

/* Where the pages are in the DC-Website Figma file (scripts/figma-pages.mjs, used by
   the content pull and the Figma match check). Since 2 Dec 2026 each page is a
   COMPONENT at 1280 named by its address, with two INSTANCES of it beside it (same
   name) at 640 and 320: previews, never a page. No Figma token needed. */
type N = { id: string; name: string; type: string; componentId?: string; absoluteBoundingBox?: { width: number } };
const node = (id: string, name: string, type: string, width: number, componentId?: string): N =>
  ({ id, name, type, componentId, absoluteBoundingBox: { width } });
const page = (id: string, address: string) => [
  node(id, address, "COMPONENT", 1280),
  node(`${id}t`, address, "INSTANCE", 640, id),
  node(`${id}m`, address, "INSTANCE", 320, id),
];

test("the component is the page; its 640 and 320 instances are its Tablet and Mobile previews", () => {
  const r = classifyPages([...page("1", "/"), ...page("2", "/work/octagon/")], { needPreviews: true });
  expect(r.errors).toEqual([]);
  expect(r.pages).toEqual({
    "/": { id: "1", width: 1280, modes: {}, Tablet: "1t", Mobile: "1m" },
    "/work/octagon/": { id: "2", width: 1280, modes: {}, Tablet: "2t", Mobile: "2m" },
  });
});

test("a page's variable modes include those set on its Figma page and sections (its own win)", async () => {
  const tree: Record<string, any> = {
    canvas: { id: "canvas", type: "CANVAS", explicitVariableModes: { tokens: "light" }, children: [
      { id: "sec", type: "SECTION", name: "Section", explicitVariableModes: { responsive: "desktop" } },
      { id: "home", type: "COMPONENT", name: "/", absoluteBoundingBox: { width: 1280 }, explicitVariableModes: { tokens: "dark" } },
    ] },
    sec: { id: "sec", type: "SECTION", explicitVariableModes: { responsive: "desktop" }, children: [
      { id: "about", type: "COMPONENT", name: "/about-us/", absoluteBoundingBox: { width: 1280 } },
    ] },
  };
  const api = async (path: string) => path.includes("?depth=1") && !path.includes("/nodes")
    ? { document: { children: [{ id: "canvas", name: "Pages", type: "CANVAS", explicitVariableModes: { tokens: "light" } }] } }
    : { nodes: Object.fromEntries(decodeURIComponent(path.match(/ids=([^&]+)/)![1]).split(",").map(id => [id, { document: tree[id] }])) };
  const r = await findPages(api, "file");
  expect(r.pages["/"].modes).toEqual({ tokens: "dark" });
  expect(r.pages["/about-us/"].modes).toEqual({ tokens: "light", responsive: "desktop" });
});

test("an instance is never read as a page, even with no component beside it", () => {
  const r = classifyPages([node("9", "/contact/", "INSTANCE", 1280, "elsewhere")]);
  expect(r.pages).toEqual({});
  expect(r.warnings.join()).toContain("instance of no page component");
});

test("two page components with one address fail", () => {
  const r = classifyPages([...page("1", "/contact/"), node("3", "/contact/", "COMPONENT", 1280)]);
  expect(r.pages["/contact/"]).toBeUndefined();
  expect(r.errors.join()).toContain("2 page components named /contact/");
});

test("a page without its Mobile preview fails the check (the pull doesn't need previews)", () => {
  const nodes = page("1", "/services/").slice(0, 2);
  expect(classifyPages(nodes, { needPreviews: true }).errors).toEqual(["/services/ has no Mobile preview (an instance of the page component, 320 wide)."]);
  expect(classifyPages(nodes).errors).toEqual([]);
});

test("a frame named like a page (the old structure) is ignored and reported", () => {
  const r = classifyPages([node("5", "/work/", "FRAME", 1280), ...page("1", "/work/")]);
  expect(r.pages["/work/"].id).toBe("1");
  expect(r.warnings.join()).toContain("is a frame, not a page component");
});

test("a preview set to another breakpoint's mode than its width fails", () => {
  const nodes = page("1", "/");
  const r = classifyPages(nodes, { modeName: () => "Mobile" });
  expect(r.errors.join()).toContain("640 wide (Tablet) but set to the Mobile mode");
});
