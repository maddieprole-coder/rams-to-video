// Writes the voiceover for documents that are not risk assessments: a COSHH
// assessment, a safety data sheet, or a toolbox talk. Like story.js, it is a
// spoken briefing rather than a reading of the pages, and it is fitted to the
// word budget and shared out over the slides the same way.
//
//   chemical (COSHH / data sheet): what it is and what it can do to you, the
//     PPE, how to use and store it, what to do if it's spilt, first aid
//   toolbox talk: why it matters (from the introduction), then each part of
//     the talk in order, its lists said as things to do or to check
import { clean } from "./text.js";
import { plainEnglish, speakToYou, joinAnd, asSentence, lowerFirst, capitalise, midSentence } from "./script.js";
import { fitAndSpread, unbracket } from "./story.js";

const words = (s) => s.split(/\s+/).filter(Boolean).length;

// Capitals used for emphasis ("TOP and BOTTOM") read as words, not letters.
const KEEP_CAPS = /^(PPE|RPE|COSHH|RCD|MEWP|HAVS|RIDDOR|LOLER|PUWER|KES|UK|SDS|MSDS|WEL|UFI|CO2|HSE|PAT|ID|NHS)$/;
const unshout = (s) => s.replace(/\b[A-Z]{3,}\b/g, (w) => (KEEP_CAPS.test(w) ? w : w.toLowerCase()));

const SAY = [
  [/\band\s*\/\s*or\b/gi, "and"],
  [/^immediately\s+/i, ""],
  [/\bwhere possible\b/gi, "where you can"],
  [/\badviced\b/gi, "advised"],
  [/^ensure (?:that )?you (?:have )?/i, (m) => (/have $/i.test(m) ? "have " : "")],
  [/^make sure there is (?:enough|sufficient|adequate|good) ventilation(?: (?:of|in) the area)?$/i, "make sure the area is well ventilated"],
  [/^use only with adequate ventilation$/i, "only use it where there's good airflow"],
  [/^avoid the formation or spread of mist in the air$/i, "don't let it turn into a mist or spray"],
  [/^eyelids should be held away from the eyeball.*$/i, "hold the eyelids open so the water reaches the whole eye"],
  [/^move containers from (?:the )?spill area$/i, "move containers away from the spill"],
  [/^dyke to collect large liquid spills$/i, "contain any large spill"],
  [/^do not allow to enter (?:the )?drainage system.*$/i, "don't let it get into drains"],
  [/^do not get in eyes or on skin( or clothing)?$/i, "keep it out of your eyes and off your skin$1"],
  [/^do not (mix|reuse|store|swallow)\b(?! it)/i, (m, v) => `never ${v.toLowerCase()}${/^(mix|reuse|store)$/i.test(v) ? " it" : ""}`],
  [/^never reuse it container$/i, "never reuse the container"],
  [/^(store|keep)\s+(?!it\b|the\b|your\b|this\b|them\b|all\b|area|containers?\b)/i, (m, v) => `${v} it `],
  [/\b(keep|store|reseal|close) container\b/gi, "$1 the container"],
  [/^if (?:skin )?irritation occurs(?: and persists)?:?\s*get medical (?:advice or attention|attention|advice)$/i, "if irritation carries on, get medical advice"],
  [/^if irritation occurs and persists, get medical attention$/i, "if irritation carries on, get medical advice"],
  [/^get medical attention or advice if you feel unwell$/i, "get medical advice if they feel unwell"],
  [/^(?:comply with|follow) data sheets?$/i, "follow the safety data sheet"],
  [/^stop (?:the )?leak if (?:without risk|it's safe to)$/i, "stop the leak, if it's safe to do so"],
  [/\b(trained|training) in their use\b/gi, "$1 in using them"],
  [/^keep it only in (?:the )?original packaging$/i, "keep it in its original packaging"],
  [/^absorb with (?:an? )?(?:inert|liquid-binding|absorbent) material/i, "soak it up with absorbent material"],
  [/^do not place spilled materials? back into the original container$/i, "never put spilt product back in its container"],
  [/^ensure (?:that )?/i, "make sure "],
  [/\bensure (?:that )?/gi, "make sure "],
  [/^(?:comply with|follow) data sheets?$/i, "follow the safety data sheet"],
  [/^stop (?:the )?leak if (?:without risk|it's safe to)$/i, "stop the leak, if it's safe to do so"],
  [/\b(trained|training) in their use\b/gi, "$1 in using them"],
  [/^keep it only in (?:the )?original packaging$/i, "keep it in its original packaging"],
  [/^absorb with (?:an? )?(?:inert|liquid-binding|absorbent) material/i, "soak it up with absorbent material"],
  [/^do not place spilled materials? back into the original container$/i, "never put spilt product back in its container"],
  [/^comply with /i, "follow "],
  [/\bsubstance\b/gi, "product"],
  [/^avoid direct contact with (?:the )?(?:product|substance)$/i, "avoid touching it directly"],
  [/\bdo not induce vomiting\b/gi, "don't make them sick"],
  [/^remove to fresh air$/i, "get them into fresh air"],
  [/\bflush (skin|eyes)\b/gi, (m, x) => `rinse ${x === "skin" ? "the skin" : "the eyes"}`],
  [/^wash skin with/i, "wash it off with"],
  [/^rinse mouth$/i, "rinse their mouth out"],
  [/\bvapor\b/gi, "vapour"],
  [/\bsufficient\b/gi, "enough"],
  [/\bpedestrians\b/gi, "people walking by"],
  [/\bin accordance with\b/gi, "following"],
  [/\bprior to\b/gi, "before"],
  [/\bcommence\b/gi, "start"],
  [/\bapprox(imately)?\b/gi, "about"],
  [/\bsuitable and (enough|sufficient)\b/gi, "the right"],
  [/\s*\/\s*/g, " or "],
  [/^wear the right PPE, make sure\b/i, "wear the right PPE, and make sure"],
  [/^(?:the right |suitable )?(warning signs|barriers|signs) must be (?:positioned|placed|put out|displayed)\s*(.*)$/i, (m, what, rest) => `put out the right ${what.toLowerCase()} ${rest}`],
  [/^hold eyelids\b/i, "hold the eyelids"],
  [/^drink 1 glass of water$/i, "give them a glass of water to drink"],
  [/\bspill kits items\b/gi, "spill kit items"],
  [/\bif part of on-site procedures\b/gi, "if that's part of the site's procedures"],
];

/** A line from the document, said to the listener. */
function say(s, max = 26, { you = true } = {}) {
  let t = clean(s).replace(/^([-•]|\d{1,2}[.)])\s+/, "").replace(/[:;]$/, "").replace(/^immediately\s+/i, "");
  t = unbracket(t).split(/(?<=[.!?])\s+(?=[A-Z])/)[0];
  t = t.replace(/,?\s+e\.g\.,?\s+/gi, ", like ").replace(/\s+i\.e\.\s+/gi, ", that's ").replace(/\s+etc\.?/gi, "");
  t = plainEnglish(t).replace(/[.!]+$/, "");
  for (const [re, to] of SAY) t = t.replace(re, to);
  t = unshout(t);
  if (you) t = speakToYou(t);
  // the first sentence, and not too long
  t = t.split(/(?<=[.!?])\s+/)[0];
  if (words(t) > max) {
    const cut = t.split(/,\s+(?=(?:and|so|which|or|but|as|to|if|when|because)\s)|;\s+|\s+–\s+/)[0];
    t = words(cut) >= 5 ? cut : t.split(/\s+/).slice(0, max).join(" ");
  }
  t = t.replace(/\s+[,.]/g, (m) => m.trim()).replace(/[,;:\s]+$/, "");
  return asSentence(capitalise(t));
}

const sayAll = (list, n, max) => list.slice(0, n).map((x) => say(x, max)).filter((x) => words(x) >= 3);

// ---------- chemicals: COSHH assessments and safety data sheets ----------

const ROUTE_WORDS = { skin: "it gets on your skin", eyes: "it gets in your eyes", inhalation: "you breathe it in", ingestion: "you swallow it", cuts: "it gets into a cut" };
// "it gets on your skin or in your eyes, or if you breathe it in or swallow it"
function routesSaid(routes) {
  const or = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " or " + l.at(-1) : l[0]);
  const touch = { skin: "on your skin", eyes: "in your eyes", cuts: "into a cut" };
  const take = { inhalation: "breathe it in", ingestion: "swallow it" };
  const a = routes.filter((r) => touch[r]).map((r) => touch[r]);
  const b = routes.filter((r) => take[r]).map((r) => take[r]);
  return [a.length ? `it gets ${or(a)}` : "", b.length ? `you ${or(b)}` : ""].filter(Boolean).join(", or if ");
}

const AID_LEAD = { eyes: "If it gets in someone's eyes, ", skin: "If it gets on someone's skin, ", ingestion: "If someone swallows it, ", inhalation: "If someone breathes it in, " };

function chemicalItems(b) {
  const items = [];
  const at = b.at || {};
  let here; // where in the document the next lines come from
  const add = (p, ...vers) => {
    vers = vers.filter(Boolean).map((v) => v.replace(/\s+/g, " ").trim());
    if (vers.length) items.push({ p, vers, at: here });
  };
  const product = b.product || "this product";
  const use = b.use ? midSentence(clean(b.use).replace(/\.$/, "")) : "";
  const forUse = use ? (b.kind === "sds" && !/^(for|in|on)\b/i.test(use) ? `, a ${use.replace(/^an? /i, "")}` : ` for ${use.replace(/^for /i, "")}`) : "";
  const harm = b.hazards.map((h) => lowerFirst(clean(h).replace(/\.$/, ""))).filter(Boolean);
  const flammable = b.props.some((p) => /flammable|explosive|oxidi/.test(p));

  // 1. what it is, and what it can do
  here = at.product ?? at.hazards;
  const what = harm.length ? `It ${joinAnd(harm.map((h) => h.replace(/^may /, "can ")))}, so here's how to use it safely.` : "Here's how to use it safely.";
  add(0, `You'll be using ${product}${forUse}. ${what}`, `You'll be using ${product}. ${what}`);
  here = at.routes ?? at.hazards;
  const routes = [...new Set(b.routes)].filter((r) => ROUTE_WORDS[r]);
  if (routes.length) add(1, `It can harm you if ${routesSaid(routes)}.`);
  for (const [route, effect] of Object.entries(b.symptoms || {})) {
    if (!harm.some((h) => h.includes(route.slice(0, 3)))) add(2, `If ${ROUTE_WORDS[route] || route}, it ${lowerFirst(effect)}.`);
  }

  // 2. PPE
  here = at.ppe;
  const ppe = [...new Set(b.ppe)];
  if (ppe.length) add(0, `Before you open it, put on your ${joinAnd(ppe.map((x) => x.replace(/^an? /, "")))}.`, `Put on your ${joinAnd(ppe.map((x) => x.replace(/^an? /, "")))}.`);
  for (const [name, when] of b.ppeWhen || []) add(1, `Wear ${name} if there's any chance of ${lowerFirst(when.replace(/\s+(may|might|can) occur$/i, ""))}.`);

  // 3. using it: the assessment's controls first, then handling. Lines about
  // ignition and explosions are left out for a product that is not flammable.
  const fire = /ignition|spark|flame|explosion|explosive|oxidi[sz]/i;
  const relevant = (x) => (flammable || !fire.test(x)) && !/^(see |for .+ see |follow general hygiene|the method and equipment)/i.test(x);
  const dos = [...b.controls.map((x) => [x, at.controls ?? at.handling]), ...b.handling.map((x) => [x, at.handling ?? at.controls])]
    .filter(([x]) => relevant(x) && !/reach of children|animal feeding/i.test(x));
  const seen = new Set();
  const uniq = dos.map(([x, a]) => [say(x, 22), a]).filter(([x]) => {
    const k = x.toLowerCase().replace(/[^a-z]/g, "").slice(0, 28);
    if (seen.has(k) || words(x) < 3 || /^put on (the right|appropriate) (personal protective equipment|ppe)/i.test(x)) return false;
    seen.add(k);
    return true;
  });
  uniq.forEach(([x, a], i) => {
    here = a;
    add(i < 2 ? 1 : i < 4 ? 2 : 3, x);
  });

  // 4. storage
  const store = sayAll(b.storage.filter(relevant).filter((x) => !/^store (in accordance with|following) (local|the)/i.test(x) && !/regulations\.?$|reach of children/i.test(x)), 3, 20);
  here = at.storage;
  if (store.length) add(2, `When you're done, ${lowerFirst(store[0])} ${store.slice(1).join(" ")}`, `When you're done, ${lowerFirst(store[0])}`);

  // 5. spills
  const METHOD = /absorb|collect|contain|soak|mop|wipe|dyke|stop (the )?leak|move containers/i;
  const spill = sayAll([...b.spill.filter((x) => METHOD.test(x)), ...b.spill.filter((x) => !METHOD.test(x))].filter(relevant), 3, 20);
  here = at.spill;
  if (spill.length) add(1, `If it's spilt, ${lowerFirst(spill[0])} ${spill.slice(1).join(" ")}`, `If it's spilt, ${lowerFirst(spill[0])} ${spill[1] || ""}`, `If it's spilt, ${lowerFirst(spill[0])}`);

  // 6. first aid, the route that matters most first
  const MEDICAL = ["Then get medical help.", "Get medical advice too.", "And get them seen by a doctor."];
  let med = 0;
  const order = ["eyes", "skin", "ingestion", "inhalation"].sort((x, y) => routes.includes(y) - routes.includes(x));
  order.forEach((route, i) => {
    const aid = (b.firstAid[route] || []).filter((x) => !/^(if inhaled|in case of contact),?\s*$/i.test(x));
    if (!aid.length) return;
    const lines = aid.map((x) => say(x.replace(/^(in case of contact|if inhaled|if swallowed),?\s*/i, ""), 22, { you: false })).filter((x) => words(x) >= 2);
    if (!lines.length) return;
    here = at["aid-" + route] ?? at.aid;
    const first = lowerFirst(lines[0]);
    const more = lines.slice(1).filter((x) => !/^(get medical (attention|advice|help)|wash clothing|clean shoes|continue rinsing)/i.test(x)).slice(0, 1).join(" ");
    const said = [lines[0], ...(more ? [more] : [])];
    const doctor = !said.some((x) => /medical (attention|advice|help)/i.test(x)) && lines.some((x) => /medical (attention|advice)/i.test(x))
      ? " " + MEDICAL[med++ % MEDICAL.length] : "";
    add(i === 0 ? 0 : i === 1 ? 1 : 2, `${AID_LEAD[route]}${first} ${more}${doctor}`, `${AID_LEAD[route]}${first}${doctor}`);
  });
  here = at.emergency ?? here;
  if (b.emergency) add(2, `The supplier's emergency number is on the data sheet: ${b.emergency}.`);

  // 7. disposal
  const disp = sayAll(b.disposal.filter(relevant), 1, 20);
  here = at.disposal;
  if (disp.length) add(3, disp[0]);
  add(3, "Stay safe, and look out for each other.");
  return items;
}

// ---------- toolbox talks and other documents ----------

const DO = /control measures|what (?:to|you(?:'ll)?) (?:do|need)|precautions|safe (?:system|practice|working)|rules|good practice|procedure|how to|steps|post clean ?up|remember/i;
const CHECK = /vigilant|checks?|look out|inspect|watch|be aware/i;
const SKIP = /^(fig\b|figure|diagram|contents|appendix|references?|sign[- ]?off|declaration)/i;

function talkItems(b) {
  const items = [];
  let here = b.at?.intro;
  // A lead-in ("Here's what you need to do.") is said with the line after it,
  // so the fitting never keeps one without the other.
  let lead = "";
  const add = (p, ...vers) => {
    vers = vers.filter(Boolean).map((v) => `${lead} ${v}`.replace(/\s+/g, " ").trim());
    if (vers.length) items.push({ p: lead ? Math.min(p, 1) : p, vers, at: here });
    lead = "";
  };
  const topic = midSentence(b.topic || "staying safe");

  // 1. why it matters: the introduction's strongest facts
  const facts = b.intro
    .map((s, i) => ({ s, i, score: (/\d|%|most common|major|serious|fatal|death|injur/i.test(s) ? 2 : 0) + (i < 2 ? 1 : 0) }))
    .filter((x) => words(x.s) >= 5)
    .sort((x, y) => y.score - x.score || x.i - y.i)
    .slice(0, 2)
    .sort((x, y) => x.i - y.i)
    .map((x) => say(x.s, 24));
  add(0, `Today's toolbox talk is on ${topic}. ${facts[0] || ""}`);
  if (facts[1]) add(1, facts[1]);

  // 2. each part of the talk, in order
  let dos = 0;
  let group = false; // under a heading with no text of its own (e.g. "Using Spill Kits")
  for (const s of b.sections) {
    if (SKIP.test(s.title)) continue;
    here = s.top;
    const title = midSentence(s.title).replace(/\s*&\s*/g, " and ");
    const kind = DO.test(s.title) ? "do" : CHECK.test(s.title) ? "check" : "info";
    const said = s.items.filter((x) => words(x.text) >= 3 || x.list).map((x) => ({ x: say(x.text, 24), top: x.top })).filter(({ x }) => words(x) >= 3);
    const lines = said.map((l) => l.x);
    // each line placed where it is in the document
    const addAt = (p, i) => { here = said[i].top ?? s.top; add(p, lines[i]); here = s.top; };
    if (!lines.length) {
      if (s.title) lead = `Now, let's talk about ${title}.`;
      group = !!s.title;
      continue;
    }
    if (kind === "do") {
      const first = !dos++;
      lead = first ? `Here's what you need to do.` : `When it comes to ${title}, here's what to do.`;
      lines.forEach((x, i) => addAt(i < (first ? 7 : 2) ? 1 : i < (first ? 9 : 4) ? 2 : 3, i));
      group = false;
    } else if (kind === "check") {
      lead = `Stay alert as you work.`;
      lines.forEach((x, i) => addAt(i < 2 ? 1 : i < 4 ? 2 : 3, i));
      group = false;
    } else if (group) {
      // a step under a group heading: its first line says it
      addAt(2, 0);
      if (lines[1]) addAt(3, 1);
    } else {
      // the line that says the most, not one that points at a picture
      const best = lines
        .map((x, i) => ({ x, i, score: (/\b(most|main|biggest|cause[sd]?|important|risk|increase|never|always)\b/i.test(x) ? 2 : 0) - i * 0.1 }))
        .filter(({ x }) => !/\b(above|below|following) (diagram|picture|figure|table)|as can be seen|^therefore\b/i.test(x) && words(x) >= 6)
        .sort((a, b) => b.score - a.score)[0];
      if (best) add(2, `When it comes to ${title}, ${lowerFirst(best.x)}`, best.x);
    }
  }
  add(3, "Stay safe, and look out for each other.");
  return items;
}

/**
 * Writes one script per slide from doc.brief, fitted to the word budget.
 * Same call shape as writeStory() and writeScript().
 */
export function writeBrief(doc, budget = 240, closing = "", minWords = 0, { follow = false } = {}) {
  const b = doc.brief;
  const items = b.kind === "talk" ? talkItems(b) : chemicalItems(b);
  const slides = doc.onSlide || doc.slides?.map(() => []) || [[]];
  // With the pages on screen, each sentence goes on the page it comes from.
  const tops = doc.slideTops;
  const slideOf = follow && tops?.length === slides.length
    ? (y) => Math.max(0, tops.findIndex(([a, z]) => y >= a - 2 && y < z))
    : null;
  return fitAndSpread(items, slides, budget, closing, slideOf);
}

export { words as countWords, say as sayLine };
