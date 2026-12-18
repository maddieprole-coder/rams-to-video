// Rebuilds the table rows of a PDF risk assessment from where its text sits
// and from the ruled lines and shaded boxes that draw its tables.
//
// A PDF has no tables, only text drawn at positions and lines and boxes drawn
// around it. A table row is the space between two horizontal rules; a cell is
// the space between two vertical rules in that row. Where a table has no drawn
// borders, cells are found from the gaps between columns of text. Text outside
// any table becomes one row per paragraph. Pure functions: no pdf.js, no DOM.
//
// All coordinates are PDF points with the origin at the top left of the page.
import { clean } from "./text.js";

const BULLET = /^[-–•·▪●◦■○\u2022\u25aa\uf0a7\uf0b7\uf076\uf0d8\uf0fc\uf02d]$/;
const COL_GAP = 9; // the narrowest gap between two text columns, in points

/**
 * Turns ruled boxes and lines into horizontal and vertical rules.
 * @param {{x0:number,y0:number,x1:number,y1:number}[]} boxes path bounds
 * @param {number} pw page width
 * @param {number} ph page height
 */
export function rulesFrom(boxes, pw, ph) {
  const h = [], v = [];
  for (const b of boxes) {
    const w = b.x1 - b.x0, hh = b.y1 - b.y0;
    if (w > pw * 0.9 && hh > ph * 0.9) continue; // the page background
    if (hh <= 2.5 && w > 6) h.push({ y: (b.y0 + b.y1) / 2, x0: b.x0, x1: b.x1 });
    else if (w <= 2.5 && hh > 6) v.push({ x: (b.x0 + b.x1) / 2, y0: b.y0, y1: b.y1 });
    else if (w > 12 && hh > 8) {
      h.push({ y: b.y0, x0: b.x0, x1: b.x1 }, { y: b.y1, x0: b.x0, x1: b.x1 });
      v.push({ x: b.x0, y0: b.y0, y1: b.y1 }, { x: b.x1, y0: b.y0, y1: b.y1 });
    }
  }
  return { h, v };
}

/** Removes page headers and footers: the same line near the top or bottom of most pages. */
export function dropRunningLines(pages) {
  if (pages.length < 2) return;
  const key = (it) => clean(it.str).replace(/\d+/g, "#").toLowerCase();
  const seen = new Map();
  for (const p of pages) {
    const mine = new Set();
    for (const it of p.items) {
      const edge = it.y1 < p.height * 0.1 || it.y0 > p.height * 0.9;
      if (edge && key(it)) mine.add(key(it) + "@" + Math.round(it.y0 / 4));
    }
    for (const k of mine) seen.set(k, (seen.get(k) || 0) + 1);
  }
  const need = Math.max(2, Math.ceil(pages.length / 2));
  for (const p of pages) {
    p.items = p.items.filter((it) => (seen.get(key(it) + "@" + Math.round(it.y0 / 4)) || 0) < need);
  }
}

// Puts a cell's text items into lines, and lines into paragraphs. Wrapped lines
// join into one paragraph; a bullet, a gap or a short line ends one.
export function cellText(items, edge = Infinity) {
  const its = [...items].sort((a, b) => a.base - b.base || a.x0 - b.x0);
  const lines = [];
  for (const it of its) {
    const l = lines.find((L) => Math.abs(L.base - it.base) < Math.max(2, it.size * 0.35));
    if (l) l.items.push(it);
    else lines.push({ base: it.base, size: it.size, items: [it] });
  }
  lines.sort((a, b) => a.base - b.base);
  for (const l of lines) {
    l.items.sort((a, b) => a.x0 - b.x0);
    let s = "", prev = null;
    for (const it of l.items) {
      let t = it.str;
      if (BULLET.test(t.trim()) && !prev) t = "-";
      if (prev && it.x0 - prev.x1 > it.size * 0.15 && !/\s$/.test(s) && !/^\s/.test(t)) s += " ";
      s += t;
      prev = it;
    }
    l.text = clean(s);
    l.x0 = l.items[0].x0;
    l.x1 = Math.max(...l.items.map((i) => i.x1));
    l.bullet = /^[-•]\s/.test(l.text) || /^\d{1,2}[.)]\s/.test(l.text);
  }
  const right = Math.min(edge, Math.max(...lines.map((l) => l.x1), isFinite(edge) ? edge - 6 : 0));
  const paras = [];
  lines.forEach((l, i) => {
    const p = lines[i - 1];
    const brk = !p || l.bullet || l.base - p.base > Math.max(p.size, l.size) * 1.75 ||
      (p.x1 < right - Math.max(28, p.size * 4) && !/[,\-–]$/.test(p.text) && /^[A-Z0-9("']/.test(l.text));
    if (brk) paras.push(l.text);
    else paras[paras.length - 1] += (/-$/.test(paras[paras.length - 1]) && /^[a-z]/.test(l.text) ? "" : " ") + l.text;
  });
  return paras.filter(Boolean).join("\n");
}

// Splits text items into columns at the vertical gaps no text crosses. A lone
// bullet joins the column to its right.
function splitColumns(items) {
  const solid = items.filter((it) => !BULLET.test(it.str.trim()));
  const spans = solid.map((it) => [it.x0, it.x1]).sort((a, b) => a[0] - b[0]);
  const cols = [];
  for (const [a, b] of spans) {
    const c = cols[cols.length - 1];
    if (c && a - c[1] < COL_GAP) c[1] = Math.max(c[1], b);
    else cols.push([a, b]);
  }
  if (cols.length < 2) return [items];
  const out = cols.map(() => []);
  for (const it of items) {
    const cx = (it.x0 + it.x1) / 2;
    let k = cols.findIndex((c) => cx <= c[1] + COL_GAP / 2);
    if (k < 0) k = cols.length - 1;
    out[k].push(it);
  }
  return out.filter((c) => c.length);
}

/**
 * Builds the rows of one page.
 * @param {{width:number,height:number,items:object[],rules:{h:object[],v:object[]}}} page
 * @returns {{cells:string[], top:number, bottom:number}[]}
 */
export function pageRows(page) {
  const { h, v } = page.rules;
  const bands = new Map();
  for (const it of page.items) {
    if (!it.str.trim()) continue;
    const cx = (it.x0 + it.x1) / 2, cy = (it.y0 + it.y1) / 2;
    let top = -Infinity, bottom = Infinity;
    for (const r of h) {
      if (cx < r.x0 - 1 || cx > r.x1 + 1) continue;
      if (r.y <= cy && r.y > top) top = r.y;
      if (r.y >= cy && r.y < bottom) bottom = r.y;
    }
    const key = top + "|" + bottom;
    if (!bands.has(key)) bands.set(key, { top, bottom, items: [] });
    bands.get(key).items.push(it);
  }
  // A shaded cell draws its own box inside the row's rules: fold a band that
  // sits inside a taller one (and is at least half its height) into it.
  const merged = [];
  const sorted = [...bands.values()].sort((a, b) => (b.bottom - b.top) - (a.bottom - a.top));
  for (const b of sorted) {
    const into = isFinite(b.top) && isFinite(b.bottom) && merged.find((c) => isFinite(c.top) && isFinite(c.bottom) &&
      c.top - 3 <= b.top && b.bottom <= c.bottom + 3 && b.bottom - b.top >= (c.bottom - c.top) * 0.5);
    if (into) into.items.push(...b.items);
    else merged.push(b);
  }
  const rows = [];
  for (const b of merged) {
    if (b.top === -Infinity || b.bottom === Infinity) {
      // Free text outside a table: one row per paragraph.
      const text = cellText(b.items).split("\n");
      const lines = [...b.items].sort((x, y) => x.y0 - y.y0);
      const t0 = lines[0].y0, t1 = Math.max(...lines.map((i) => i.y1));
      text.forEach((t, k) => rows.push({ cells: [t], top: t0 + ((t1 - t0) * k) / text.length, bottom: t0 + ((t1 - t0) * (k + 1)) / text.length }));
      continue;
    }
    const bh = b.bottom - b.top;
    const walls = v.filter((r) => r.y0 <= b.top + bh * 0.3 && r.y1 >= b.bottom - bh * 0.3).map((r) => r.x).sort((x, y) => x - y);
    const cells = new Map();
    for (const it of b.items) {
      const cx = (it.x0 + it.x1) / 2;
      let l = -Infinity, r = Infinity;
      for (const x of walls) {
        if (x <= cx && x > l) l = x;
        if (x >= cx && x < r) r = x;
      }
      const k = l + "|" + r;
      if (!cells.has(k)) cells.set(k, { l, r, items: [] });
      cells.get(k).items.push(it);
    }
    const parts = [];
    for (const c of cells.values()) {
      // With no wall on either side, find the columns from the text itself.
      const groups = c.l === -Infinity && c.r === Infinity ? splitColumns(c.items) : [c.items];
      for (const g of groups) parts.push({ x: Math.min(...g.map((i) => i.x0)), text: cellText(g, isFinite(c.r) && groups.length === 1 ? c.r - 4 : Infinity) });
    }
    parts.sort((x, y) => x.x - y.x);
    rows.push({ cells: parts.map((p) => p.text), xs: parts.map((p) => p.x), top: b.top, bottom: b.bottom });
  }
  rows.sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  return rows;
}

/**
 * The y positions where a page can be cut without cutting through text,
 * best first: table rules, then gaps between lines.
 */
export function cutPoints(page) {
  const spans = page.items.filter((i) => i.str.trim()).map((i) => [i.y0, i.y1]).sort((a, b) => a[0] - b[0]);
  const busy = [];
  for (const [a, b] of spans) {
    const c = busy[busy.length - 1];
    if (c && a <= c[1]) c[1] = Math.max(c[1], b);
    else busy.push([a, b]);
  }
  const free = (y) => !busy.some(([a, b]) => y > a - 0.5 && y < b + 0.5);
  const wide = (page.contentRight - page.contentLeft) * 0.3;
  const rules = [...new Set(page.rules.h.filter((r) => r.x1 - r.x0 > wide && free(r.y)).map((r) => Math.round(r.y * 2) / 2))];
  const gaps = busy.slice(1).map(([a], i) => (busy[i][1] + a) / 2);
  return { rules, gaps };
}

/**
 * Joins the pages' rows into one list, with tops counted down the whole
 * document. A table cell that runs on over a page break is joined back up.
 * @param {{rows:object[], height:number}[]} pages each with its rows and its cut height
 */
export function joinPages(pages) {
  const out = [];
  let off = 0;
  for (const p of pages) {
    p.rows.forEach((r, k) => {
      const prev = out[out.length - 1];
      // It carries on if it starts mid-sentence, or if its first column is
      // empty while the row above has text there.
      const on = k === 0 && prev && r.cells.length > 0 && (
        (r.cells.length === prev.cells.length && /^[a-z]/.test(r.cells.find(Boolean) || "")) ||
        (prev.xs && r.xs && r.cells.length < prev.cells.length && r.xs[0] > prev.xs[0] + 8 &&
          r.xs.every((x) => prev.xs.some((px) => Math.abs(px - x) < 14))));
      if (on) {
        const into = r.xs && prev.xs
          ? r.xs.map((x) => prev.xs.reduce((best, px, j) => (Math.abs(px - x) < Math.abs(prev.xs[best] - x) ? j : best), 0))
          : r.cells.map((_, i) => i);
        r.cells.forEach((text, i) => {
          const j = into[i], c = prev.cells[j] || "";
          const [first, ...rest] = text.split("\n");
          prev.cells[j] = [c && first && /^[a-z]/.test(first) ? c + " " + first : [c, first].filter(Boolean).join("\n"), ...rest].filter(Boolean).join("\n");
        });
        prev.bottom = r.bottom + off;
        prev.split = true;
        return;
      }
      out.push({ ...r, top: r.top + off, bottom: r.bottom + off, page: p.index });
    });
    off += p.height;
  }
  return out;
}
