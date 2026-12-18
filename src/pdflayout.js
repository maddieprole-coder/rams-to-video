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
      if (edge && key(it)) mine.add(key(it) + "@" + Math.round(it.y0 / 12));
    }
    for (const k of mine) seen.set(k, (seen.get(k) || 0) + 1);
  }
  const need = Math.max(2, Math.ceil(pages.length / 2));
  for (const p of pages) {
    p.items = p.items.filter((it) => (seen.get(key(it) + "@" + Math.round(it.y0 / 12)) || 0) < need);
  }
}

// Groups text items into lines by their baseline. A bullet drawn in a symbol
// font often sits a little off the line, so it joins by its middle instead.
function toLines(items) {
  const its = [...items].filter((it) => it.str.trim()).sort((a, b) => a.base - b.base || a.x0 - b.x0);
  const lines = [];
  for (const it of its.filter((i) => !BULLET.test(i.str.trim()))) {
    const l = lines.find((L) => Math.abs(L.base - it.base) < Math.max(2, it.size * 0.35));
    if (l) l.items.push(it);
    else lines.push({ base: it.base, size: it.size, items: [it] });
  }
  for (const it of its.filter((i) => BULLET.test(i.str.trim()))) {
    const mid = (it.y0 + it.y1) / 2;
    const l = lines
      .filter((L) => L.items.some((x) => x.x0 > it.x0) && Math.abs((L.base - L.size * 0.3) - mid) < L.size * 0.8)
      .sort((x, y) => Math.abs(x.base - it.base) - Math.abs(y.base - it.base))[0];
    if (l) l.items.push(it);
    else lines.push({ base: it.base, size: it.size, items: [it] });
  }
  for (const l of lines) finishLine(l);
  return lines.sort((a, b) => a.base - b.base || a.x0 - b.x0);
}

function finishLine(l) {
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
  l.y0 = Math.min(...l.items.map((i) => i.y0));
  l.y1 = Math.max(...l.items.map((i) => i.y1));
  l.bullet = /^[-•]\s/.test(l.text) || /^\d{1,2}[.)]\s/.test(l.text);
  return l;
}

// Joins lines into paragraphs: a wrapped line carries on the one above; a
// bullet, a number, a gap or a short line above starts a new one.
function toParagraphs(lines, rightOf) {
  const paras = [];
  for (const l of lines) {
    const p = paras.filter((q) => {
      const last = q.lines.at(-1);
      return l.base > last.base && l.base - last.base <= Math.max(last.size, l.size) * 1.75 && Math.abs(l.x0 - q.x0) < Math.max(30, l.size * 3) && !q.closed;
    }).at(-1);
    const last = p && p.lines.at(-1);
    const brk = !p || l.bullet ||
      (last.x1 < rightOf(last) - Math.max(28, last.size * 4) && !/[,\-–]$/.test(last.text) && /^[A-Z0-9("']/.test(l.text));
    if (brk) {
      if (p) p.closed = true;
      paras.push({ lines: [l], x0: l.bullet ? l.items.find((i) => !BULLET.test(i.str.trim()) && !/^\d{1,2}[.)]$/.test(i.str.trim()))?.x0 ?? l.x0 : l.x0 });
    } else p.lines.push(l);
  }
  return paras.map((q) => ({
    text: q.lines.reduce((t, l) => (t ? t + (/-$/.test(t) && /^[a-z]/.test(l.text) ? "" : " ") + l.text : l.text), ""),
    top: Math.min(...q.lines.map((l) => l.y0)),
    bottom: Math.max(...q.lines.map((l) => l.y1)),
    x0: Math.min(...q.lines.map((l) => l.x0)),
  })).filter((q) => q.text);
}

// Puts a cell's text items into lines, and lines into paragraphs.
export function cellText(items, edge = Infinity) {
  const lines = toLines(items);
  if (!lines.length) return "";
  const right = Math.min(edge, Math.max(...lines.map((l) => l.x1), isFinite(edge) ? edge - 6 : 0));
  return toParagraphs(lines, () => right).map((p) => p.text).join("\n");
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

// Finds the tables: lines that meet each other, with at least one vertical
// and two horizontal ones. A lone line (an underlined heading, a rule under
// a title) is not a table.
export function findTables({ h, v }) {
  const all = [...h.map((r) => ({ h: r })), ...v.map((r) => ({ v: r }))];
  const parent = all.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const touch = (a, b) => {
    if (a.h && b.h) return Math.abs(a.h.y - b.h.y) < 1.5 && a.h.x0 <= b.h.x1 + 2 && b.h.x0 <= a.h.x1 + 2;
    if (a.v && b.v) return Math.abs(a.v.x - b.v.x) < 1.5 && a.v.y0 <= b.v.y1 + 2 && b.v.y0 <= a.v.y1 + 2;
    const H = a.h || b.h, V = a.v || b.v;
    return V.x >= H.x0 - 2 && V.x <= H.x1 + 2 && H.y >= V.y0 - 2 && H.y <= V.y1 + 2;
  };
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (touch(all[i], all[j])) parent[root(i)] = root(j);
  const groups = new Map();
  all.forEach((r, i) => {
    const k = root(i);
    if (!groups.has(k)) groups.set(k, { h: [], v: [] });
    r.h ? groups.get(k).h.push(r.h) : groups.get(k).v.push(r.v);
  });
  return [...groups.values()]
    .filter((g) => g.v.length >= 1 && g.h.length >= 2)
    .map((g) => ({
      ...g,
      x0: Math.min(...g.h.map((r) => r.x0), ...g.v.map((r) => r.x)),
      x1: Math.max(...g.h.map((r) => r.x1), ...g.v.map((r) => r.x)),
      y0: Math.min(...g.h.map((r) => r.y), ...g.v.map((r) => r.y0)),
      y1: Math.max(...g.h.map((r) => r.y), ...g.v.map((r) => r.y1)),
    }));
}

/**
 * Builds the rows of one page.
 * @param {{width:number,height:number,items:object[],rules:{h:object[],v:object[]}}} page
 * @returns {{cells:string[], top:number, bottom:number}[]}
 */
export function pageRows(page) {
  const tables = findTables(page.rules);
  const bands = new Map();
  const free = [];
  for (const it of page.items) {
    if (!it.str.trim()) continue;
    const cx = (it.x0 + it.x1) / 2, cy = (it.y0 + it.y1) / 2;
    const t = tables.findIndex((T) => cx >= T.x0 - 1 && cx <= T.x1 + 1 && cy >= T.y0 - 1 && cy <= T.y1 + 1);
    if (t < 0) { free.push(it); continue; }
    let top = -Infinity, bottom = Infinity;
    for (const r of tables[t].h) {
      if (cx < r.x0 - 1 || cx > r.x1 + 1) continue;
      if (r.y <= cy && r.y > top) top = r.y;
      if (r.y >= cy && r.y < bottom) bottom = r.y;
    }
    if (!isFinite(top) || !isFinite(bottom)) { free.push(it); continue; }
    const key = t + "|" + top + "|" + bottom;
    if (!bands.has(key)) bands.set(key, { t, top, bottom, items: [] });
    bands.get(key).items.push(it);
  }
  // A shaded cell draws its own box inside the row's rules: fold a band that
  // sits inside a taller one (and is at least half its height) into it.
  const merged = [];
  const sorted = [...bands.values()].sort((a, b) => (b.bottom - b.top) - (a.bottom - a.top));
  for (const b of sorted) {
    const into = merged.find((c) => c.t === b.t && c.top - 3 <= b.top && b.bottom <= c.bottom + 3 && b.bottom - b.top >= (c.bottom - c.top) * 0.5);
    if (into) into.items.push(...b.items);
    else merged.push(b);
  }
  const rows = [];
  for (const b of merged) {
    const bh = b.bottom - b.top;
    const walls = tables[b.t].v.filter((r) => r.y0 <= b.top + bh * 0.3 && r.y1 >= b.bottom - bh * 0.3).map((r) => r.x).sort((x, y) => x - y);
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
  // Free text: split each line at wide gaps (side-by-side columns, captions
  // beside a picture), then join the pieces into paragraphs.
  const pieces = [];
  for (const l of toLines(free)) {
    let cur = [];
    for (const it of l.items) {
      const prev = cur.at(-1);
      if (prev && it.x0 - prev.x1 > Math.max(l.size * 2.2, 18) && !BULLET.test(prev.str.trim())) {
        pieces.push(finishLine({ base: l.base, size: l.size, items: cur }));
        cur = [];
      }
      cur.push(it);
    }
    if (cur.length) pieces.push(finishLine({ base: l.base, size: l.size, items: cur }));
  }
  pieces.sort((a, b) => a.base - b.base || a.x0 - b.x0);
  // The right edge of a piece's column: the furthest any piece starting
  // near the same place reaches.
  const rightOf = (l) => Math.max(...pieces.filter((q) => Math.abs(q.x0 - l.x0) < 20 || (q.x0 <= l.x0 + 2 && q.x1 >= l.x0)).map((q) => q.x1));
  for (const p of toParagraphs(pieces, rightOf)) rows.push({ cells: [p.text], xs: [p.x0], top: p.top, bottom: p.bottom, free: true });
  rows.sort((a, b) => a.top - b.top || a.bottom - b.bottom || a.xs[0] - b.xs[0]);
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
