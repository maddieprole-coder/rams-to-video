// Turns a Word risk assessment (.docx) into landscape slide images.
//
// The document is rendered to HTML with docx-preview, painted once with
// html2canvas, and then cut into 4:3 slides at row and paragraph boundaries,
// so a table row is never split across two slides. Each slide is kept as a
// compressed image Blob (not a bitmap) so that a batch of many documents does
// not exhaust memory.
import JSZip from "jszip";
import { renderAsync } from "docx-preview";
import html2canvas from "html2canvas-pro";
import { clean } from "./text.js";

export const SLIDE_W = 1920,
  SLIDE_H = 1440,
  PAGE_W = 1040,
  MARGIN = 36,
  SCALE = (SLIDE_W - MARGIN * 2) / PAGE_W,
  MAX_SLICE = Math.floor((SLIDE_H - MARGIN * 2) / SCALE),
  HOST_CSS = `
.rams-host{position:absolute;left:-20000px;top:0;width:${PAGE_W}px;background:#fff;color:#000}
.rams-host section.docx{width:${PAGE_W}px!important;min-height:0!important;padding:0!important;margin:0!important;box-shadow:none!important;background:#fff}
.rams-host table{width:100%!important;max-width:100%!important}
.rams-host header,.rams-host footer{display:none!important}
`;
function injectHostStyle() {
  if (document.getElementById("rams-style")) return;
  let e = document.createElement("style");
  e.id = "rams-style", e.textContent = HOST_CSS, document.head.appendChild(e);
}
function fillBlankDates(e, r) {
  if (!r) return;
  let n = r + 1,
    i = document.createTreeWalker(e, NodeFilter.SHOW_ELEMENT),
    l = [];
  for (; i.nextNode();) i.currentNode.tagName === "P" && l.push(i.currentNode);
  let g = 0;
  for (let d of l) {
    let C = clean(d.textContent),
      b = B => {
        let k = textNodes(d);
        if (!k.length) {
          d.textContent = B;
          return;
        }
        k[0].nodeValue = B, k.slice(1).forEach(I => {
          I.nodeValue = "";
        });
      };
    if (/^Start:\s*Review:?$/i.test(C)) b(`Start: 01/01/${r}\u2003\u2003Review: 01/01/${n}`);else if (C === "January") b(`January ${g++ === 0 ? r : n}`);else if (/\(January\s*\)/.test(C)) {
      for (let B of textNodes(d)) /\(January\s*$/.test(B.nodeValue) ? B.nodeValue = B.nodeValue.replace(/\(January\s*$/, `(January ${n}`) : /^\s+$/.test(B.nodeValue) && B.nodeValue.length > 3 && (B.nodeValue = "");
      /\(January\s*\)/.test(clean(d.textContent)) && (d.innerHTML = d.innerHTML.replace(/\(January[\s ]*/, `(January ${n}`));
    }
  }
}
function fixDarkCells(e) {
  let r = n => {
    let i = n.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    if (!i || i[4] !== void 0 && +i[4] == 0) return null;
    let l = g => (g /= 255, g <= .03928 ? g / 12.92 : Math.pow((g + .055) / 1.055, 2.4));
    return .2126 * l(+i[1]) + .7152 * l(+i[2]) + .0722 * l(+i[3]);
  };
  for (let n of e.querySelectorAll("td, th")) {
    let i = r(getComputedStyle(n).backgroundColor);
    if (!(i === null || i >= .25)) for (let l of [n, ...n.querySelectorAll("*")]) {
      let g = getComputedStyle(l).color;
      /^rgb\(0, 0, 0\)$/.test(g) && (l.style.color = "#fff");
    }
  }
}
async function placeFloatingImages(e, r) {
  try {
    let l = [...(await (await JSZip.loadAsync(r)).file("word/document.xml").async("string")).matchAll(/<wp:(anchor|inline)\b[\s\S]*?<\/wp:\1>/g)].map(d => {
      if (d[1] === "inline") return null;
      let C = d[0].match(/<wp:positionH[^>]*>[\s\S]*?<wp:align>(\w+)<\/wp:align>/);
      return C ? C[1] : "none";
    });
    [...e.querySelectorAll("img")].forEach((d, C) => {
      let b = l[C];
      if (!b || b === "none") return;
      let B = d.parentElement,
        k = B.closest("p") || B.parentElement;
      k.style.position = "relative", B.style.position = "absolute", B.style.width = "auto", B.style.height = "auto", B.style.left = b === "left" ? "0" : b === "center" ? "50%" : "auto", b === "right" && (B.style.right = "0"), b === "center" && (B.style.transform = "translateX(-50%)");
    });
  } catch (n) {
    console.warn("Could not place floating images", n);
  }
}
function textNodes(e) {
  let r = [],
    n = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (; n.nextNode();) r.push(n.currentNode);
  return r;
}
var SECTIONS = [["method", /^method statement/i], ["training", /^training requirements/i], ["legislation", /^legislation/i], ["emergency", /^emergency procedures/i], ["ppe", /^ppe requirements/i], ["matrix", /risk matrix/i], ["risks", /^risk assessment$/i], ["harm", /^potential harm/i], ["monitoring", /^monitoring procedures/i], ["environment", /^environmental impact/i], ["signoff", /^assessor sign off/i], ["declaration", /^employee declaration/i]];
function readStructure(e, r) {
  let n = {
      task: "",
      code: "",
      sections: {},
      positions: {},
      risks: []
    },
    i = [...e.querySelectorAll("tr")],
    l = d => [...d.children].map(C => clean(C.innerText)),
    g = null;
  for (let d of i) {
    let C = l(d).filter(Boolean);
    if (!C.length) continue;
    let b = C[0];
    /^task carried out/i.test(b) && C[1] && (n.task = C[1]), /^risk assessment code/i.test(b) && C[1] && (n.code = C[1]), /^assessed by/i.test(b) && C[1] && (n.assessor = C[1]), /^start date/i.test(b) && (n.dates = C.slice(1).join(" "));
    let B = C.length <= 2 && SECTIONS.find(([, k]) => k.test(b));
    if (B) {
      g = B[0], n.positions[g] = d.getBoundingClientRect().top - r, n.sections[g] = n.sections[g] || [];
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
            top: d.getBoundingClientRect().top - r,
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
export async function docxToSlides(e, {
  year: r,
  stopAtDeclaration: n = !0
} = {}) {
  injectHostStyle();
  let i = document.createElement("div");
  i.className = "rams-host", document.body.appendChild(i);
  try {
    let l = await e.arrayBuffer();
    await renderAsync(l, i, null, {
      inWrapper: !1,
      ignoreWidth: !0,
      ignoreHeight: !0,
      breakPages: !1,
      ignoreLastRenderedPageBreak: !0,
      renderHeaders: !1,
      renderFooters: !1,
      experimental: !0,
      useBase64URL: !0
    }), fillBlankDates(i, r), fixDarkCells(i), await placeFloatingImages(i, l), await Promise.all([...i.querySelectorAll("img")].map(f => f.complete ? 0 : new Promise(G => {
      f.onload = f.onerror = G;
    }))), await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    let g = i.getBoundingClientRect().top,
      d = readStructure(i, g),
      C = i.scrollHeight;
    if (n) {
      let f = [...i.querySelectorAll("tr")].find(G => /^employee declaration/i.test(clean(G.innerText)));
      if (f) {
        let G = f,
          Z = f.getBoundingClientRect().bottom,
          D = f.nextElementSibling;
        if (D && /confirm/i.test(D.innerText)) Z = D.getBoundingClientRect().bottom;else {
          let P = f.closest("table"),
            R = P && P.nextElementSibling;
          R && /confirm/i.test(R.innerText || "") && (Z = R.getBoundingClientRect().bottom);
        }
        C = Math.min(C, Math.ceil(Z - g + 2));
      }
    }
    let b = new Set([0, C]),
      B = f => f.tagName === "TR" && SECTIONS.some(([, G]) => G.test(clean(f.innerText)));
    for (let f of i.querySelectorAll("tr, section > p, section > div > p, section > table")) {
      if (B(f)) continue;
      let G = Math.round(f.getBoundingClientRect().bottom - g);
      G > 0 && G < C && b.add(G + 1);
    }
    let k = [...b].sort((f, G) => f - G),
      I = [],
      x = 0;
    for (; x < C - 20;) {
      let f = k.filter(G => G > x + 80 && G <= x + MAX_SLICE).pop();
      f || (f = Math.min(x + MAX_SLICE, C)), I.push([x, f]), x = f;
    }
    let Q = await html2canvas(i, {
        scale: SCALE,
        backgroundColor: "#ffffff",
        width: PAGE_W,
        height: C,
        windowWidth: PAGE_W + 40,
        useCORS: !0,
        logging: !1
      }),
      M = [],
      T = [],
      H = document.createElement("canvas");
    H.width = SLIDE_W, H.height = SLIDE_H;
    let S = H.getContext("2d"),
      U = document.createElement("canvas");
    U.width = 480, U.height = 360, U.getContext("2d").imageSmoothingQuality = "high";
    for (let [f, G] of I) {
      S.fillStyle = "#fff", S.fillRect(0, 0, SLIDE_W, SLIDE_H);
      let Z = Math.round(f * SCALE),
        D = Math.round((G - f) * SCALE);
      S.drawImage(Q, 0, Z, Q.width, D, MARGIN, MARGIN, Q.width, D), M.push(await new Promise(P => H.toBlob(R => R && R.type === "image/webp" ? P(R) : H.toBlob(P, "image/png"), "image/webp", 1))), U.getContext("2d").drawImage(H, 0, 0, 480, 360), T.push(U.toDataURL("image/jpeg", .8));
    }
    Q.width = Q.height = 0, H.width = H.height = 0;
    let L = f => Math.max(0, I.findIndex(([G, Z]) => f >= G - 2 && f < Z)),
      p = I.map(() => []);
    for (let [f] of SECTIONS) f in d.positions && p[L(d.positions[f])].push(f);
    d.risks.forEach(f => {
      f.slide = L(f.top);
    });
    let y = clean(e.name.replace(/\.docx$/i, "")),
      A = I.map(([f, G]) => [...i.querySelectorAll("tr, section > p")].filter(Z => {
        let D = Z.getBoundingClientRect().top - g;
        return D >= f - 2 && D < G;
      }).map(Z => clean(Z.innerText).replace(/\s*\n\s*/g, " ; ")).filter(Boolean).join(`
`));
    return {
      title: y,
      slides: M,
      thumbs: T,
      info: d,
      onSlide: p,
      slideText: A,
      text: clean(i.innerText)
    };
  } finally {
    i.remove();
  }
}
