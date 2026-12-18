// Sense-checks every sentence of a script before it is recorded: tidies
// small grammar slips, and takes out sentences that would sound wrong when
// read aloud (form placeholders, half sentences, table headings, repeats).
var ABBREV_END = /\b(e\.g|i\.e|etc|approx|no|mr|mrs|ms|dr|st|vs|incl|max|min)\.$/i;
export function splitSentences(e) {
  let r = [],
    n = "",
    i = String(e).split(/(?<=[.!?])\s+/);
  for (let l of i) n = n ? n + " " + l : l, !(ABBREV_END.test(n) || !/[.!?]$/.test(n) && l !== i.at(-1)) && (r.push(n.trim()), n = "");
  return n.trim() && r.push(n.trim()), r.filter(Boolean);
}
var DANGLING_END = /\b(and|or|but|the|a|an|of|to|with|for|in|on|at|by|from|your|their|its|if|when|such|including|e\.g)\.?$/i,
  PLACEHOLDER = /\[|\]|\{|\}|☐|☒|✓|✔|\bN\/A\b|\bTBC\b|\bTBA\b|\bxxx+\b|click (here|or tap)|insert (name|date|text)|enter (name|date|text)|lorem ipsum|#REF|Error!|\bundefined\b|\bnull\b|\bNaN\b|_{3,}|\.{4,}/i,
  HAS_VERB = /^(put|place|cover|spray|wipe|dispose|bag|seal|label|wash|rinse|dry|apply|open|close|turn|lift|carry|empty|replace|scrape|collect|absorb|mop|sweep|pick|bring|set|fit|switch|let|allow|leave|return|discard|double|tie|sanitise|sanitize|disinfect|dilute|contain|soak|hold|drink|move|flush|ventilate|cordon|isolate|inform|notify|record|log|sign|wear|use|keep|check|clean|store|report|call|follow|ensure|avoid|make|take|tell|stop|never|do|don't|always|only)\b|\b(is|are|was|were|be|been|being|has|have|had|do|does|did|must|should|will|would|can|could|may|might|shall|need|needs|make|makes|keep|keeps|wear|use|uses|check|checks|store|report|reported|call|leave|follow|ensure|identifies|includes|include|scores|confirms|monitors|reduce|reduced|rated|control|manage|provide|carry|clean|remove|stop|tell|know|avoid|give|get|go|take|read|watch|apply|isolate|inspect|install|maintain|complete|completed|requires|required|covers|lists|shows|continues|follow|due|spilt|spilled|spills|dilute|contain|soak|hold|move|flush)\b|\w+(ed|es|s)\b/i,
  TIDY_RULES = [[/\b(\w+) \1\b/gi, "$1"], [/\byou to (\w+)/gi, "you need to $1"], [/\b(remove|store|keep|clean|replace|isolate|report|check|inspect|dispose of|secure) you\b/gi, "$1 them"], [/\byou is\b/gi, "you are"], [/\byou has\b/gi, "you have"], [/\byou was\b/gi, "you were"], [/\b([Aa]) (?=[aeio][a-z])(?!(one|once))/g, (e, r) => r + "n "], [/\s+([,.;:!?])/g, "$1"], [/([,;:])(?=\S)/g, "$1 "], [/,\s*,+/g, ","], [/\.\s*\./g, "."], [/,\s*\./g, "."], [/\(\s*\)/g, ""], [/\s{2,}/g, " "], [/\btell (\w+) of (the )?fire location\b/gi, "tell $1 where the fire is"], [/\bfixture and fittings\b/gi, "fixtures and fittings"], [/\band and\b/gi, "and"], [/\bor or\b/gi, "or"]],
  words = e => e.match(/[A-Za-z0-9']+/g) || [],
  contentWords = e => words(e.toLowerCase()).filter(r => r.length > 2);
function overlap(e, r) {
  let n = new Set(contentWords(e)),
    i = new Set(contentWords(r));
  if (!n.size || !i.size) return 0;
  let l = 0;
  for (let g of n) i.has(g) && l++;
  return l / Math.max(n.size, i.size);
}
function tidySentence(e) {
  let r = e;
  for (let [n, i] of TIDY_RULES) r = r.replace(n, i);
  return (r.match(/\(/g) || []).length !== (r.match(/\)/g) || []).length && (r = r.replace(/[()]/g, "")), (r.match(/"/g) || []).length % 2 && (r = r.replace(/"/g, "")), r = r.trim().replace(/^[,;:\-–—\s]+/, ""), r && (r = r.charAt(0).toUpperCase() + r.slice(1)), r && !/[.!?]$/.test(r) && (r += "."), r;
}
function problemWith(e) {
  let r = words(e);
  if (!r.length) return "empty";
  if (PLACEHOLDER.test(e)) return "contains form text or placeholders";
  if (DANGLING_END.test(e.replace(/[.!?]+$/, ""))) return "stops mid-sentence";
  let n = r.filter(i => i.length > 2 && i === i.toUpperCase() && /[A-Z]/.test(i)).length;
  return r.length >= 4 && n / r.length > .5 ? "reads like a table heading" : r.length < 3 && !/\b(999|nine nine nine)\b/i.test(e) ? "too short to make sense" : r.length >= 5 && !HAS_VERB.test(e) && !/^(hazard \w+|required (ppe|training)):/i.test(e) ? "has no verb" : "";
}
var mustKeep = (e, r) => r && e.slice(0, 25).toLowerCase() === r.slice(0, 25).toLowerCase() || /\b(999|nine nine nine)\b/i.test(e);
export function checkScripts(e, {
  closing: r = "",
  fallback: n = []
} = {}) {
  let i = [],
    l = e.map(() => []);
  return {
    scripts: e.map((d, C) => {
      let b = [];
      for (let B of splitSentences(d || "")) {
        let k = tidySentence(B);
        if (k !== B.trim() && k.replace(/\W/g, "") !== B.replace(/\W/g, "") && l[C].push({
          type: "fixed",
          from: B.trim(),
          to: k
        }), mustKeep(k, r)) {
          b.push(k), i.push(k);
          continue;
        }
        let I = problemWith(k);
        if (I) {
          l[C].push({
            type: "removed",
            text: k,
            why: I
          });
          continue;
        }
        if (i.some(x => overlap(x, k) >= .8 && contentWords(k).length >= 3)) {
          l[C].push({
            type: "removed",
            text: k,
            why: "repeats an earlier sentence"
          });
          continue;
        }
        b.push(k), i.push(k);
      }
      if (!b.length && (d || "").trim()) {
        let B = (n[C] ? splitSentences(n[C]) : []).map(tidySentence).filter(k => !problemWith(k));
        B.length ? (b.push(...B), l[C].push({
          type: "replaced",
          text: B.join(" ")
        })) : l[C].push({
          type: "empty"
        });
      }
      return b.join(" ");
    }),
    notes: l,
    flagged: l.map(d => d.some(C => C.type !== "fixed"))
  };
}
