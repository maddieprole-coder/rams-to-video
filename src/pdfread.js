// Reads one PDF page with pdf.js: its text items and the bounds of the lines
// and boxes it draws, all in points from the top left of the page. pdf.js is
// passed in, so the same code runs in the browser and in the Node tests.
import { rulesFrom } from "./pdflayout.js";

const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

export async function readPage(pdfjs, page) {
  const vp = page.getViewport({ scale: 1 });
  const pt = (x, y) => vp.convertToViewportPoint(x, y);
  const box = (corners) => {
    const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  };

  const items = [];
  const tc = await page.getTextContent();
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue;
    const [a, b, c, d, e, f] = it.transform;
    const sx = Math.hypot(a, b) || 1, sy = Math.hypot(c, d) || 1;
    const ux = a / sx, uy = b / sx, vx = c / sy, vy = d / sy;
    const w = it.width || it.str.length * sy * 0.5;
    const up = sy * 0.8, down = sy * 0.22;
    const bb = box([
      pt(e - vx * down, f - vy * down), pt(e + ux * w - vx * down, f + uy * w - vy * down),
      pt(e + vx * up, f + vy * up), pt(e + ux * w + vx * up, f + uy * w + vy * up),
    ]);
    items.push({ str: it.str, ...bb, size: sy, base: pt(e, f)[1] });
  }

  // Lines and boxes: follow the drawing transform so form XObjects and
  // scaled content land in the right place.
  const boxes = [];
  const ops = await page.getOperatorList();
  const O = pdfjs.OPS;
  const paint = new Set([O.stroke, O.closeStroke, O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke]);
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack = [];
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i], args = ops.argsArray[i];
    if (fn === O.save) stack.push(ctm);
    else if (fn === O.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === O.transform) ctm = mul(ctm, args);
    else if (fn === O.paintFormXObjectBegin) {
      stack.push(ctm);
      if (Array.isArray(args?.[0]) || ArrayBuffer.isView(args?.[0])) ctm = mul(ctm, [...args[0]]);
    } else if (fn === O.paintFormXObjectEnd) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === O.constructPath && paint.has(args?.[0]) && args[2] && args[2].length !== 0) {
      const m = args[2];
      const [x0, y0, x1, y1] = [m[0], m[1], m[2], m[3]];
      if (![x0, y0, x1, y1].every(Number.isFinite)) continue;
      const at = (x, y) => pt(ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]);
      boxes.push(box([at(x0, y0), at(x1, y0), at(x0, y1), at(x1, y1)]));
    }
  }
  return { width: vp.width, height: vp.height, items, rules: rulesFrom(boxes, vp.width, vp.height), boxes };
}
