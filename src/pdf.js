// Turns a PDF risk assessment into the same slides and structure as a Word
// one. pdf.js reads each page; pdflayout.js rebuilds its table rows; the pages
// are drawn, trimmed to their content, and cut into 4:3 slides at table rules
// (or, failing that, between lines), so text is never cut through.
//
// pdf.js is large, so main.js loads this module only when a PDF is added.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import PdfWorker from "virtual:pdf-worker";
import { readPage } from "./pdfread.js";
import { pageRows, dropRunningLines, joinPages, cutPoints } from "./pdflayout.js";
import { SECTIONS, readStructure } from "./structure.js";
import { SLIDE_W, SLIDE_H, MARGIN } from "./slides.js";
import { clean } from "./text.js";

let port = null;
function worker() {
  if (!port) {
    port = new PdfWorker();
    pdfjs.GlobalWorkerOptions.workerPort = port;
  }
}

const PAD = 8; // points of white kept round the content

export async function pdfToSlides(file, { stopAtDeclaration = true } = {}) {
  worker();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, verbosity: 0 });
  const pdf = await task.promise;
  try {
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      pages.push({ ...(await readPage(pdfjs, page)), page, index: i - 1 });
    }
    if (!pages.some((p) => p.items.length)) {
      throw new Error("this PDF has no text in it, only pictures (it may be a scan). Save the risk assessment from Word as a PDF, or upload the .docx.");
    }
    dropRunningLines(pages);

    // Trim every page to the same left and right edges, and each page to its
    // own top and bottom, so the slides show the content and not the margins.
    const xs = [], used = [];
    for (const p of pages) {
      const ys = [];
      for (const it of p.items) { xs.push(it.x0, it.x1); ys.push(it.y0, it.y1); }
      for (const r of p.rules.h) { if (r.x1 - r.x0 < p.width * 0.95) xs.push(r.x0, r.x1); ys.push(r.y); }
      for (const r of p.rules.v) { xs.push(r.x); if (r.y1 - r.y0 < p.height * 0.95) ys.push(r.y0, r.y1); }
      if (!p.items.length) continue;
      p.top = Math.max(0, Math.min(...ys) - PAD);
      p.bottom = Math.min(p.height, Math.max(...ys) + PAD);
      used.push(p);
    }
    const left = Math.max(0, Math.min(...xs) - PAD);
    const right = Math.min(Math.max(...pages.map((p) => p.width)), Math.max(...xs) + PAD);
    for (const p of used) { p.contentLeft = left; p.contentRight = right; }

    const rows = joinPages(used.map((p) => ({
      index: p.index,
      height: p.bottom - p.top,
      rows: pageRows(p).map((r) => ({ ...r, top: r.top - p.top, bottom: r.bottom - p.top })),
    })));
    const info = readStructure(rows);

    // Where the document ends: after the employee's "I confirm…" line.
    let end = used.reduce((n, p) => n + p.bottom - p.top, 0);
    if (stopAtDeclaration) {
      const k = rows.findIndex((r) => /^employee declaration/i.test(r.cells.find(Boolean) || ""));
      if (k >= 0) {
        const next = rows[k + 1];
        end = Math.min(end, Math.ceil((next && /confirm/i.test(next.cells.join(" ")) ? next : rows[k]).bottom + 2));
      }
    }

    const scale = (SLIDE_W - MARGIN * 2) / (right - left);
    const maxH = (SLIDE_H - MARGIN * 2) / scale;
    // Cut the pages, laid end to end, into slides. A table rule is the best
    // place to cut; a gap between lines will do if a rule would leave the
    // slide mostly empty; the join between two pages is a rule too.
    const ruleAt = [], gapAt = [];
    let off = 0;
    for (const p of used) {
      p.off = off;
      const { rules, gaps } = cutPoints(p);
      for (const y of rules) ruleAt.push(off + y - p.top);
      for (const y of gaps) gapAt.push(off + y - p.top);
      off += p.bottom - p.top;
      ruleAt.push(off);
    }
    ruleAt.sort((x, y) => x - y);
    gapAt.sort((x, y) => x - y);
    const slices = [];
    for (let y = 0; y < end - 6;) {
      let cut = end;
      if (end - y > maxH) {
        const fit = (list) => list.filter((c) => c > y + 60 && c <= y + maxH).pop();
        const r = fit(ruleAt), g = fit(gapAt);
        cut = r !== undefined && (r >= y + maxH * 0.6 || g === undefined || g < r + maxH * 0.15) ? r : g ?? y + maxH;
      }
      slices.push({ top: y, bottom: cut });
      y = cut;
    }

    const slides = [], thumbs = [];
    const slide = document.createElement("canvas");
    slide.width = SLIDE_W;
    slide.height = SLIDE_H;
    const sx = slide.getContext("2d");
    const thumb = document.createElement("canvas");
    thumb.width = 480;
    thumb.height = 360;
    const tx = thumb.getContext("2d");
    tx.imageSmoothingQuality = "high";
    // Each trimmed page is drawn once; a slide takes its part of each page it
    // spans. Only the pages still needed are kept.
    const sheets = new Map();
    const sheetOf = async (p) => {
      if (sheets.has(p)) return sheets.get(p);
      const c = document.createElement("canvas");
      c.width = Math.ceil((right - left) * scale);
      c.height = Math.ceil((p.bottom - p.top) * scale);
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      const viewport = p.page.getViewport({ scale, offsetX: -left * scale, offsetY: -p.top * scale });
      await p.page.render({ canvasContext: g, canvas: c, viewport, background: "#ffffff" }).promise;
      sheets.set(p, c);
      return c;
    };
    for (const s of slices) {
      sx.fillStyle = "#fff";
      sx.fillRect(0, 0, SLIDE_W, SLIDE_H);
      for (const p of used) {
        const a = Math.max(s.top, p.off), b = Math.min(s.bottom, p.off + p.bottom - p.top);
        if (b - a < 0.5) {
          if (p.off + p.bottom - p.top <= s.top && sheets.has(p)) { const c = sheets.get(p); c.width = c.height = 0; sheets.delete(p); }
          continue;
        }
        const c = await sheetOf(p);
        const y0 = Math.round((a - p.off) * scale), hh = Math.max(1, Math.round((b - a) * scale));
        sx.drawImage(c, 0, y0, c.width, hh, MARGIN, MARGIN + Math.round((a - s.top) * scale), c.width, hh);
      }
      slides.push(await new Promise((ok) => slide.toBlob((b) => (b && b.type === "image/webp" ? ok(b) : slide.toBlob(ok, "image/png")), "image/webp", 1)));
      tx.drawImage(slide, 0, 0, 480, 360);
      thumbs.push(thumb.toDataURL("image/jpeg", 0.8));
    }
    for (const c of sheets.values()) c.width = c.height = 0;
    slide.width = slide.height = 0;
    if (!slides.length) throw new Error("no pages with text were found in this PDF.");

    const slideOf = (y) => Math.max(0, slices.findIndex((s) => y >= s.top - 2 && y < s.bottom));
    const onSlide = slices.map(() => []);
    for (const [k] of SECTIONS) if (k in info.positions) onSlide[slideOf(info.positions[k])].push(k);
    info.risks.forEach((r) => { r.slide = slideOf(r.top); });
    const rowText = (r) => r.cells.map((c) => c.replace(/\s*\n\s*/g, " ; ")).filter(Boolean).join(" ");
    const slideText = slices.map((s) => rows.filter((r) => r.top >= s.top - 2 && r.top < s.bottom).map(rowText).filter(Boolean).join("\n"));
    return {
      title: clean(file.name.replace(/(\.(docx?|pdf))+$/i, "")),
      slides,
      thumbs,
      info,
      onSlide,
      slideText,
      text: clean(rows.map(rowText).join("\n")),
      rows: rows.map((r) => ({ cells: r.cells, top: r.top, xs: r.xs })),
      slideTops: slices.map((s) => [s.top, s.bottom]),
    };
  } finally {
    pdf.destroy();
  }
}
