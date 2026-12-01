import { test, expect } from "@playwright/test";
import { figmaBlocks } from "./figma/compare";
import type { Node } from "./figma/figma-api";

/* The Figma match check reads a page frame's blocks in order (figmaBlocks in
   tests/figma/compare.ts), going into the slots of an instance (Grid 1x2's
   columns). A slot the instance hides isn't drawn, so what it holds is not a
   block. These fixtures are shaped like /work/govt-nz-app/ (541:8447): its
   "More work" Grid 1x2 has Column 1 hidden and Related in Column 2 at full
   width. No Figma token needed. */

const COLUMN_1 = "Column 1#1:0";
const leaf = (id: string, name: string, extra: Partial<Node> = {}): Node => ({ id, name, type: "INSTANCE", ...extra });
const slot = (id: string, name: string, child: Node, extra: Partial<Node> = {}): Node => ({ id, name, type: "SLOT", children: [child], ...extra });

function page(column1: Partial<Node>, props: Node["componentProperties"] = {}): Node {
  const grid: Node = {
    id: "561:5931", name: "Grid 1x2", type: "INSTANCE", componentProperties: props,
    children: [
      slot("I561:5931;1:3150", "Column 1", leaf("I561:5931;1:3150;1", "Text Column"), column1),
      slot("I561:5931;1:3151", "Column 2", leaf("I561:5931;1:3151;561:5933", "Related")),
    ],
  };
  return {
    id: "541:8447", name: "/work/govt-nz-app/", type: "FRAME",
    children: [leaf("541:8448", "Nav"), grid, leaf("541:8458", "Contact"), leaf("541:8460", ".Mobile Menu", { visible: false })],
  };
}
const names = (frame: Node) => figmaBlocks(frame).map(b => b.name);

test("a hidden slot's Text Column is not a block (govt-nz-app, tencent)", () => {
  expect(names(page({ visible: false }))).toEqual(["Nav", "Grid 1x2", "Related", "Contact"]);
});

test("a slot hidden through a boolean component property is not walked", () => {
  const hidden = page({ componentPropertyReferences: { visible: COLUMN_1 } }, { [COLUMN_1]: { type: "BOOLEAN", value: false } });
  expect(names(hidden)).toEqual(["Nav", "Grid 1x2", "Related", "Contact"]);
});

test("both columns shown: Text Column and Related, in column order (the other case studies)", () => {
  expect(names(page({}))).toEqual(["Nav", "Grid 1x2", "Text Column", "Related", "Contact"]);
});

test("a boolean property set to true keeps the column", () => {
  const shown = page({ componentPropertyReferences: { visible: COLUMN_1 } }, { [COLUMN_1]: { type: "BOOLEAN", value: true } });
  expect(names(shown)).toEqual(["Nav", "Grid 1x2", "Text Column", "Related", "Contact"]);
});
