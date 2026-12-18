import { test } from "node:test";
import assert from "node:assert/strict";
import { pageRows, cellText, joinPages, rulesFrom } from "../src/pdflayout.js";
import { readStructure } from "../src/structure.js";

// A text item on one line: x, baseline, text (10 pt type, ~5 pt a letter).
const T = (x, base, str) => ({ str, x0: x, x1: x + str.length * 5, y0: base - 8, y1: base + 2, base, size: 10 });
const box = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
// A ruled table: rows between ys, columns between xs.
const table = (xs, ys) => rulesFrom([
  ...ys.map((y) => box(xs[0], y - 0.5, xs[xs.length - 1], y + 0.5)),
  ...xs.map((x) => box(x - 0.5, ys[0], x + 0.5, ys[ys.length - 1])),
], 595, 842);

test("PDF tables: rows and cells come from the ruled lines", () => {
  const page = {
    width: 595, height: 842,
    rules: table([40, 200, 230, 260, 550], [100, 120, 200]),
    items: [
      T(45, 114, "Risk Assessment"),
      T(45, 134, "Slips and trips – wet floors"), T(45, 146, "cause falls"),
      T(205, 134, "4"), T(235, 134, "3"),
      T(265, 134, "-"), T(275, 134, "Use wet floor signs"),
      T(265, 146, "-"), T(275, 146, "Wear non-slip footwear"),
    ],
  };
  const rows = pageRows(page);
  assert.deepEqual(rows.map((r) => r.cells), [
    ["Risk Assessment"],
    ["Slips and trips – wet floors cause falls", "4", "3", "- Use wet floor signs\n- Wear non-slip footwear"],
  ]);
  const info = readStructure(rows);
  assert.equal(info.risks.length, 1);
  assert.deepEqual(info.risks[0].nums, [4, 3]);
  assert.deepEqual(info.risks[0].controls, ["Use wet floor signs", "Wear non-slip footwear"]);
});

test("PDF text: wrapped lines join, short lines and bullets start a new paragraph", () => {
  assert.equal(cellText([T(40, 100, "Work no less than five rungs from the"), T(40, 112, "top of the ladder.")]),
    "Work no less than five rungs from the top of the ladder.");
  assert.equal(cellText([T(40, 100, "Back strain from lifting heavy or awkward loads"), T(40, 112, "Cuts from sharp waste")], 500),
    "Back strain from lifting heavy or awkward loads\nCuts from sharp waste");
});

test("PDF pages: a table row cut by a page break is joined back up", () => {
  const rows = joinPages([
    { index: 0, height: 700, rows: [{ cells: ["Falling objects", "4", "- Use tool lanyards"], xs: [40, 200, 260], top: 600, bottom: 700 }] },
    { index: 1, height: 700, rows: [{ cells: ["- Avoid overreaching"], xs: [260], top: 0, bottom: 20 }, { cells: ["Potential Harm"], xs: [40], top: 30, bottom: 50 }] },
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].cells, ["Falling objects", "4", "- Use tool lanyards\n- Avoid overreaching"]);
  assert.equal(rows[1].top, 730);
});
