import { test, expect } from "@playwright/test";
import { measureFigma, withInstanceProps, type ColourTable } from "./figma/compare";
import type { Node, Paint } from "./figma/figma-api";

/* The Figma match check compares a block at 640 and 320 with its Tablet and
   Mobile variant, as the page instance shows it (withInstanceProps in
   tests/figma/compare.ts). A page instance's text colour overrides carry into
   the variant, as Figma keeps them when you swap a variant. These fixtures are
   shaped like Figma's Facts (534:15402): the component draws the body text in
   a secondary colour; Home overrides it to primary, About to the library's
   secondary. No Figma token needed. */

const colours: ColourTable = {
  "VariableID:primary": { dark: "#EEEEEE" },
  "VariableID:library-secondary": { dark: "#8D8D8D" },
  "VariableID:local-secondary": { dark: "#999999" },
};
const bound = (id: string): Paint => ({ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { id: `VariableID:${id}` } } });
const gradient: Paint = { type: "GRADIENT_LINEAR" };
const style = (fontSize: number) => ({ fontFamily: "Matter", fontSize, lineHeightPx: fontSize, letterSpacing: 0, fontWeight: 400 });
type Body = { fills: Paint[]; table?: Node["styleOverrideTable"]; name?: string };

/** One Facts row: a number and its label and text (one text layer, mixed colours) */
function facts(id: string, numberSize: number, body: Body): Node {
  const box = { x: 0, y: 0, width: 280, height: 100 };
  return {
    id, name: "Breakpoint", type: "COMPONENT", absoluteBoundingBox: box, layoutMode: "VERTICAL",
    children: [{
      id: `${id}:row`, name: "Statistic", type: "FRAME", absoluteBoundingBox: box, layoutMode: "VERTICAL",
      children: [
        { id: `${id}:n`, name: "70+", type: "TEXT", fills: [bound("primary")], style: style(numberSize) },
        { id: `${id}:t`, name: body.name ?? "Our team", type: "TEXT", fills: body.fills, styleOverrideTable: body.table, style: style(16) },
      ],
    }],
  };
}
// The component: label primary, body in the design file's local secondary, under a gradient fill
const component: Body = { fills: [gradient], table: { 1: { fills: [bound("primary")] }, 2: { fills: [bound("local-secondary")] } } };
const desktop = facts("1:1948", 80, component);
const mobile = facts("534:15392", 40, component);
const instance = (body: Body): Node => ({ ...facts("I1:1284", 80, body), type: "INSTANCE", componentId: "1:1948" });
const measure = (n: Node) => measureFigma(n, { sectionLike: false, theme: "dark", colours, maxWidth: 280 }).sets;

test("Home: the page sets all Facts text to primary, so the Mobile variant has primary only", () => {
  const page = instance({ fills: [bound("primary")] });
  const sets = measure(withInstanceProps(mobile, page, desktop));
  expect(Object.keys(sets["text colours"])).toEqual(["#EEEEEE"]);
  // Sizes stay the variant's
  expect(Object.keys(sets["text styles"]).sort()).toEqual(Object.keys(measure(mobile)["text styles"]).sort());
});

test("About: the page's library secondary carries over, its Desktop sizes don't", () => {
  const page = instance({ fills: [gradient], table: { 1: { fills: [bound("primary")] }, 2: { fills: [bound("library-secondary")], fontSize: 24 } } });
  const sets = measure(withInstanceProps(mobile, page, desktop));
  expect(Object.keys(sets["text colours"]).sort()).toEqual(["#8D8D8D", "#EEEEEE"]);
  expect(Object.keys(sets["text styles"]).sort()).toEqual(Object.keys(measure(mobile)["text styles"]).sort());
});

test("a text layer the page doesn't recolour keeps the variant's own colours", () => {
  const sets = measure(withInstanceProps(mobile, instance(component), desktop));
  expect(Object.keys(sets["text colours"]).sort()).toEqual(["#999999", "#EEEEEE"]);
});

test("without the page's main component, nothing carries over (as before)", () => {
  const sets = measure(withInstanceProps(mobile, instance({ fills: [bound("primary")] })));
  expect(Object.keys(sets["text colours"]).sort()).toEqual(["#999999", "#EEEEEE"]);
});

test("a renamed text layer in the variant is matched by position", () => {
  const renamed = facts("534:15392", 40, { ...component, name: "Description" });
  const sets = measure(withInstanceProps(renamed, instance({ fills: [bound("primary")] }), desktop));
  expect(Object.keys(sets["text colours"])).toEqual(["#EEEEEE"]);
});

test("an override with no text layer to land on is reported", () => {
  const short: Node = { ...mobile, children: [{ ...mobile.children![0], children: [mobile.children![0].children![0]] }] };
  const notes: string[] = [];
  withInstanceProps(short, instance({ fills: [bound("primary")] }), desktop, notes);
  expect(notes).toEqual(['Breakpoint: no text layer for the page\'s text colour override on "/Statistic/Our team".']);
});
