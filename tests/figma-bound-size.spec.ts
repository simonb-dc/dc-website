import { test, expect } from "@playwright/test";
import { measureFigma, type Breakpoint, type SizeTable } from "./figma/compare";
import type { Node, TypeStyle } from "./figma/figma-api";

/* The Figma match check reads a font size bound to a variable in the
   breakpoint it compares (measureFigma in tests/figma/compare.ts). These
   fixtures are shaped like Figma's Image and Text card (1:2739): Primary and
   Secondary keep the Large Body text style (20, line height 110%, letter
   spacing -2%) with their size bound on the layer to Components/Card/title-type
   (20 / 18 / 16); Location is Large Body Subheader, its size bound in the
   style to Type/Large Body (20 / 18 / 18). Library variables arrive in the
   design file as "VariableID:<key>/<id>". No Figma token needed. */

const sizes: SizeTable = {
  "card-title-key": { Desktop: 20, Tablet: 18, Mobile: 16 },
  "large-body-key": { Desktop: 20, Tablet: 18, Mobile: 18 },
};
const alias = (key: string) => ({ type: "VARIABLE_ALIAS", id: `VariableID:${key}/1:1` });
// Figma reports the size drawn on its canvas: 20 here, whatever the breakpoint
const largeBody = (weight: number, bound?: string): TypeStyle => ({
  fontFamily: "Matter", fontSize: 20, fontWeight: weight, lineHeightPx: 22, lineHeightUnit: "FONT_SIZE_%", lineHeightPercentFontSize: 110,
  letterSpacing: -0.4, ...(bound ? { boundVariables: { fontSize: alias(bound) } } : {}),
});
const box = { x: 0, y: 0, width: 320, height: 22 };
// The check labels text by position and text style, never the layer name: "text 1 (Large Body)"
const textStyles = { "S:lb": "Large Body", "S:lbs": "Large Body Subheader" };
const text = (name: string, style: TypeStyle, layer?: Node["boundVariables"], styleId = "S:lb"): Node =>
  ({ id: name, name, type: "TEXT", absoluteBoundingBox: box, style, boundVariables: layer, styles: { text: styleId } });

function card(primary: Node["boundVariables"] = { fontSize: [alias("card-title-key")] }): Node {
  return {
    id: "1:2739", name: "Image Ratio=1:1", type: "COMPONENT", absoluteBoundingBox: { ...box, height: 100 }, layoutMode: "VERTICAL",
    children: [
      text("Primary", largeBody(400, "large-body-key"), primary),
      text("Secondary", largeBody(400, "large-body-key"), { fontSize: [alias("card-title-key"), alias("card-title-key")] }),
      text("Location", largeBody(500, "large-body-key"), undefined, "S:lbs"),
    ],
  };
}
const measure = (n: Node, mode: Breakpoint) => measureFigma(n, { sectionLike: false, theme: "dark", colours: {}, mode, sizes, maxWidth: 320, textStyles });
const styles = (n: Node, mode: Breakpoint) => Object.keys(measure(n, mode).sets["text styles"]).sort();

test("a size bound on top of the text style is read in each breakpoint", () => {
  expect(styles(card(), "Desktop")).toEqual(["20px / 22px / -0.5px / 400", "20px / 22px / -0.5px / 500"]);
  // Tablet: card title 18, Location (Large Body) 18
  expect(styles(card(), "Tablet")).toEqual(["18px / 20px / -0.5px / 400", "18px / 20px / -0.5px / 500"]);
  // Mobile: card title 16 (line height 17.6), Location stays Large Body 18
  expect(styles(card(), "Mobile")).toEqual(["16px / 17.5px / -0.5px / 400", "18px / 20px / -0.5px / 500"]);
});

test("the layer's binding wins over the style's", () => {
  const where = measure(card(), "Mobile").sets["text styles"];
  // Primary (text 1) and Secondary (text 2) take the card title size; Location (text 3) its style's
  expect(where["16px / 17.5px / -0.5px / 400"]).toBe("text 1 (Large Body); text 2 (Large Body)");
  expect(where["18px / 20px / -0.5px / 500"]).toBe("text 3 (Large Body Subheader)");
});

test("a variable not in the library keeps Figma's own size and is counted", () => {
  const m = measure(card({ fontSize: [alias("unknown-key")] }), "Mobile");
  expect(m.sets["text styles"]["20px / 22px / -0.5px / 400"]).toBe("text 1 (Large Body)");
  expect(m.unresolvedSizes).toBe(1);
});

test("a run with its own unbound size keeps it; a run bound to another variable reads that", () => {
  const n = card();
  n.children![0].styleOverrideTable = { 1: { fontSize: 24, lineHeightPx: 26.4 }, 2: { boundVariables: { fontSize: alias("large-body-key") } } };
  const s = styles(n, "Mobile");
  expect(s).toContain("24px / 26.5px / -0.5px / 400");
  expect(s).toContain("18px / 20px / -0.5px / 400");
});

test("without a breakpoint (no sizes) the reported size stands", () => {
  const m = measureFigma(card(), { sectionLike: false, theme: "dark", colours: {}, maxWidth: 320 });
  expect(Object.keys(m.sets["text styles"]).sort()).toEqual(["20px / 22px / -0.5px / 400", "20px / 22px / -0.5px / 500"]);
});
