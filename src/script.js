// Writes the voiceover script for each slide from the structure that
// slides.js read out of the risk assessment, and audits the assessment for
// gaps worth fixing before filming.
//
// writeScript() builds candidate sentences per slide, each with a priority
// (0 = must say, 4 = nice to have) and shorter alternative wordings. It then
// trims lowest-priority sentences and swaps in shorter wordings until the
// whole script fits the word budget for the target video length.
import { clean } from "./text.js";

var take = (e, r) => (e || []).slice(0, r),
  midSentence = e => e.split(" ").map((r, n) => (n === 0 || /^[A-Z][a-z]/.test(r)) && !/^[A-Z]{2,}/.test(r) ? r.charAt(0).toLowerCase() + r.slice(1) : r).join(" ").replace(/\s*\/\s*/g, " or "),
  asSentence = e => (e = clean(e), e = e.charAt(0).toUpperCase() + e.slice(1), /[.!?]$/.test(e) ? e : e + "."),
  hazardName = e => clean(e.split(/\s[–-]\s/)[0]).split(" ").map(r => /^[A-Z][a-z]/.test(r) ? r.toLowerCase() : r).join(" "),
  stripBrackets = e => clean(e.replace(/\s*\([^)]*\)/g, "")),
  joinAnd = e => e.length <= 1 ? e[0] || "" : e.slice(0, -1).join(", ") + " and " + e.at(-1),
  wordCount = e => e.split(/\s+/).filter(Boolean).length;
function firstSentence(e, r = 26) {
  let n = stripBrackets(clean(e).replace(/\b(i\.e|e\.g)\.\s+(\w)/gi, (i, l, g) => `${l.toLowerCase() === "i.e" ? "that is," : "for example,"} ${g.toLowerCase()}`).split(/(?<=[.!?])\s/)[0]);
  if (n.split(" ").length > r) {
    let i = n.split(/,\s+/);
    i[0].split(" ").length >= 5 && !/^(if|when|in|where|should|before|after|while)\b/i.test(i[0]) && (n = i[0]);
  }
  return asSentence(n);
}
export const DEFAULT_CLOSING = "By watching this video, you confirm that you have read and understood the contents of this risk assessment.",
  PLAIN_PHRASES = [[/,?\s*when (?:carrying out|doing) (?:their|your) (?:respective )?tasks,?\s*/gi, " "], [/\bpaying particular attention to\b/gi, "especially around"], [/\b(and )?other storage facilities\b/gi, "and storage areas"], [/\bYou must always keep\b/g, "Always keep"], [/\bbe observant and take notice of\b/gi, "watch out for"], [/\bthat could have the potential to be sources of ignition\b/gi, "that could start a fire"], [/\bhave the potential to\b/gi, "could"], [/\bsources? of ignition\b/gi, "anything that could start a fire"], [/\bIf it is within (the operative['’]s|your) remit,? these sources should be removed\.?/gi, "Remove them if it is safe and part of your job."], [/\bIf it is not,? report it to\b/gi, "Otherwise, report it to"], [/\b(be )?fully conversant with\b/gi, "know"], [/\bwhat actions you are required to take\b/gi, "what to do"], [/\bin relation to\b/gi, "for"], [/\bin the event of an emergency\b/gi, "in an emergency"], [/\bin the event of\b/gi, "if there is"], [/\bprior to\b/gi, "before"], [/\bcommencing\b/gi, "starting"], [/\bensure that\b/gi, "make sure"], [/\bensure\b/gi, "make sure"], [/\bshould there be a requirement to evacuate the premises\b/gi, "in case you need to evacuate"], [/\bthe premises\b/gi, "the building"], [/\binform\b/gi, "tell"], [/\butili[sz]e\b/gi, "use"], [/\bcarry out\b/gi, "do"], [/\bcarrying out\b/gi, "doing"], [/\bin accordance with\b/gi, "following"], [/\bas per\b/gi, "following"], [/\bsafe system of work\b/gi, "safe way of working"], [/\bpractice good housekeeping\b/gi, "keep your work area clean and tidy"], [/\bhowever minor\b/gi, "even small ones"], [/\bmust be reported and recorded\b/gi, "must be reported"], [/\bincidents\s*(or|\/)\s*accidents\b/gi, "accidents and incidents"], [/\bcomply with\b/gi, "follow"], [/\bbooking in and off site\b/gi, "signing in and out"], [/\bso that you can be accounted for in an emergency arising\b/gi, "so everyone can be accounted for in an emergency"], [/\bin designated,? fire-resistant containers\b/gi, "in fire-resistant containers"], [/\bperform regular PAT testing and maintenance\b/gi, "make sure electrical items are PAT tested"], [/\bconduct\b/gi, "carry out"], [/\bimmediately\b/gi, "straight away"]],
  PLAIN_WORDS = [[/\bsufficient\b/gi, "enough"], [/\bapproximately\b/gi, "about"], [/\bcommence\b/gi, "start"], [/\bavoid daisy-chaining\b/gi, "do not daisy-chain"]],
  plainEnglish = e => PLAIN_WORDS.reduce((r, [n, i]) => r.replace(n, i), PLAIN_PHRASES.reduce((r, [n, i]) => r.replace(n, i), e)).replace(/\s+,/g, ",").replace(/\s{2,}/g, " ");
function speakToYou(e) {
  return e = plainEnglish(e), e.replace(/\b(?:all )?operatives to ensure( that)?\b/gi, "Make sure").replace(/\bif an operative discovers\b/gi, "If you discover").replace(/\bwhen carrying out (their|your) (respective )?tasks,?\s*/gi, "").replace(/\s*\/\s*/g, " or ").replace(/\b(should|must),\s*/gi, "$1 ").replace(/\b(All|The|Any|Each) operatives? (must|should|will|are|is|need to|have to)\b/gi, (r, n, i) => `You ${i === "is" ? "are" : i.toLowerCase()}`).replace(/\boperatives?['’]s?\b(?= remit)/gi, "your").replace(/\bthe operative['’]s\b/gi, "your").replace(/\b(all )?operatives\b/gi, "you").replace(/\btheir respective\b/gi, "your").replace(/\bthey are\b/gi, "you are").replace(/\bthey\b/gi, "you").replace(/\btheir\b/gi, "your").replace(/\byou to (make|ensure|be|know|keep|wear|report|follow|check|use)\b/gi, (r, n) => `you need to ${n}`).replace(/\bneedd\b/gi, "needed").replace(/\bare needed to take\b/gi, "need to take").replace(/^you\b/, "You");
}
var numberWord = e => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][e] || String(e),
  riskBand = e => e >= 15 ? "high" : e >= 8 ? "medium" : "low",
  PPE_RE = /\b(wear|wearing|gloves?|goggles|eye ?wear|eye protection|safety glasses|footwear|boots|hard ?hats?|helmets?|face ?masks?|respirators?|rpe|ppe|hi[- ]?vis|high[- ]visibility|aprons?|ear (defenders|plugs)|face shields?|overalls)\b/i,
  ELIMINATE_RE = /\b(eliminat\w*|substitut\w*|from the ground|extendable|extension poles?|water[- ]fed|non[- ]toxic|low[- ]odou?r|less hazardous|safer alternative|avoid (cleaning|working|work|using|use of)\b|do not (use|carry out|work)|remove the hazard)/i,
  ENGINEERING_RE = /\b(guards?|guarding|barriers?|ventilat\w*|extract\w*|lev|tie[ds]?|tied off|stability devices?|stand-?offs?|handrails?|edge protection|isolat\w*|interlock\w*|enclos\w*|cordon\w*|fall arrest|harness anchor|rcd)\b/i;
function controlRank(e) {
  return /overreach/i.test(e) ? 2 : PPE_RE.test(e) && !ELIMINATE_RE.test(e) ? 3 : ELIMINATE_RE.test(e) ? 0 : ENGINEERING_RE.test(e) ? 1 : 2;
}
var sortControls = e => e.map((r, n) => [controlRank(r), n, r]).sort((r, n) => r[0] - n[0] || r[1] - n[1]).map(r => r[2]),
  riskScore = e => {
    let [r, n, i] = e.nums || [];
    return i || (r && n ? r * n : 0);
  },
  likelihood = e => (e.nums || [])[1] || 0,
  stem = e => e.toLowerCase().replace(/[^a-z]/g, "").slice(0, 5),
  keywords = e => new Set((e.match(/[A-Za-z]{4,}/g) || []).map(stem).filter(r => !/^(using|cause|could|these|their|other|which|about|while|where|would|incre|risk|from|with|that|this|befor|after)$/.test(r)));
function bestHarmMatch(e, r) {
  let n = keywords(e),
    i = null,
    l = 0;
  for (let g of r || []) {
    let d = 0;
    for (let C of keywords(g)) n.has(C) && d++;
    d > l && (i = g, l = d);
  }
  return l >= 1 ? i : null;
}
var SAFETY_WORDS = /\b(inspect|check\w*|defect|fault\w*|secur\w*|stable|firm|overreach\w*|rungs?|stiles?|grip|one person|power|cables?|electr\w*|signs?|signage|spill\w*|slip\w*|ppe|gloves?|goggles|footwear|report\w*|isolat\w*|guards?|ventilat\w*|chemical\w*|cordon|barriers?|permit|lift\w*|height|fall\w*|sharps|needles?|hazard\w*|danger\w*|injur\w*|safe\w*|never|do not)\b/gi;
function methodScore(e, r, n = new Set()) {
  let i = new Set((e.match(SAFETY_WORDS) || []).map(stem)).size;
  for (let l of keywords(e)) i += n.has(l) ? 3 : r.has(l) ? 1 : 0;
  return i;
}
export function auditAssessment(e) {
  let {
      info: r
    } = e,
    n = r.sections || {},
    i = [],
    l = r.risks.map(B => B.hazard + " " + B.controls.join(" ")).join(" "),
    g = r.risks.flatMap(B => B.controls).concat(n.method || []).join(" ");
  r.dates !== void 0 && !/\d/.test(r.dates) && i.push("The start and review dates are blank. Set the start year in Settings, or add the dates to the document."), r.risks.length || i.push("No hazard rows were found in the risk table, so the hazards could not be narrated.");
  let d = (n.ppe || []).filter(B => /[☒✓✔]/.test(B)).join(" ").toLowerCase();
  if (n.ppe) {
    let B = [["eye protection", /goggle|eye protection|safety glasses|eye ?wear/i, /goggle|eye|glasses|face shield/], ["gloves", /\bgloves?\b/i, /glove/], ["safety footwear", /footwear|boots/i, /foot|boot/], ["a hard hat", /hard ?hat|helmet/i, /hat|helmet/], ["a mask or respirator", /\b(face ?mask|respirator|rpe|dust mask)\b/i, /mask|breath|respir/], ["hi-vis clothing", /hi[- ]?vis|high[- ]visibility/i, /vis/]];
    for (let [k, I, x] of B) I.test(g) && !x.test(d) && i.push(`The controls mention ${k}, but it is not ticked in the PPE box. The script only names the PPE that is ticked.`);
  }
  let C = [["Overhead power lines or electricity", /power (line|cable)|overhead (line|cable)|electric/i], ["Sharps or needles", /sharps|needle|syringe/i], ["Asbestos", /asbestos/i], ["Vehicles or traffic", /vehicle|traffic|forklift|reversing/i]];
  for (let [B, k] of C) k.test((n.method || []).join(" ")) && !k.test(l) && i.push(`${B} ${/s$/.test(B.split(" ")[0]) || /or /.test(B) ? "are" : "is"} mentioned in the method statement, but there is no row for ${/s$/.test(B.split(" ")[0]) || /or /.test(B) ? "them" : "it"} in the risk table.`);
  let b = r.risks.filter(B => {
    let k = B.nums || [];
    return k.length >= 6 && k[3] === 1 && likelihood(B) >= 4 && B.controls.every(I => controlRank(I) >= 2);
  }).map(B => capitalise(hazardName(B.hazard).replace(/^(operatives?|staff|workers?|employees?|people)\s+(?=\w+ing\b)/i, "")));
  return b.length && i.push(`${joinAnd(b)} ${b.length > 1 ? "are" : "is"} scored "very unlikely" after controls, but ${b.length > 1 ? "their" : "its"} controls all depend on people following rules or wearing PPE. Check ${b.length > 1 ? "those scores are" : "that score is"} realistic.`), (n.emergency || []).length || i.push("No emergency procedures section was found."), n.declaration || i.push("No employee declaration was found, so there is no sign-off for viewers."), i;
}
export function writeScript(e, r = 135, n = DEFAULT_CLOSING, i = 0) {
  let {
      info: l,
      onSlide: g
    } = e,
    d = l.task || e.title.replace(/^RA[-\s]?\d+\s*/i, ""),
    C = (l.code || "").replace(/:/g, " "),
    b = l.sections,
    B = l.risks.length ? l.risks.reduce((yA, NA) => riskScore(NA) > riskScore(yA) ? NA : yA) : null,
    k = B ? bestHarmMatch(B.hazard, b.harm) : null,
    I = B ? keywords(B.hazard) : new Set(),
    x = B ? keywords(hazardName(B.hazard)) : new Set(),
    Q = g.map(() => []),
    M = (yA, NA, QA, ...uA) => {
      if (!QA) return null;
      let HA = {
        p: NA,
        t: QA,
        full: QA,
        alts: uA.filter(Boolean),
        lead: !0
      };
      return HA.vers = [QA, ...HA.alts], Q[yA].push(HA), HA;
    },
    T = yA => yA && (yA.lead = !1),
    H = yA => g.findIndex(NA => NA.includes(yA)),
    S = yA => Math.max(0, H(yA)),
    U = clean(d).replace(/_/g, " ").replace(/\s+no dates$/i, "");
  if (U) {
    let yA = M(0, 0, `This video walks you through the risk assessment for ${midSentence(U)}: what can go wrong on the job, and exactly how to stop it.`, `This video shows you how to stay safe on ${midSentence(U)}.`);
    yA && (yA.intro = !0);
  }
  let L = b.method || [],
    // A short line with no verb is a heading ("Cleaning toilets"); an instruction such as "DO NOT compress glass" is not.
    p = yA => yA.split(/\s+/).length <= 4 && !/[.:;]$/.test(yA.trim()) && !/\b(must|should|is|are|use|clean|wear)\b/i.test(yA) && !/^(do not|don't|never|always|only|keep|check|make sure|ensure)\b/i.test(yA.trim());
  if (L.some(p) && L.length > 6) {
    let yA = [],
      NA = [],
      QA = "";
    for (let SA of L) p(SA) ? yA.push({
      head: SA.trim(),
      steps: []
    }) : /^note:/i.test(SA) ? (yA.length ? yA.at(-1).notes = yA.at(-1).notes || [] : NA).push(SA.replace(/^note:\s*/i, "")) : yA.length ? yA.at(-1).steps.push(SA) : QA = (QA ? QA + `
` + SA : SA).replace(/\s*\bi\.e\.?\s+(\w)/i, (sA, $) => ": " + $.toLowerCase());
    QA && QA.split(`
`).length >= 3 && (yA.unshift({
      head: "",
      steps: QA.split(`
`)
    }), QA = ""), QA = QA.replace(/\n/g, " ");
    let uA = (SA, sA) => {
        let $ = lowerFirst(speakToYou(stripBrackets(clean(SA).replace(/\s+and\s+using\s+\((red|blue|green|yellow)\)\s+cloth,.*$/i, ".").replace(/\s*\((red|blue|green|yellow)\)\s*/gi, " "))).split(/(?<=[.!?;])\s/)[0].replace(/[.;]$/, ""));
        if ($ = $.replace(/,?\s*etc\.?$/i, "").replace(/,?\s*etc\.?(?=\s)/i, ""), $ = $.replace(/^where appropriate,?\s*(\(if part of task\)\s*)?/i, "").replace(/[“”"]/g, "").replace(/^put (?!a |the |on |in |up |away |out |back )/i, "put a ").replace(/ sign on door\b/i, " sign on the door").replace(/\b(flush|clean|dry|scrub|wipe) (toilet|bowl|urinal|basin)\b/gi, "$1 the $2").replace(/ with lid closed/i, " with the lid closed").replace(/\b(ventilate|report|identify|rinse|clean|check) (area|spillage|surface|room)\b/gi, "$1 the $2").replace(/^(ensure|make sure) maximum ventilation$/i, "make sure the room is well ventilated"), $ = $.replace(/^(\w+), (\w+)$/, "$1 and $2").replace(/ in conjunction with /i, " with "), $.split(" ").length > sA) {
          let LA = $.split(/,\s+then\s+|;\s*|,\s+(?=(?:making sure|taking|including|using|which|so)\b)/)[0];
          LA.split(" ").length >= 4 && ($ = LA);
        }
        if ($ = $.replace(/^(on completion|when finished|afterwards),?\s*/i, ""), $.split(" ").length > sA + 6) {
          let LA = $.split(/,\s+|\s+(?:using|where|with|so that)\s+/)[0];
          LA.split(" ").length >= 3 && ($ = LA);
        }
        return $;
      },
      HA = [[/sharps|needle|syringe/i, 4], [/cross[- ]?contaminat/i, 3], [/colou?r[- ]?coded/i, 3], [/ventilat/i, 3], [/\bsign\b|signage/i, 3], [/glove|goggle|apron|\bppe\b|mask/i, 3], [/chemical|dilution|disinfectant|cleaner/i, 1], [/wet floor|slip|trip/i, 3], [/electr|socket/i, 3], [/lid closed/i, 2], [/caution|danger|hazard|safe|injur|\binfect/i, 2], [/turn off|isolate|switch off/i, 1], [/wash (and dry )?(your )?hands/i, 3], [/dispose|disposable bag|waste/i, 1], [/\bseal|\btag/i, 2], [/report/i, 2], [/contact time|correct disinfectant|appropriate disinfectant/i, 2], [/not be used for any other/i, 3], [/spillage kit/i, 2]],
      W = SA => HA.reduce((sA, [$, _A]) => sA + ($.test(SA) ? _A : 0), 0),
      DA = SA => speakToYou(SA).replace(/^when cleaning wc caution is required as there is always the potential for/i, "Take care when cleaning toilets, as there may be");
    NA.forEach(SA => M(S("method"), 1, asSentence(firstSentence(DA(SA), 26)), asSentence(firstSentence(DA(SA), 20)))), QA && M(S("method"), 1, asSentence(firstSentence(speakToYou(QA), 30)), asSentence(firstSentence(speakToYou(QA), 16)));
    let vA = [],
      dA = {};
    yA.forEach(SA => SA.head && SA.steps.forEach(sA => {
      let $ = sA.match(/\b(red|blue|green|yellow)\b/i);
      if ($) {
        let _A = $[1].toLowerCase();
        (dA[_A] = dA[_A] || new Set()).add(midSentence(SA.head));
      }
    }));
    let aA = Object.entries(dA).map(([SA, sA]) => `${SA} for ${joinAnd([...sA])}`);
    aA.length && M(S("method"), 1, `Use colour-coded cloths: ${joinAnd(aA)}${L.some(SA => /cross[- ]?contaminat/i.test(SA)) ? ", to stop germs spreading between areas" : ""}.`, `Use colour-coded cloths: ${joinAnd(aA)}.`);
    let BA = SA => new Set((SA.toLowerCase().match(/[a-z]{4,}/g) || []).filter(sA => !/^(with|that|this|from|into|after|before|thoroughly|appropriate|ensure|make|sure)$/.test(sA))),
      Y = SA => {
        let sA = BA(SA);
        return vA.some($ => {
          let _A = 0;
          for (let LA of sA) $.has(LA) && _A++;
          return sA.size && _A / sA.size >= .6;
        });
      };
    yA.forEach(SA => {
      if (!SA.steps.length) return;
      let sA = midSentence(SA.head),
        $ = SA.steps.filter(ne => W(ne) >= 2);
      if ($.length || ($ = SA.steps.slice(0, 2)), $ = $.map(ne => uA(ne, 12)).filter(ne => ne && !Y(ne)), $.forEach(ne => vA.push(BA(ne))), !$.length) return;
      let _A = /care|after|complet|finish/i.test(sA) ? "after" : /safety|general|ppe|protect|prepar|before|equipment|procedure|method|precaution/i.test(sA) ? "topic" : sA ? "area" : "steps",
        LA = [];
      for (let ne = 0; ne < $.length; ne += 3) LA.push($.slice(ne, ne + 3));
      LA.forEach((ne, pe) => {
        let re = "";
        pe === 0 ? re = _A === "area" ? `For ${sA}, ` : _A === "after" ? "After use, " : "" : re = _A === "steps" ? /complet|finish|wash (and dry )?hands|report/i.test(ne.join(" ")) && pe === LA.length - 1 ? "Once finished, " : "Then " : _A === "area" ? "Also, " : "";
        let Be = joinAnd(ne),
          Ie = re === "Always " ? "Always " + Be.replace(/^always /i, "") : re ? re + Be : capitalise(Be),
          iA = joinAnd(ne.slice(0, 2));
        M(S("method"), pe === 0 || _A === "steps" ? 1 : 2, asSentence(Ie), asSentence(re ? re + iA : capitalise(iA)));
      }), (SA.notes || []).forEach(ne => {
        let pe = DA(ne);
        M(S("method"), 1, asSentence(firstSentence(pe, 26)) + (/sharps/i.test(ne) ? " Dispose of anything you find using sharps gloves and a sharps container." : ""), asSentence(firstSentence(pe, 20)));
      });
    });
  } else {
    let yA = (b.method || []).map(uA => clean(uA.replace(/,?\s*\betc\.?(?=[\s,.]|$)/gi, ""))).map((uA, HA) => ({
        m: uA,
        i: HA,
        sc: methodScore(uA, I, x)
      })),
      NA = [...yA].sort((uA, HA) => HA.sc - uA.sc || uA.i - HA.i),
      QA = NA[0];
    yA.forEach(({
      m: uA,
      i: HA,
      sc: W
    }) => {
      let DA = yA.filter($ => $.i < HA).length,
        vA = QA && QA.i === HA,
        dA = vA ? "" : ["Also, ", "In addition, ", "", "Equally, "][DA % 4],
        aA = speakToYou(stripBrackets(uA)),
        BA = firstSentence(speakToYou(uA), 18);
      /^(make sure|ensure)( that)? (when|if|where|before|after|while)\b/i.test(BA) && !/\b(is|are|be|you)\b.*\b(is|are|be)\b/i.test(BA.split(/\b(when|if|where|before|after|while)\b/i).slice(2).join(" ")) && (BA = asSentence(firstSentence(speakToYou(uA), 60)));
      let Y = $ => dA + (vA ? $ : lowerFirst($)),
        SA = NA.indexOf(yA[DA]),
        sA = M(S("method"), vA ? 1 : W >= 3 || SA < 4 ? 2 : 4, Y(asSentence(aA)), Y(BA));
      vA || T(sA);
    });
  }
  b.training?.length && M(S("training"), 3, `Before you start, you must have completed ${joinAnd(b.training.map(midSentence))}.`);
  let y = b.emergency || [];
  [...y].sort((yA, NA) => /\b999\b/.test(NA) - /\b999\b/.test(yA) || /fire|evacuat|assembly/i.test(NA) - /fire|evacuat|assembly/i.test(yA)).forEach((yA, NA) => {
    let QA = NA === 0 ? "In an emergency, " : "",
      uA = asSentence(speakToYou(stripBrackets(yA))),
      HA = firstSentence(speakToYou(yA), 16);
    NA === 0 && (uA = uA.replace(/^(In an emergency|In the event of an emergency),?\s*/i, ""), HA = HA.replace(/^(In an emergency|In the event of an emergency),?\s*/i, ""));
    let W = dA => QA ? QA + lowerFirst(dA) : dA,
      DA = /\breport/i.test(yA) && /\b(all|every|any)\b/i.test(yA),
      vA = M(S("emergency"), NA === 0 || DA ? 1 : NA < 3 ? 2 : 3, W(uA), W(HA), NA === 0 ? "In an emergency, " + lowerFirst(HA) : null);
    vA && DA && NA && !y.slice(0, NA).some(dA => /\breport/i.test(dA) && /\b(all|every|any)\b/i.test(dA)) ? vA.keep = !0 : NA && T(vA);
  });
  let f = (b.ppe || []).filter(yA => /[☒✓✔]/.test(yA)).map(yA => clean(yA.replace(/[☒☐✓✔]/g, ""))),
    G = (b.ppe || []).filter(yA => /[☐]/.test(yA)).map(yA => clean(yA.replace(/[☒☐✓✔]/g, ""))).filter(Boolean);
  !f.length && G.length && H("ppe") >= 0 && M(S("ppe"), 3, `The PPE section lists ${joinAnd(G.slice(0, 5).map(midSentence))}${G.length > 5 ? " and more" : ""}, but none is marked as required for this task, so follow the site's own PPE rules.`, "No specific PPE is marked for this task, so follow the site's own PPE rules."), f.length && M(S("ppe"), 1, `Before you start, put on your PPE: ${joinAnd(f.map(midSentence))}.`, `Required PPE: ${joinAnd(f.map(midSentence))}.`), g.forEach((yA, NA) => {
    let QA = l.risks.filter(uA => uA.slide === NA);
    if (QA.length) {
      let uA = QA.filter(dA => (dA.nums || [])[2] >= 15).length,
        HA = NA === l.risks[0].slide,
        W = l.risks.length,
        DA = [...new Set(l.risks.map(dA => (dA.nums || [])[5]).filter(Boolean).map(riskBand))],
        vA = DA.length === 1 && l.risks.every(dA => (dA.nums || [])[5]) ? `${uA ? ", and all" : ", all"} reduced to ${DA[0]} once controls are in place` : "";
      M(NA, 1, HA ? `There are ${numberWord(W)} main things that could go wrong. Let's take them one at a time.` : `There ${QA.length === 1 ? "is one more hazard" : `are ${QA.length} more hazards`} to know about.`, HA ? `There are ${numberWord(W)} main risks to know about.` : "Here are the remaining hazards.");
    }
  });
  let Z = l.risks.map(yA => (yA.nums || [])[5]),
    D = Z.length > 1 && Z.every(Boolean) && new Set(Z.map(riskBand)).size === 1;
  l.risks.forEach((yA, NA) => {
    let QA = hazardName(yA.hazard),
      uA = plainEnglish(clean(yA.hazard.split(/\s[–-]\s/).slice(1).join(" - "))),
      [HA, W] = yA.nums || [],
      DA = 0,
      vA = 0,
      dA = DA ? ` It is rated ${riskBand(DA)} risk, ${DA} out of 25${vA ? `, reduced to ${vA} with controls` : ""}.` : "",
      aA = sortControls(yA.controls).map(GA => midSentence(plainEnglish(stripBrackets(GA))).replace(/\.$/, "").replace(/^make sure (good|adequate|enough|proper|sufficient) /i, "make sure there is $1 ")),
      BA = yA === B && l.risks.length > 1,
      Y = l.risks.length,
      SA = DA ? riskBand(DA) : "",
      sA = vA ? riskBand(vA) : "",
      $ = midSentence(QA).replace(/^(operatives?|staff|workers?|employees?|people)\s+(?=\w+ing\b)/i, ""),
      _A = $.split(/\s+(?:of|to|from|with|near|in|on|for|and|&)\s+|,\s*/)[0].trim().split(/\s+/).pop();
    /^lack\b/.test($) ? $ = "a " + $ : /\s+of\s+/.test($) && /(tion|ment|ure|use|up|ing)$/.test(_A) && ($ = "the " + $);
    let ne = /[^s]s$/.test(_A) || /,|&|\band\b/.test($.split(/\s+(?:of|to)\s+/)[0]) ? "are" : "is",
      pe = GA => GA.length ? `${GA[0]}${GA.length > 1 ? `${GA.length > 2 ? ", " : " and "}${GA.slice(1, -1).join(", ")}${GA.length > 2 ? ", and " : ""}${GA.length > 2 ? GA.at(-1) : ""}` : ""}` : "",
      re = GA => GA.length <= 2 ? GA.join(", and ") : GA.slice(0, -1).join(", ") + ", and " + GA.at(-1),
      Be = GA => DA ? `rated ${SA}${GA ? ` at ${DA} out of 25` : ""}${GA && vA && !D ? `, falling to ${vA} with controls` : ""}` : "",
      Ie = (GA, gA, FA = "") => {
        let VA = Be(gA),
          ce = re(GA);
        // spoken to the viewer, with a different way in for each hazard
        return NA === 0 ? `First, ${$}${VA ? `, ${VA}` : ""}.${FA} ${ce ? `To stay safe, ${ce}.` : ""}`.trim() : NA === Y - 1 && Y > 1 ? `And finally, ${$}${VA ? ` ${ne} ${VA}` : ""}.${FA}${ce ? ` The fix: ${ce}.` : ""}` : [() => `Next up, ${$}${VA ? ` ${ne} ${VA}` : ""}.${FA}${ce ? ` The fix: ${ce}.` : ""}`, () => `Watch out for ${$}${VA ? `, ${VA}` : ""}.${FA}${ce ? ` To stay safe, ${ce}.` : ""}`, () => `Then there's ${$}${VA ? `, ${VA}` : ""}.${FA}${ce ? ` Here's what to do: ${ce}.` : ""}`][(NA - 1) % 3]();
      };
    if (BA) {
      let GA = k ? midSentence(plainEnglish(k)).replace(/\b([A-Za-z])\.\s+(?=[a-z])/g, "$1 ").split(/\s+from\s+/)[0].replace(/[.,]$/, "") : "",
        VA = `${l.risks.filter(Ee => riskScore(Ee) === riskScore(B)).length > 1 ? NA === 0 ? `First up is ${$}, one of the biggest risks on this job` : `${capitalise($)} is one of the biggest risks on this job` : NA === 0 ? `First up is the biggest risk on this job: ${$}` : `Now for the biggest risk on this job: ${$}`}.${GA ? ` Get it wrong, and it could cause ${GA}.` : ""}`,
        ce = Ee => Ee.length ? ` To stay safe, ${re(Ee)}.` : "",
        fe = M(yA.slide, 0, VA + ce(aA), VA + ce(aA.slice(0, 3)), VA + ce(aA.slice(0, 2)));
      fe && (fe.keep = !0);
      return;
    }
    let iA = M(yA.slide, 1, Ie(aA, !0, uA ? ` ${capitalise(lowerFirst(uA)).replace(/\.$/, "")}.` : ""), Ie(aA.slice(0, 2), !0), Ie(aA.slice(0, 2), !1), Ie(aA.slice(0, 1), !1), `${capitalise($)}${aA.length ? `: ${(GA => GA.split(" ").length >= 4 && !/:\s*\w+$/.test(GA) ? GA : aA[0])(aA[0].split(/,\s+|\s+and\s+/)[0]).replace(/:\s*/, ", including ")}` : ""}.`);
    iA && (iA.group = "hazard");
  });
  let P = (b.harm || []).filter(yA => !(k && yA === k && l.risks.length > 1));
  P.length && M(S("harm"), 2, `Why does it matter? Ignore these controls, and the harm could ${k ? "also " : ""}include ${joinAnd(P.map(yA => midSentence(yA).replace(/^potential /, "")))}.`, `Ignore these controls, and the harm could ${k ? "also " : ""}include ${joinAnd(take(P, 2).map(yA => midSentence(yA).replace(/^potential /, "")))}.`), b.monitoring?.length && M(S("monitoring"), 3, "Your supervisor will check in on this work, to make sure everyone is trained and working safely. If something nearly goes wrong, tell them: near misses help stop real accidents.", "Your supervisor will check in on this work. If something nearly goes wrong, tell them.");
  let R = (b.environment || []).map(yA => {
    let NA = yA.match(/^([A-Za-z ]{3,20}):\s*(.*)$/),
      QA = NA ? NA[2] : yA,
      uA = speakToYou(QA).replace(/^providing that\s*/i, "").replace(/,?\s*(no impact|this will|potential impact|as this will).*$/i, "");
    return uA = uA.replace(/\ball equipment to be\b/i, "switch").replace(/\bshut off\b/i, "off").replace(/^you\s+/i, ""), lowerFirst(uA.replace(/\.$/, ""));
  }).filter(yA => yA.split(" ").length >= 3);
  R.length && M(S("environment"), 3, `To limit the environmental impact, ${joinAnd(R.slice(0, 4))}.`, `To limit the environmental impact, ${joinAnd(R.slice(0, 2))}.`);
  let rA = b.signoff || [],
    fA = yA => {
      let NA = rA.findIndex(QA => QA.toLowerCase().startsWith(yA));
      return NA >= 0 ? rA[NA + 1] : "";
    },
    oA = (e.text.match(/Authori[sz]ed Sign Off \(([^)]+)\)/i) || [])[1] || (e.text.match(/Authori[sz]ation Sign Off\s+([^\n]+?)\s+Signature/i) || [])[1],
    CA = fA("name of assessor") || l.assessor,
    EA = fA("review date");
  H("signoff") >= 0 && M(S("signoff"), 1, EA && /\d/.test(EA) ? `This assessment is due for review in ${EA}, or sooner if the site, the task or the people involved change.` : "This assessment is reviewed regularly, and sooner if anything changes.", EA && /\d/.test(EA) ? `The assessment is due for review in ${EA}, or sooner if anything changes.` : null), H("declaration") >= 0 && (M(S("declaration"), 1, "Last of all, you sign the employee declaration to confirm you understand these controls and your part in them.", "Last of all, you sign the declaration to confirm you understand your responsibilities."), M(S("declaration"), 3, "Take care, and look out for each other.")), g.forEach((yA, NA) => {
    Q[NA].some(QA => !QA.intro) || M(NA, 1, ...describeSlide(e.slideText?.[NA] || ""));
  });
  let RA = g.length - 1;
  n && Q[RA].push({
    p: 0,
    t: n,
    alts: [],
    closing: !0
  });
  let tA = () => wordCount(Q.flat().filter(yA => !yA.off).map(yA => yA.t).join(" ")),
    J = yA => {
      for (let NA of Q) for (let QA of NA) QA.p === yA && !QA.off && QA.alts.length && (QA.t = QA.alts.shift());
    },
    hA = yA => yA.filter(NA => !NA.off && !NA.closing && !NA.intro).length,
    wA = (yA, NA = !1) => {
      for (let QA of Q) for (let uA = QA.length - 1; uA >= 0 && tA() > r; uA--) QA[uA].p === yA && QA[uA].lead === NA && !QA[uA].closing && !QA[uA].intro && !QA[uA].keep && hA(QA) > 1 && (QA[uA].off = !0);
    },
    UA = () => {
      for (let yA of [4, 3, 2, 1]) for (; Q.flat().some(NA => NA.p === yA && !NA.off && NA.alts.length) && tA() > r;) J(yA);
    };
  for (let yA of [() => J(4), () => J(3), () => wA(4), () => wA(3), () => J(2), () => wA(2), () => J(1), () => J(1), UA, () => wA(4, !0), () => wA(3, !0), () => wA(2, !0), () => J(0)]) {
    if (tA() <= r) break;
    yA();
  }
  let TA = g.map((yA, NA) => Math.max(30, ((e.slideText?.[NA] || "").match(/[A-Za-z]{3,}/g) || []).length) * (yA.includes("method") ? 1.6 : yA.includes("legislation") || yA.includes("matrix") ? .7 : 1)),
    XA = yA => wordCount(Q[yA].filter(NA => !NA.off && !NA.closing).map(NA => NA.t).join(" ")),
    ee = Q.flat().map(yA => [yA, yA.t, yA.off]);
  for (let yA of Q.flat()) !yA.closing && !yA.intro && yA.vers && (yA.t = yA.vers.at(-1), yA.off = !yA.lead);
  for (; tA() > r;) {
    let yA = g.map((QA, uA) => uA).sort((QA, uA) => XA(uA) / TA[uA] - XA(QA) / TA[QA]),
      NA = null;
    for (let QA of yA) {
      let uA = Q[QA].filter(HA => !HA.off && !HA.closing && !HA.intro && !HA.group && !HA.keep && HA.vers && !/\b999\b/.test(HA.t));
      if (uA.length > 1) {
        NA = uA.sort((HA, W) => W.p - HA.p || Q[QA].indexOf(W) - Q[QA].indexOf(HA))[0];
        break;
      }
    }
    if (!NA) break;
    NA.off = !0;
  }
  if (tA() > r) for (let [yA, NA, QA] of ee) yA.t = NA, yA.off = QA;
  for (;;) {
    let yA = !1,
      NA = g.map((QA, uA) => uA).sort((QA, uA) => XA(QA) / TA[QA] - XA(uA) / TA[uA]);
    for (let QA of NA) {
      let uA = [];
      for (let W of Q[QA]) {
        if (W.closing || W.intro || !W.vers) continue;
        if (W.off) {
          let aA = W.vers.at(-1);
          uA.push({
            p: W.p,
            kind: 0,
            delta: wordCount(aA),
            go: () => {
              W.off = !1, W.t = aA;
            }
          });
          continue;
        }
        let DA = W.group ? Q.flat().filter(aA => aA.group === W.group && !aA.off) : [W],
          vA = DA.map(aA => {
            let BA = aA.vers.indexOf(aA.t);
            return BA > 0 ? aA.vers[BA - 1] : aA.t;
          }),
          dA = DA.reduce((aA, BA, Y) => aA + wordCount(vA[Y]) - wordCount(BA.t), 0);
        dA > 0 && uA.push({
          p: W.p,
          kind: 1,
          delta: dA,
          go: () => DA.forEach((aA, BA) => {
            aA.t = vA[BA];
          })
        });
      }
      let HA = uA.sort((W, DA) => W.p - DA.p || W.kind - DA.kind).find(W => tA() + W.delta <= r);
      if (HA) {
        HA.go(), yA = !0;
        break;
      }
    }
    if (!yA) break;
  }
  if (tA() < i) for (let yA of Q.flat().filter(NA => !NA.off && NA.t !== NA.full).sort((NA, QA) => NA.p - QA.p)) tA() - wordCount(yA.t) + wordCount(yA.full) <= r && (yA.t = yA.full);
  return tA() < i && g.forEach((yA, NA) => {
    let [QA] = describeSlide(e.slideText?.[NA] || "", Q[NA].map(uA => uA.t).join(" "));
    if (QA && tA() < i && tA() + wordCount(QA) <= r) {
      let uA = Q[NA].findIndex(HA => HA.closing);
      Q[NA].splice(uA < 0 ? Q[NA].length : uA, 0, {
        p: 3,
        t: QA,
        full: QA,
        alts: []
      });
    }
  }), Q.map(yA => yA.filter(NA => !NA.off).map(NA => NA.t).join(" "));
}
var capitalise = e => e.charAt(0).toUpperCase() + e.slice(1),
  lowerFirst = e => /^[A-Z][a-z]/.test(e) ? e.charAt(0).toLowerCase() + e.slice(1) : e,
  ADMIN_LINE = /^(prepared|assessed|assessor|reference|ref\b|kes\b|document|issue|revision|rev\b|date|start date|review date|signature|signed|name of|authori[sz]ed|approved|company|page)/i;
export function fallbackLines(e) {
  return (e.slideText || []).map(r => describeSlide(r || "")[0] || "");
}
function describeSlide(e, r = "") {
  let n = e.split(`
`).map(B => B.split(" ; ").map(clean).filter(Boolean).filter(k => !ADMIN_LINE.test(k) && !/^KES\b|RA[-\s]?\d+/i.test(k))).filter(B => B.length),
    i = r.toLowerCase(),
    l = n.filter(B => B.length === 1 && B[0].length < 60).map(B => B[0].replace(/[\[\]]/g, "")),
    g = n.flat().filter(B => B.split(" ").length >= 5).map(B => asSentence(speakToYou(stripBrackets(B)))).filter(B => !i.includes(B.toLowerCase().slice(0, 40))),
    d = l.length ? `This part covers ${joinAnd(l.slice(0, 3).map(midSentence))}.` : "",
    C = [d, ...g.slice(0, 3)].filter(Boolean).join(" "),
    b = [d, g[0]].filter(Boolean).join(" ");
  return [C || `This part of the document lists ${joinAnd(n.flat().slice(0, 4).map(midSentence))}.`, b !== C ? b : null];
}

export { speakToYou, stripBrackets, hazardName, midSentence, joinAnd, controlRank, bestHarmMatch, asSentence, lowerFirst, capitalise, riskScore };
