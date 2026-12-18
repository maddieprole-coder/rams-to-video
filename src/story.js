// Writes the voiceover for an animated video: a short, spoken safety briefing
// built from the risk assessment, rather than a reading of its pages.
//
// The shape is the one a good toolbox talk has:
//   1. a hook: what the job is, and what getting it wrong could cost
//   2. the PPE to put on, and the few method steps that matter most
//   3. each hazard in turn, biggest first: what it is, why it happens, and
//      the two or three things *you* do about it
//   4. what to do if something goes wrong, then the sign-off line
//
// Each sentence has a priority and shorter versions. The script starts long
// and is shortened, least important first, until it fits the word budget for
// the video's length. writeStory() returns one script per document slide, as
// writeScript() does, so the rest of the app is unchanged.
import { clean } from "./text.js";
import {
  plainEnglish,
  speakToYou,
  hazardName,
  midSentence,
  joinAnd,
  bestHarmMatch,
  asSentence,
  lowerFirst,
  capitalise,
  riskScore,
} from "./script.js";

const words = (s) => s.split(/\s+/).filter(Boolean).length;

// ---------- turning a control from the table into something you do ----------

// Controls the cleaner carries out come first; ones that are the employer's
// job (installing, training staff, scheduling) are used only if needed.
const MANAGEMENT = /^(install|provide|conduct|perform|assign|display|schedule|establish|encourage|train|implement|issue|carry out regular|maintain equipment|use approved)\b/i;

const YOUR_WORDS = [
  [/^provide appropriate PPE:?\s*/i, "wear the right PPE: "],
  [/^provide (.+?) for all staff$/i, "make sure you've had $1"],
  [/^provide clear signage and warning labels$/i, "follow the signs and warning labels"],
  [/^train (?:staff|operators|operatives|workers) to /i, ""],
  [/^train (?:staff|operators|operatives|workers) (?:in|on) safe (.+?) techniques$/i, "use safe $1"],
  [/^train (?:staff|operators|operatives|workers) on (.+)$/i, "know the $1"],
  [/^train (?:staff|operators|operatives|workers) in (.+)$/i, "follow $1"],
  [/^encourage stretching and rest breaks$/i, "stretch, and take regular breaks"],
  [/^rotate tasks to /i, "swap tasks to "],
  [/^adhere to /i, "stick to "],
  [/^establish /i, "set up "],
  [/^maintain (clear|safe|good) /i, "keep $1 "],
  [/^maintain three points/i, "keep three points"],
  [/^conduct pre-use inspections to make sure mechanical integrity$/i, "check the lift over before you use it"],
  [/^conduct regular fire drills to test evacuation procedures$/i, "take part in fire drills"],
  [/\bliftin\b/gi, "lifting"],
  [/\bthe manufacturers\b/gi, "the manufacturer's"],
  [/\bas needed\b/gi, "when needed"],
  [/\bwhere possible\b/gi, "where you can"],
  [/\s+–\s+/g, ": "],
  [/\bmake sure (good|adequate|enough|proper|sufficient) /i, "make sure there's $1 "],
  [/\b(?:appropriate|the right) PPE:\s*(.+)$/i, (m, x) => `the right PPE: ${joinAnd(x.split(/,\s*/))}`],
  [/^wear appropriate /i, "wear the right "],
  [/like harness with lanyard attached to anchor point/i, "like a harness with its lanyard clipped to an anchor point"],
];

/** "Keep heaters clear of flammable items (e.g. curtains, paper)" -> "...items, like curtains and paper". */
export function unbracket(s) {
  return s
    .replace(/\s*\((?:e\.g\.?|eg|such as)\s*([^)]*)\)/gi, (m, x) => `, like ${joinAnd(x.split(/,\s*/))}`)
    .replace(/\s*\(typically ([^)]*?)\+? ?metres?([^)]*)\)/gi, (m, n, rest) => `, at least ${n} metres away${/de-?energi/i.test(rest) ? " unless the power is off" : ""}`)
    .replace(/\s*\((including [^)]*)\)/gi, ", $1")
    .replace(/\s*\(if required\)/gi, "")
    .replace(/\s*\([^)]*\)/g, "");
}

export function forYou(control) {
  let s = clean(control).replace(/\.$/, "");
  s = unbracket(s);
  s = plainEnglish(s);
  for (const [re, to] of YOUR_WORDS) s = s.replace(re, to);
  s = speakToYou(s);
  return lowerFirst(s.trim());
}

function pickControls(controls) {
  const seen = new Set();
  return controls
    .map((c, i) => ({ c, i, mgmt: MANAGEMENT.test(clean(c)) && !/^(train (staff|operators|operatives|workers) to|provide appropriate ppe|provide .+ for all staff|provide clear signage|encourage stretching|establish|conduct pre-use)/i.test(clean(c)) }))
    .filter((x, _, all) => !x.mgmt || all.every((y) => y.mgmt))
    .sort((a, b) => a.mgmt - b.mgmt || a.i - b.i)
    .map(({ c }) => forYou(c))
    .filter((c) => {
      const k = c.slice(0, 24);
      if (seen.has(k) || words(c) < 2) return false;
      seen.add(k);
      return true;
    });
}

/** "keep X, like a and b", "never Y", "and Z" said as one or two sentences. */
function saidAsList(lead, items) {
  if (!items.length) return "";
  const first = items[0];
  // an item that has its own commas reads better on its own
  if (items.length > 1 && /,/.test(first)) {
    const rest = items.slice(1);
    return `${lead}${first}. ${capitalise(rest.length > 1 ? rest.slice(0, -1).join(", ") + ", and " + rest.at(-1) : rest[0])}.`;
  }
  return `${lead}${items.length > 1 ? items.slice(0, -1).join(", ") + ", and " + items.at(-1) : items[0]}.`;
}

// ---------- the hazard's name and the reason it happens ----------

function hazardTitle(h) {
  let s = midSentence(hazardName(h.split(/(?<=\w)-\s+(?=[A-Z])/)[0])).replace(/^(operatives?|staff|workers?|employees?|people)\s+(?=\w+ing\b)/i, "");
  s = s.replace(/\s*&\s*/g, " and ").replace(/-\s*$/, "").replace(/\bfrom platform\b/i, "from the platform").trim();
  const head = s.split(/\s+(?:of|to|from|with|near|in|on|for|and)\s+|,\s*/)[0].trim().split(/\s+/).pop();
  if (/^lack\b/.test(s)) s = "a " + s;
  else if (/\s+of\s+/.test(s) && /(tion|ment|ure|use|up)$/.test(head)) s = "the " + s;
  return s;
}

function hazardWhy(h) {
  const parts = clean(h).split(/\s*[–—]\s*|\s+-\s+|(?<=\w)-\s+(?=[A-Z])/);
  if (parts.length < 2) return "";
  const why = plainEnglish(parts.slice(1).join(" - "))
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\/\s*/g, " or ")
    .replace(/,? or aerosoli[sz]e/i, " or turn into a spray");
  return asSentence(why);
}

// ---------- the whole script ----------

export function writeStory(doc, budget = 240, closing = "", minWords = 0) {
  const info = doc.info || {};
  const sec = info.sections || {};
  const slides = doc.onSlide || [[]];
  const items = []; // { p, vers: [long ... short], off }
  const add = (p, ...vers) => {
    vers = vers.filter(Boolean);
    if (vers.length) items.push({ p, vers, k: 0, off: false });
  };

  const task = clean(info.task || doc.title || "").replace(/^RA[-\s]?\d+\s*/i, "").replace(/_/g, " ").replace(/\s*\/\s*/g, " or ");
  const risks = [...(info.risks || [])].sort((a, b) => riskScore(b) - riskScore(a));
  const top = risks[0];
  const harmFor = (r) => {
    const m = r ? bestHarmMatch(r.hazard, sec.harm) : null;
    return m ? midSentence(plainEnglish(m)).replace(/^potential /, "").split(/\s+(?:from|if|when|caused by)\s+/)[0].replace(/[.,]$/, "") : "";
  };
  const topHarm = harmFor(top) || ((sec.harm || []).length ? joinAnd(sec.harm.slice(0, 2).map((h) => midSentence(h).replace(/^potential /, "").split(/\s+from\s+/)[0])) : "");

  // 1. the hook
  const n = risks.length;
  const count = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"][n] || String(n);
  const job = midSentence(task.replace(/\s*\([^)]*\)/g, ""));
  const hook = topHarm ? `When it comes to ${job}, one mistake could mean ${topHarm}.` : `Here's how to stay safe when it comes to ${job}.`;
  add(
    0,
    `${hook} ${n ? `So here are the ${count} things that can go wrong, and exactly how you stop each one.` : ""}`.trim(),
    `${hook} ${n ? `Here are the ${count} things to know.` : ""}`.trim(),
    hook,
  );

  // 2. PPE and the method steps that matter most
  const ppe = (sec.ppe || []).filter((x) => /[☒✓✔]/.test(x)).map((x) => midSentence(clean(x.replace(/[☒☐✓✔]/g, "")))).filter(Boolean);
  const ppeList = ppe.some((x) => / and /.test(x)) ? ppe.slice(0, -1).join(", ") + ", and " + ppe.at(-1) : joinAnd(ppe);
  if (ppe.length) add(1, `Before you start, put on your ${ppeList}.`, `Put on your ${ppeList}.`);

  const method = (sec.method || []).map((m) => clean(m));
  // "DO NOT compress liquids" + "DO NOT compress glass" -> one line
  const never = {};
  for (const m of method) {
    const hit = /^(?:do not|don't|never)\s+(\w+)\s+(.+?)\.?$/i.exec(m);
    if (hit) (never[hit[1].toLowerCase()] = never[hit[1].toLowerCase()] || []).push(hit[2].replace(/^absolute /i, "").toLowerCase());
  }
  for (const [verb, what] of Object.entries(never)) if (what.length) add(1, `Never ${verb} ${joinAnd(what)}.`);
  const KEY = /\b(check|inspect|isolate|switch off|remove (the )?keys?|sign out (the )?key|three points|rungs?|one person|harness|lanyard|anchor|overhead|no obstacles|hands are dry|blockage)\b/i;
  const steps = method
    .filter((m) => !/^(do not|don't|never)\s/i.test(m) && KEY.test(m) && !/^(sign in|assemble all)/i.test(m))
    .map((m) => {
      let s = m
        .replace(/^note:\s*/i, "")
        .replace(/^(on completion( of task)?|equally|also|in addition),?\s*/i, "")
        .replace(/^(the )?operatives?(\(s\))?\s+to\s+/i, "");
      s = speakToYou(plainEnglish(unbracket(s)));
      s = s.split(/(?<=[.!?])\s/)[0].replace(/\.$/, "");
      if (words(s) > 22) s = s.split(/,\s+(?=and |so |which |if )/)[0];
      return asSentence(capitalise(s.replace(/\bDO NOT\b/g, "never")));
    })
    .filter((s) => words(s) >= 4 && words(s) <= 26);
  steps.slice(0, 3).forEach((s, i) => add(i < 2 ? 2 : 3, s));

  // 3. the hazards, biggest first
  // every lead has a verb, or the sentence check drops it
  const LEADS = [
    (t) => `The biggest risk on this job is ${t}.`,
    (t) => `Next up is ${t}.`,
    (t) => `Then there's ${t}.`,
    (t) => `Keep an eye on ${t}, too.`,
    (t) => `You also need to watch for ${t}.`,
  ];
  const DOS = ["So ", "To stop it, ", "The fix is to ", "Here's what you do: ", "So "];
  risks.forEach((r, i) => {
    const title = hazardTitle(r.hazard);
    const lead = i === n - 1 && n > 2 ? `And finally, watch out for ${title}.` : LEADS[Math.min(i, LEADS.length - 1)](title);
    const why = hazardWhy(r.hazard);
    const harm = i === 0 ? "" : harmFor(r);
    const cost = harm && !why ? ` It could mean ${harm}.` : "";
    const dos = pickControls(r.controls || []);
    const d = DOS[i % DOS.length];
    add(
      i === 0 ? 0 : 1,
      `${lead} ${why}${cost} ${saidAsList(d, dos.slice(0, 3))}`.replace(/\s+/g, " ").trim(),
      `${lead} ${why} ${saidAsList(d, dos.slice(0, 2))}`.replace(/\s+/g, " ").trim(),
      `${lead} ${saidAsList(d, dos.slice(0, 2))}`.replace(/\s+/g, " ").trim(),
      `${lead} ${saidAsList(d, dos.slice(0, 1))}`.replace(/\s+/g, " ").trim(),
    );
  });

  // 4. if something goes wrong
  const emerg = (sec.emergency || []).join(" ");
  const fire = (sec.emergency || []).find((e) => /discovers? a fire|fire is discovered/i.test(e));
  if (fire) add(2, "If you find a fire, set off the nearest fire alarm call point, get out, and tell Security where it is.", "If you find a fire, raise the alarm and get out.");
  if (/\b999\b/.test(emerg)) add(1, "If someone is hurt, call 999 straight away, then tell your supervisor.", "If someone is hurt, call 999.");
  if (/report/i.test(emerg) || (sec.monitoring || []).some((m) => /near.miss/i.test(m)))
    add(2, "And report every accident and near miss, however small. That's how the next one gets stopped.", "Report every accident and near miss, however small.");
  add(3, "Stay safe, and look out for each other.");

  return fitAndSpread(items, slides, budget, closing);
}

/**
 * Shortens a script to the word budget, least important first, and shares
 * its sentences out over the slides in order. Each item is
 * { p: priority 0 (must say) to 3, vers: [longest ... shortest] }.
 */
export function fitAndSpread(items, slides, budget, closing = "", slideOf = null) {
  items.forEach((x) => { x.k = x.k || 0; x.off = !!x.off; });
  const text = () => items.filter((x) => !x.off).map((x) => x.vers[x.k]).join(" ");
  const over = () => words(text()) + (closing ? words(closing) : 0) > budget;
  const shorten = (x) => (x.k < x.vers.length - 1 ? (x.k++, true) : false);
  const dropLast = (p) => {
    const x = items.filter((y) => y.p === p && !y.off).at(-1);
    return x ? ((x.off = true), true) : false;
  };
  const steps2 = [() => dropLast(3), () => !![...items].reverse().find((x) => x.p === 2 && !x.off && shorten(x)), () => dropLast(2)];
  for (const step of steps2) while (over() && step());
  // then shorten the hazards and other must-says, one step at a time, longest first
  while (over()) {
    const cand = items.filter((x) => !x.off && x.p <= 1 && x.k < x.vers.length - 1).sort((a, b) => words(b.vers[b.k]) - words(a.vers[a.k]))[0];
    if (cand) shorten(cand);
    else {
      const drop = items.filter((x) => !x.off && x.p === 1).slice(-1)[0];
      if (!drop) break;
      drop.off = true;
    }
  }

  // ---------- one script per slide, in order ----------
  if (slideOf && items.some((x) => x.at !== undefined)) {
    // each sentence on the slide its source is on; the sign-off goes with
    // the last thing said
    const out = slides.map(() => []);
    let k = 0;
    for (const x of items.filter((y) => !y.off)) {
      if (x.at !== undefined) k = slideOf(x.at);
      out[k].push(x.vers[x.k]);
    }
    if (closing) out[out.reduce((m, o, i) => (o.length ? i : m), 0)].push(closing);
    return out.map((o) => o.join(" "));
  }
  const live = items.filter((x) => !x.off).map((x) => x.vers[x.k]);
  const out = slides.map(() => []);
  const total = live.reduce((a, s) => a + words(s), 0) || 1;
  let acc = 0;
  live.forEach((s, i) => {
    const left = live.length - i;
    let k = Math.min(slides.length - 1, Math.floor((acc / total) * slides.length));
    // every slide gets something
    const empty = out.slice(k + 1).length;
    if (left <= empty) k = Math.max(k, slides.length - left);
    out[k].push(s);
    acc += words(s);
  });
  if (closing) out[out.length - 1].push(closing);
  return out.map((o) => o.join(" "));
}
