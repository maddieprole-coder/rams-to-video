// Reads the parts of a risk assessment from its table rows. Shared by the
// Word reader (rows from the rendered HTML) and the PDF reader (rows rebuilt
// from the page layout).
import { clean } from "./text.js";

export var SECTIONS = [["method", /^method statement/i], ["training", /^training requirements/i], ["legislation", /^legislation/i], ["emergency", /^emergency procedures/i], ["ppe", /^ppe requirements/i], ["matrix", /risk matrix/i], ["risks", /^risk assessment$/i], ["harm", /^potential harm/i], ["monitoring", /^monitoring procedures/i], ["environment", /^environmental impact/i], ["signoff", /^assessor sign off/i], ["declaration", /^employee declaration/i]];
export function readStructure(rows) {
  let n = {
      task: "",
      code: "",
      sections: {},
      positions: {},
      risks: []
    },
    i = rows,
    l = d => d.cells,
    g = null;
  for (let d of i) {
    let C = l(d).filter(Boolean);
    if (!C.length) continue;
    let b = C[0];
    /^task carried out/i.test(b) && C[1] && (n.task = C[1]), /^risk assessment code/i.test(b) && C[1] && (n.code = C[1]), /^assessed by/i.test(b) && C[1] && (n.assessor = C[1]), /^start date/i.test(b) && (n.dates = C.slice(1).join(" "));
    let B = C.length <= 2 && SECTIONS.find(([, k]) => k.test(b));
    if (B) {
      g = B[0], n.positions[g] = d.top, n.sections[g] = n.sections[g] || [];
      continue;
    }
    if (g) {
      if (g === "risks") {
        let k = l(d);
        if (k[0] && k[0].length > 15 && /\d/.test(k.slice(1).join(" "))) {
          let I = k.find((Q, M) => M > 0 && Q.length > 20) || "",
            x = k.slice(1).filter(Q => /^\d{1,2}$/.test(Q)).map(Number);
          n.risks.push({
            hazard: k[0],
            top: d.top,
            nums: x,
            controls: I.split(/\n+/).map(Q => clean(Q.replace(/^[-•·]\s*/, ""))).filter(Boolean)
          });
        }
        continue;
      }
      for (let k of C) for (let I of k.split(/\n+/)) {
        let x = clean(I.replace(/^[-•·]\s*/, ""));
        x && n.sections[g].push(x);
      }
    }
  }
  return n;
}
