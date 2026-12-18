// Works out what kind of document was added, and reads the kinds that are not
// risk assessments into one plain shape (a "brief") the briefing writer uses:
//
//   ra    a risk assessment (RAMS): read by structure.js, voiced by story.js
//   coshh a COSHH assessment form for one product
//   sds   a supplier's safety data sheet (the standard 16 sections)
//   talk  a toolbox talk, or any other document of headings, lists and text
//
// Every reader works from the document's rows: each table row's cells, and
// each loose paragraph as a row of one cell, in reading order. Pure functions.
import { clean } from "./text.js";

const TICK = /[☒✓✔]/;
const rowText = (r) => r.cells.filter(Boolean).join(" ").trim();
const sentences = (s) =>
  clean(s.replace(/\s*\n\s*/g, " ")).split(/(?<=[.!?])\s+(?=[A-Z("‘'])/).map((x) => x.trim()).filter((x) => x.length > 2);
const lines = (s) => s.split(/\n+/).map((x) => clean(x.replace(/^[-•·▪●]\s*/, ""))).filter(Boolean);

/** "ra", "coshh", "sds" or "talk". */
export function detectKind(doc) {
  const rows = doc.rows || [];
  const head = rows.slice(0, 25).map(rowText).join("\n");
  const all = rows.map(rowText).join("\n");
  if (doc.info?.risks?.length) return "ra";
  if (/\bCOSHH\b/i.test(head) && /product name/i.test(all)) return "coshh";
  if (/safety data sheet/i.test(head) && /SECTION\s*2\s*:?\s*Hazards? identification/i.test(all)) return "sds";
  if (/\b(toolbox talks?|description of talks?)\b/i.test(head)) return "talk";
  if (Object.keys(doc.info?.sections || {}).filter((k) => doc.info.sections[k].length).length >= 3) return "ra";
  return "talk";
}

// The cell after the one whose text matches `label`, on any row.
function after(rows, label) {
  return afterRow(rows, label).text;
}
function afterRow(rows, label) {
  for (const r of rows) {
    const i = r.cells.findIndex((c) => label.test(clean(c)));
    if (i >= 0 && clean(r.cells[i + 1] || "")) return { text: clean(r.cells[i + 1]), top: r.top };
  }
  return { text: "", top: undefined };
}

const PPE_NAMES = [
  [/goggle|eye protection|safety glasses|face shield|face sheild/i, (s) => (/goggle/i.test(s) ? "safety goggles" : /shield|sheild/i.test(s) ? "a face shield" : "safety glasses")],
  [/glove/i, () => "gloves"],
  [/breathing mask|respirat|\brpe\b/i, () => "a breathing mask"],
  [/face mask/i, () => "a face mask"],
  [/clothing|apron|overall/i, () => "protective clothing"],
  [/footwear|boots?/i, () => "safety footwear"],
];
const ppeName = (s) => {
  const hit = PPE_NAMES.find(([re]) => re.test(s));
  return hit ? hit[1](s) : clean(s).toLowerCase();
};

const ROUTES = [
  ["skin", /^skin/i],
  ["eyes", /^eyes?/i],
  ["inhalation", /^inhal/i],
  ["ingestion", /^inges|^swallow/i],
  ["cuts", /^cuts?/i],
];

// ---------- COSHH assessment form ----------

function readCoshh(doc) {
  const rows = doc.rows;
  const b = { kind: "coshh", label: "COSHH assessment", at: {}, ppe: [], routes: [], props: [], hazards: [], controls: [], handling: [], storage: [], spill: [], disposal: [], firstAid: {}, emergency: "" };
  b.code = after(rows, /COSHH ASSESSMENT CODE/i);
  b.product = after(rows, /^product( name)?$/i) || clean(doc.title.replace(/^[A-Z]{1,4}[-\s]?\d+[_\s]*/, "").replace(/_/g, " "));
  b.use = after(rows, /^task\s*\/\s*activity$/i) || after(rows, /what is (the )?substance used for/i);
  b.at.product = afterRow(rows, /^product( name)?$/i).top;
  b.at.hazards = afterRow(rows, /risk\s*\/\s*safety phrases|hazard statements?/i).top;
  b.at.controls = afterRow(rows, /control(led)? measures (are )?used/i).top;
  b.at.emergency = afterRow(rows, /^emergency (no|number|tel)/i).top;
  b.hazards = after(rows, /risk\s*\/\s*safety phrases|hazard statements?/i)
    .split(/\n+|(?=\b(?:EU)?H\d{3}\b)/)
    .map((h) => clean(h.replace(/^(?:EU)?H\d{3}[A-Za-z]*\s*[-–:]?\s*/, "")))
    .filter((h) => h.length > 3);
  b.emergency = after(rows, /^emergency (no|number|tel)/i).replace(/^(T|Tel)[:.]?\s*/i, "");
  const controls = after(rows, /control(led)? measures (are )?used/i);
  b.controls = sentences(controls);

  // Tick boxes and the lists under section 10, by the section they sit in.
  let sec = "", sub = "";
  for (const r of rows) {
    const t = rowText(r);
    const head = r.cells.filter(Boolean).length === 1 && /^\d{1,2}\s+[A-Za-z]/.test(t) && t.length < 90;
    if (head) {
      const was = sec;
      sec = /exposure/i.test(t) ? "routes" : /ppe|rpe/i.test(t) ? "ppe" : /substance properties/i.test(t) ? "props" : /additional control/i.test(t) ? "more" : /first aid/i.test(t) ? "aid" : "";
      sub = "";
      if (sec && sec !== was && b.at[sec] === undefined) b.at[sec] = r.top;
      continue;
    }
    if (sec === "routes" || sec === "ppe" || sec === "props") {
      for (const c of r.cells) {
        if (!TICK.test(c)) continue;
        const name = clean(c.replace(/[☒☐✓✔]/g, ""));
        if (sec === "routes") { const k = ROUTES.find(([, re]) => re.test(name)); if (k) b.routes.push(k[0]); }
        else if (sec === "ppe") b.ppe.push(ppeName(name));
        else b.props.push(name.toLowerCase());
      }
    } else if (sec === "more") {
      if (r.cells.filter(Boolean).length === 1 && t.length < 70 && /instruction|information|procedure/i.test(t)) {
        // The form's second "Storage Information" heading is really handling.
        sub = /spill/i.test(t) ? "spill" : /dispos/i.test(t) ? "disposal" : /handling/i.test(t) || (/storage/i.test(t) && b.storage.length) ? "handling" : "storage";
        if (b.at[sub] === undefined) b.at[sub] = r.top;
        continue;
      }
      if (sub) b[sub].push(...r.cells.flatMap(lines).flatMap(sentences));
    } else if (sec === "aid" && r.cells.length >= 2) {
      const k = ROUTES.find(([, re]) => re.test(clean(r.cells[0]).replace(/^contact with\s+/i, "")));
      if (k) {
        b.firstAid[k[0]] = sentences(r.cells.slice(1).join(" "));
        b.at["aid-" + k[0]] = r.top;
      }
    }
  }
  b.topic = b.product;
  return b;
}

// ---------- safety data sheet ----------

// Rows that sit side by side ("Eye contact:" and its advice) become one line.
function sideBySide(rows) {
  const out = [];
  for (const r of rows) {
    const prev = out.at(-1);
    if (prev && Math.abs(prev.top - r.top) < 3 && r.cells.length === 1 && prev.cells.length === 1) {
      const pair = [prev, r].sort((a, b) => (a.xs?.[0] ?? 0) - (b.xs?.[0] ?? 0));
      prev.cells = [pair.map((x) => x.cells[0]).join(" ")];
      continue;
    }
    out.push({ ...r, cells: [...r.cells] });
  }
  return out.map((r) => ({ text: rowText(r), top: r.top })).filter((r) => r.text);
}

function readSds(doc) {
  const text = sideBySide(doc.rows);
  const b = { kind: "sds", label: "safety data sheet", at: {}, ppe: [], ppeWhen: [], routes: [], props: [], hazards: [], controls: [], handling: [], storage: [], spill: [], disposal: [], firstAid: {}, symptoms: {}, emergency: "" };
  let sec = 0, sub = "";
  const lead = (s, re) => clean(s.replace(re, ""));
  const mark = (k, top) => { if (b.at[k] === undefined) b.at[k] = top; };
  for (const { text: t, top } of text) {
    const s = /^SECTION\s*(\d+)/i.exec(t);
    if (s) { sec = +s[1]; sub = ""; continue; }
    const ss = /^(\d{1,2}\.\d)\s+/.exec(t);
    if (ss) {
      sub = ss[1];
      const key = { "1.1": "product", "1.4": "emergency", "2.1": "hazards", "4.1": "aid", "4.2": "routes", "6.1": "spill", "7.1": "handling", "7.2": "storage", "8.2": "ppe" }[sub];
      if (key) mark(key, top);
      if (t.length < 90) continue;
    }
    if (sec === 13) mark("disposal", top);
    if (/trade name:/i.test(t) && !b.product) b.product = lead(t.split(/trade name:/i)[1].split(/\b(?:Cif|UFI)\b.*registered|UFI:/)[0], /\.$/);
    else if (/^product use:/i.test(t) && !b.use) b.use = lead(t, /^product use:\s*/i).replace(/\.$/, "");
    else if (/call\s+[\d ]{8,}/i.test(t) && sub === "1.4") b.emergency = /call\s+([\d ]{8,}\d)/i.exec(t)[1];
    else if (sec === 2 && /^(?:EU)?H\d{3}/.test(t)) b.hazards.push(...t.split(/(?=\b(?:EU)?H\d{3}\b)/).map((h) => clean(h.replace(/^(?:EU)?H\d{3}[A-Za-z]*\s*[-–:]?\s*/, ""))).filter(Boolean));
    else if (sec === 2 && /^P\d{3}/.test(t)) b.controls.push(...t.split(/(?=\bP\d{3}\b)/).map((h) => clean(h.replace(/^P\d{3}(?:\s*\+\s*P\d{3})*\s*[-–:]?\s*/, ""))).filter((h) => h && !/^if medical advice|label at hand/i.test(h)));
    else if (sub === "4.1") {
      const k = /^(inhalation|skin contact|eye contact|ingestion):\s*(.+)$/i.exec(t);
      if (k) b.firstAid[ROUTES.find(([, re]) => re.test(k[1].replace(/ contact$/i, "")))[0]] = sentences(k[2]);
    } else if (sub === "4.2") {
      const k = /^(inhalation|skin contact|eye contact|ingestion):\s*(.+)$/i.exec(t);
      if (k && !/no known/i.test(k[2])) {
        const route = ROUTES.find(([, re]) => re.test(k[1].replace(/ contact$/i, "")))[0];
        b.routes.push(route);
        b.symptoms[route] = k[2].replace(/\.$/, "");
      }
    } else if ((sub === "6.1" || sub === "6.2" || sub === "6.3") && !/no special|see (sub)?section/i.test(t)) b.spill.push(...sentences(t));
    else if (sub === "7.1" && !/:$/.test(t) && !/no special|see (sub)?section/i.test(t)) b.handling.push(...sentences(t));
    else if (sub === "7.2" && !/see (sub)?section/i.test(t)) b.storage.push(...sentences(t));
    else if (sub === "8.2") {
      const k = /^(eye\s*\/\s*face|hand|body|respiratory) protection:\s*(.+)$/i.exec(t);
      if (k && !/no special requirements/i.test(k[2])) {
        const part = k[1].toLowerCase();
        const name = ppeName(part === "hand" ? "gloves" : part.startsWith("eye") ? "safety glasses" : part === "body" ? "clothing" : "breathing mask");
        const when = /recommended (?:in those cases )?where (.+?)(?: may| might| can)? occur/i.exec(k[2]);
        if (when) b.ppeWhen.push([name, when[1]]);
        else b.ppe.push(name);
      }
      const o = /organisational controls:\s*(.+)$/i.exec(t);
      if (o) { b.controls.push(...sentences(o[1]).filter((x) => !/^train personnel/i.test(x))); mark("controls", top); }
    } else if (sec === 13 && /^13\.1|dispos/i.test(t) && !/^SECTION/i.test(t) && t.length > 30) b.disposal.push(...sentences(t).filter((x) => !/^13\.1/.test(x)));
  }
  b.product = b.product || clean(doc.title.replace(/_/g, " "));
  b.topic = b.product;
  return b;
}

// ---------- toolbox talk, or any other document ----------

const ADMIN = /^(yes|no|fig\.?\s*\d+.*|page \d+.*|docusign envelope.*|code:?|description of talks?:?|signed?|date|name|signature.*)$/i;

function isHeading(r, next) {
  if (r.cells.filter(Boolean).length !== 1) return false;
  const t = clean(r.cells.find(Boolean));
  if (/^[-•]|^\d+[.)]\s/.test(t) || t.length > 60 || /[,;:]$/.test(t)) return false;
  const w = t.split(/\s+/).length;
  if (w > 8 || /[.!?]$/.test(t.replace(/\.$/, "")) ) return false;
  // a short line followed by text, starting with a capital and not ending a sentence mid-way
  return /^[A-Z‘'"]/.test(t) && (!/\.$/.test(t) || w <= 4) && !!next;
}

function readTalk(doc) {
  const rows = (doc.rows || []).filter((r) => r.cells.some((c) => clean(c)));
  const b = { kind: "talk", label: "toolbox talk", at: {}, intro: [], sections: [] };
  b.code = after(rows, /^code:?$/i);
  b.topic = after(rows, /^description of talks?:?$/i) || after(rows, /^(subject|topic|title):?$/i) ||
    clean(doc.title.replace(/_/g, " ").replace(/^(toolbox talks?|tbt)\s*\d*\s*/i, "").replace(/\.(docx|pdf)$/i, ""));
  const start = Math.max(0, rows.findIndex((r) => /description of talks?/i.test(rowText(r))) + 1);
  const seen = new Set();
  let cur = null;
  for (let i = start; i < rows.length; i++) {
    const r = rows[i], t = rowText(r);
    if (ADMIN.test(t) || /^\d+$/.test(t)) continue;
    if (isHeading(r, rows[i + 1])) {
      cur = { title: clean(t.replace(/\.$/, "")), items: [], top: r.top };
      b.sections.push(cur);
      continue;
    }
    if (!cur) { cur = { title: "", items: [], top: r.top }; b.sections.push(cur); }
    // A row of side-by-side list items ("1. Floor Material || 2. Wear") is one list.
    const parts = r.cells.length > 1 && r.cells.every((c) => /^\d+[.)]\s/.test(clean(c)) || !clean(c)) ? r.cells.filter(Boolean) : [r.cells.filter(Boolean).join(" ")];
    for (const p of parts) {
      const list = /^([-•]|\d{1,2}[.)])\s/.test(clean(p));
      const its = list ? [clean(p).replace(/^([-•]|\d{1,2}[.)])\s+/, "")] : sentences(p);
      for (const it of its) {
        const k = it.toLowerCase().replace(/[^a-z]/g, "").slice(0, 60);
        if (k.length < (list ? 3 : 8) || seen.has(k)) continue;
        seen.add(k);
        cur.items.push({ text: it, list, top: r.top });
      }
    }
  }
  b.sections = b.sections.filter((s) => s.items.length || s.title);
  const intro = b.sections.find((s) => /^(introduction|overview|background|why)/i.test(s.title)) || b.sections.find((s) => s.items.length);
  if (intro) {
    b.intro = intro.items.map((x) => x.text);
    b.at.intro = intro.top;
  }
  b.sections = b.sections.filter((s) => s !== intro);
  return b;
}

/**
 * Sets doc.kind, and for documents that are not risk assessments, doc.brief
 * and a title for the video.
 */
export function classify(doc) {
  doc.kind = detectKind(doc);
  if (doc.kind === "ra") return doc;
  doc.brief = doc.kind === "coshh" ? readCoshh(doc) : doc.kind === "sds" ? readSds(doc) : readTalk(doc);
  doc.info = doc.info || { sections: {}, risks: [] };
  doc.info.task = doc.kind === "talk" ? doc.brief.topic : `Using ${doc.brief.product}`;
  return doc;
}
