// Rewrites text so the voice says it the way a British site team would:
// user pronunciation fixes, acronyms read as letters (unless listed as words),
// and long numbers such as 999 or 001 read digit by digit.
var LETTER_NAMES = {
    A: "ay",
    B: "bee",
    C: "see",
    D: "dee",
    E: "ee",
    F: "eff",
    G: "gee",
    H: "aitch",
    I: "eye",
    J: "jay",
    K: "kay",
    L: "el",
    M: "em",
    N: "en",
    O: "oh",
    P: "pee",
    Q: "cue",
    R: "ar",
    S: "ess",
    T: "tee",
    U: "you",
    V: "vee",
    W: "double you",
    X: "ex",
    Y: "why",
    Z: "zed"
  },
  DIGIT_NAMES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"],
  DEFAULT_FIXES = ["999 = nine nine nine", "111 = one one one", "e.g. = for example", "i.e. = that is", "etc. = et cetera", "M.D. = Managing Director", "H&S = health and safety", "& = and"].join(`
`);
function escapeRegExp(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
export function parseFixes(e) {
  let r = [];
  for (let n of (e || "").split(`
`)) {
    let i = n.indexOf("=");
    if (i < 1) continue;
    let l = n.slice(0, i).trim(),
      g = n.slice(i + 1).trim();
    l && r.push([l, g]);
  }
  return r.sort((n, i) => i[0].length - n[0].length);
}
export function parseWordList(e) {
  return new Set((e || "").split(/[\s,]+/).map(r => r.trim().toUpperCase()).filter(Boolean));
}
var sayDigits = e => e.split("").map(r => DIGIT_NAMES[+r]).join(" "),
  spellLetters = e => e.split("").map(r => LETTER_NAMES[r] || r).join(" ");
export function prepareSpeech(e, {
  fixes: r = [],
  sayAsWords: n = new Set()
} = {}) {
  let i = " " + e + " ";
  i = i.replace(/\bCOSHH\b/gi, "cosh");
  for (let [l, g] of r) {
    let d = /^[A-Za-z0-9]/.test(l) ? "(?<![A-Za-z0-9])" : "",
      C = /[A-Za-z0-9]$/.test(l) ? "(?![A-Za-z0-9])" : "";
    i = i.replace(new RegExp(d + escapeRegExp(l) + C, "g"), ` ${g} `);
  }
  return i = i.replace(/(?<![\d.,])\d+(?![\d.,]\d)/g, l => {
    let g = +l;
    return l.length >= 2 && l[0] === "0" ? sayDigits(l) : l.length === 4 && g >= 1900 && g <= 2099 ? l : l.length >= 3 ? sayDigits(l) : l;
  }), i = i.replace(/\b([A-Z]{2,})(s?)\b/g, (l, g, d) => n.has(g) ? g.charAt(0) + g.slice(1).toLowerCase() + d : spellLetters(g) + (d ? "'s" : "")), i.replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}
export function splitForSpeech(e) {
  return (e.match(/[^.!?]+[.!?]*/g) || [e]).map(r => r.trim()).filter(Boolean);
}
export { DEFAULT_FIXES };
