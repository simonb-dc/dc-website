import { test, expect } from "@playwright/test";
import { figmaBlocks } from "./figma/compare";
import type { Node } from "./figma/figma-api";

/* The Figma match check lists a page's blocks with figmaBlocks
   (tests/figma/compare.ts): its visible instances, going into plain frames and
   into the slots of an instance. A slot or layer Figma hides isn't a block, as
   the content pull reads it (scripts/pull-case-studies.mjs). These fixtures
   are shaped like Govt.nz app's last Grid 1x2: "Show Column 1" off hides
   Column 1 (its Text Column), and Column 2 holds Related. No Figma token needed. */

const box = { x: 0, y: 0, width: 1216, height: 400 };
const instance = (name: string, extra: Partial<Node> = {}): Node => ({ id: name, name, type: "INSTANCE", absoluteBoundingBox: box, ...extra });
const slot = (name: string, children: Node[], visible?: boolean): Node =>
  ({ id: name, name, type: "SLOT", absoluteBoundingBox: box, children, ...(visible === undefined ? {} : { visible }) });
const grid = (column1Visible?: boolean, column2: Node[] = [instance("Related")]) => instance("Grid 1x2", {
  children: [slot("Column 1", [instance("Text Column")], column1Visible), slot("Column 2", column2)],
});
const page = (...children: Node[]): Node => ({ id: "561:5931", name: "/work/govt-nz-app/", type: "FRAME", absoluteBoundingBox: box, children });
const names = (frame: Node) => figmaBlocks(frame).map(n => n.name);

test("a slot Figma hides (Show Column 1 off) isn't a block", () => {
  expect(names(page(instance("Nav"), grid(false), instance("Contact")))).toEqual(["Nav", "Grid 1x2", "Related", "Contact"]);
});

test("both columns shown: Grid 1x2, then each column's block in order", () => {
  expect(names(page(grid()))).toEqual(["Grid 1x2", "Text Column", "Related"]);
  expect(names(page(grid(true)))).toEqual(["Grid 1x2", "Text Column", "Related"]);
});

test("a hidden instance inside a shown slot isn't a block", () => {
  expect(names(page(grid(false, [instance("Related"), instance("Quote", { visible: false })])))).toEqual(["Grid 1x2", "Related"]);
});

test("instances inside a hidden frame aren't blocks; a shown frame is walked", () => {
  const hidden: Node = { id: "f1", name: "Old blocks", type: "FRAME", visible: false, absoluteBoundingBox: box, children: [instance("Quote")] };
  const shown: Node = { id: "f2", name: "Content Carousels", type: "FRAME", absoluteBoundingBox: box, children: [instance("Service Section")] };
  expect(names(page(hidden, shown, instance(".Mobile Menu", { visible: false })))).toEqual(["Service Section"]);
});
