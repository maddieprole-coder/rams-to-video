// Cartoon scenes of office cleaners doing the job, in a slick flat style.
//
// Each scene shows how a risk actually turns up on a commercial office site
// and the cleaner dealing with it the right way, as a short piece of acting:
// e.g. lifting a liner out of an under-desk bin by its edges, tying it, and
// carrying it by the knot, away from the legs, to the trolley sack.
//
// pickScene(text) chooses a scene for a caption (or null: keep the last one).
// drawScene(ctx, name, t, variant) draws it at t seconds into the scene.
// Everything is drawn for a 1920 x 1440 frame and is a pure function of t.

import { person, walkAt, paint, shade, limb, poseFilter, boxGrip, CARRY_Y } from "./rig.js";
import * as P from "./props.js";
import { planScene, drawPlan } from "./compose.js";

const W = 1920;
const H = 1440;
const WALL = 1060; // where the wall meets the floor (far side of the room)
const F = 1262; // where people stand
const TAU = Math.PI * 2;

// ---------- which scene for which sentence ----------

const RULES = [
  ["sharps", /\b(sharps|needles?|syringes?)\b/i],
  ["compactor", /\b(compact\w*|compress\w*|crush\w*|balers?|interlocks?|guarding)\b/i],
  ["mewp", /\b(MEWPs?|scissor lifts?|platforms?|harness\w*|guardrails?|lanyards?|overturn\w*|tipping)\b/i],
  ["ladder", /\b(ladders?|step ?ladders?|heights?|fall(s|ing)? from|working at height)\b/i],
  ["noise", /\b(noise|noisy|vibration|hearing|ear (protection|defenders)|loud)\b/i],
  ["hazwaste", /\b(hazardous waste|clinical|contaminated|segregat\w*|biohazard|bodily fluids?|sanitary)\b/i],
  ["training", /\b(train\w*|induction|toolbox talks?|competent|qualified|awareness|instruct\w*)\b/i],
  ["heater", /\b(heaters?|heating (appliances?|equipment)|radiators?|portable warmers?|convectors?)\b/i],
  ["buildup", /\b(flammable|combustible|build-?up|accumulat\w*|ignition|heating)\b/i],
  ["evacuate", /\b(evacuat\w*|alarms?|assembly point|fire exits?|exit routes?|escape routes?|fire)\b/i],
  ["eyewash", /\b(rinse|flush|wash|splash)\w*\b[^.]{0,60}\beyes?\b|\beyes?\b[^.]{0,60}\b(rinse|rinsing|flush\w*|water)\b|\beyelids?\b|contact lens\w*/i],
  ["phone", /\b(999|ambulance|emergenc\w*|first aid|call (for|the)|medical (help|advice|attention)|doctor|swallow\w*|unconscious|recovery position)\b/i],
  ["ppe", /\b(gloves?|goggles|ppe|footwear|boots|masks?|eye protection|protective|aprons?|hard ?hats?)\b/i],
  ["extraction", /\b(wet extraction|extract\w*|carpets?|upholstery|shampoo\w*)\b/i],
  ["weather", /\b(weather|visibility|low light|rain\w*|wind\w*|ice|icy)\b/i],
  ["window", /\b(glazing|windows?|glass|squeegee|extendable|poles?|reach\w*|overreach\w*)\b/i],
  ["ventilate", /\b(ventilat\w*|fumes|vapours?|fresh air)\b/i],
  ["chemical", /\b(chemicals?|COSHH|disinfect\w*|dilut\w*|bleach|substances?|data sheets?|products?|odou?r|eye irritation|irritat\w*|splash\w*|packaging|mists?|gets (on|in) (your|someone's) (skin|eyes))\b/i],
  ["electric", /\b(electr\w*|plugs?|sockets?|PAT|RCD|power|wires?|shock|frayed|damaged (cables?|leads?|flex\w*))\b/i],
  ["lifting", /\b(lift\w*|manual handling|carry\w*|heavy|loads?|mechanical aids?|trolleys?|awkward)\b/i],
  ["wetfloor", /\b(wet floors?|wet surfaces?|slip\w*|spill\w*|spilt|absorb\w*|soak\w*|mop\w*|warning signs?|signage|signs?(?! (?:the|off|here|below|out)\b))\b/i],
  ["clutter", /\b(trip\w*|clutter\w*|walkways?|housekeeping|obstruct\w*|tidy|trailing|cables?|hoses?|leads?)\b/i],
  ["injury", /\b(injur\w*|fractures?|trauma|hernias?|fatal|consequences?|harm|musculoskeletal|strains?|sprains?|back pain)\b/i],
  ["handwash", /\bwash\w* (and dry )?(your )?hands\b|hand hygiene|welfare|\bwash (it|them) off\b|\bon (someone's|your|their|the) skin\b|exposed skin/i],
  ["waste", /\b(waste|dispos\w*|rubbish|bins?|bags?|liners?|recycl\w*)\b/i],
  ["wipe", /\b(clean\w*|wip\w*|cloths?|basins?|toilets?|surfaces?|taps?|dust\w*|colour[- ]coded)\b/i],
  ["report", /\b(report\w*|supervisor|manager|near miss\w*|record\w*|defects?|accidents?|incidents?)\b/i],
  ["inspect", /\b(monitor\w*|review\w*|checks?|checked|inspect\w*|walk-?rounds?|audit\w*|supervis\w*)\b/i],
  ["thumbs", /\b(confirm\w*|understood|declaration|responsibilit\w*|sign (off|here|below|the)|signed|signature|sign-off)\b/i],
];

function match(text) {
  for (const [name, re] of RULES) if (re.test(text)) return name;
  return null;
}

/**
 * The scene for a sentence. Hazard lines look like "Noise & vibration: use
 * low-noise equipment", so the part before the colon (the hazard) decides first.
 */
export function pickScene(text) {
  if (/^This video\b/i.test(text)) return null;
  // "Before you start, put on your gloves, hard hat, lanyard and harness" is about PPE
  if (/^(before you start, )?put on your\b/i.test(text)) return "ppe";
  // "It can harm you if it gets on your skin … or swallow it" is about the
  // product, not first aid; rinsing skin is done at a sink
  if (/^it can harm you\b/i.test(text)) return "chemical";
  if (/\b(rinse|wash)\w*\b[^.]{0,40}\bskin\b|\bskin\b[^.]{0,40}\b(rinse|wash)\w*/i.test(text) && !/\beyes?\b/i.test(text)) return "handwash";
  const colon = text.indexOf(":");
  if (colon > 0 && colon < 70) {
    const hit = match(text.slice(0, colon));
    if (hit === "injury") return match(text.slice(colon + 1)) || hit;
    if (hit) return hit;
  }
  return match(text);
}

/**
 * Every scene that fits a sentence, best first (pickScene's choice, then the
 * other matches), so a video can use the next best when one has been shown.
 */
export function pickScenes(text) {
  const best = pickScene(text);
  if (!best) return [];
  const all = RULES.filter(([, re]) => re.test(text)).map(([n]) => n);
  return [best, ...all.filter((n) => n !== best)];
}

/** A scene generated from the sentence itself (see compose.js). */
export function generatedVariant(seed, text) {
  return { ...sceneVariant(seed, text), plan: planScene(text, seed) };
}

/** Which injury a sentence is about, so the injury scene shows that one. */
function injuryKind(text) {
  const t = text || "";
  if (/\b(burns?|burnt|scald\w*|hot|steam|kettles?|boiling)\b/i.test(t)) return "burn";
  if (/\b(dermatitis|irritat\w*|rash\w*|skin|chemical burns?|corrosive)\b/i.test(t)) return "rash";
  if (/\b(cuts?|lacerat\w*|knife|blades?|broken glass|sharp edges?)\b/i.test(t)) return "cut";
  if (/\b(sprain\w*|ankles?|slip\w*|trip\w*|falls?)\b/i.test(t)) return "sprain";
  return "strain";
}

/** A cloth or bin colour named in the sentence (colour-coded cleaning). */
function namedColour(text) {
  const m = /\b(red|blue|green|yellow)\b/i.exec(text || "");
  return m ? { red: "#d93a3a", blue: "#2f6fd6", green: "#2e9e57", yellow: "#f2c230" }[m[1].toLowerCase()] : null;
}

// ---------- timing helpers ----------

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const lerp = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u);

function key(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [t0, a] = keys[i - 1];
      const [t1, b] = keys[i];
      return lerp(a, b, easeInOut((t - t0) / (t1 - t0)));
    }
  }
  return keys.at(-1)[1];
}
const span = (t, a, b) => easeInOut(clamp01((t - a) / (b - a)));
const cycle = (t, from, period) => (t < from ? 0 : (t - from) % period);

// ---------- people ----------

const LOOKS = [
  { seed: 1, skin: "#f3cba9", hair: "#7a4a24", hairStyle: "ponytail", glasses: false, tabard: "#1f8a8a", top: "#eef1f4", trousers: "#2b2f3a" },
  { seed: 2, skin: "#c98e63", hair: "#2a1d16", hairStyle: "short", glasses: true, tabard: "#5a3f8f", top: "#30343f", trousers: "#2b2f3a" },
  { seed: 3, skin: "#8d5a3b", hair: "#141414", hairStyle: "curly", glasses: false, tabard: "#2a5aa8", top: "#eef1f4", trousers: "#23262e" },
  { seed: 4, skin: "#e9b48f", hair: "#c9a15a", hairStyle: "bob", glasses: true, tabard: "#1f8a8a", top: "#30343f", trousers: "#2b2f3a" },
];
const BOSS = { seed: 9, skin: "#d7a27c", hair: "#3b2a20", hairStyle: "buzz", glasses: false, tabard: "#000000", top: "#3a5068", trousers: "#262a33" };
const OFFICE = { seed: 11, skin: "#f0c8a8", hair: "#a0522d", hairStyle: "bob", glasses: false, tabard: "#000000", top: "#c75b5b", trousers: "#3a3f4b" };
const NITRILE = "#4f86e8";

// ---------- backgrounds (drawn once, then reused) ----------

function wallAndFloor(g, wall, floorTop, floorBottom, skirting = "#c9d1d8") {
  const wg = g.createLinearGradient(0, 0, 0, WALL);
  wg.addColorStop(0, shade(wall, 6));
  wg.addColorStop(1, shade(wall, -4));
  g.fillStyle = wg;
  g.fillRect(0, 0, W, WALL);
  const fg = g.createLinearGradient(0, WALL, 0, H);
  fg.addColorStop(0, floorTop);
  fg.addColorStop(1, floorBottom);
  g.fillStyle = fg;
  g.fillRect(0, WALL, W, H - WALL);
  g.fillStyle = skirting;
  g.fillRect(0, WALL - 16, W, 18);
  g.fillStyle = "rgba(20,30,50,0.10)";
  g.fillRect(0, WALL + 2, W, 10);
}

function deskFar(g, x) {
  paint(g, "#e6e0d4", () => g.roundRect(x, 880, 420, 26, 6), 3);
  for (const dx of [20, 384]) paint(g, "#98a1aa", () => g.roundRect(x + dx, 906, 16, 170, 4), 3);
  paint(g, "#2f3440", () => g.roundRect(x + 130, 720, 200, 130, 10), 3);
  g.fillStyle = "#6fa3cf";
  g.fillRect(x + 142, 732, 176, 106);
  paint(g, "#2f3440", () => g.roundRect(x + 214, 848, 32, 34, 4), 3);
}

function plantFar(g, x) {
  paint(g, "#e4dfd3", () => g.roundRect(x - 44, 980, 88, 96, 10), 3);
  for (let i = 0; i < 7; i++) paint(g, i % 2 ? "#3f8f5b" : "#56a86e", () => g.ellipse(x + (i - 3) * 20, 920 - (i % 3) * 26, 22, 60, (i - 3) * 0.25, 0, TAU), 3);
}

const BACKGROUNDS = {
  openoffice(g) {
    wallAndFloor(g, "#eef1f4", "#8593a1", "#9ba8b4");
    paint(g, "#c3e2f4", () => g.roundRect(90, 110, W - 180, 600, 8), 5);
    g.fillStyle = "#aecbdd";
    for (let i = 0; i < 12; i++) g.fillRect(130 + i * 148, 710 - 120 - ((i * 73) % 250), 104, 120 + ((i * 73) % 250));
    g.fillStyle = "rgba(255,255,255,0.35)";
    for (let i = 0; i < 4; i++) g.fillRect(200 + i * 420, 110, 60, 600);
    g.fillStyle = "#c9d1d8";
    for (let x = 90 + (W - 180) / 4; x < W - 100; x += (W - 180) / 4) g.fillRect(x - 5, 110, 10, 600);
    deskFar(g, 150);
    deskFar(g, 1350);
    plantFar(g, 960);
  },
  kitchen(g) {
    wallAndFloor(g, "#f3efe8", "#b9b2a6", "#cbc5ba");
    for (let i = 0; i < 4; i++) paint(g, "#ffffff", () => g.roundRect(1040 + i * 200, 230, 190, 230, 8), 3);
    g.fillStyle = "#dfe7ec";
    g.fillRect(1040, 470, 800, 200);
    paint(g, "#e2e6ea", () => g.roundRect(120, 320, 250, WALL - 320, 10), 3);
    paint(g, "#f5f7f8", () => g.roundRect(520, 380, 220, 150, 10), 3);
    g.fillStyle = "#f2c230";
    g.fillRect(540, 400, 80, 60);
  },
  washroom(g) {
    wallAndFloor(g, "#e8f0f4", "#b5c1ca", "#c9d3da");
    g.strokeStyle = "#d3dee5";
    g.lineWidth = 3;
    for (let y = 0; y < WALL; y += 80) g.beginPath(), g.moveTo(0, y), g.lineTo(W, y), g.stroke();
    for (let x = 0; x < W; x += 80) g.beginPath(), g.moveTo(x, 0), g.lineTo(x, WALL), g.stroke();
    for (const x of [80, 360]) {
      paint(g, "#8fb3c9", () => g.roundRect(x, 330, 240, WALL - 330, 8), 4);
      paint(g, "#d0dfe8", () => g.arc(x + 206, 700, 10, 0, TAU), 3);
    }
    paint(g, "#dbeef8", () => g.roundRect(1290, 300, 420, 380, 16), 4);
    g.fillStyle = "rgba(255,255,255,0.5)";
    g.fillRect(1330, 330, 40, 300);
  },
  corridor(g) {
    wallAndFloor(g, "#e7ebef", "#8593a1", "#9ba8b4");
    for (const x of [150, 1480]) paint(g, "rgba(190,225,240,0.95)", () => g.roundRect(x, 420, 280, WALL - 420, 6), 4);
    paint(g, "#d73a32", () => g.roundRect(455, 640, 70, 70, 10), 3);
    g.fillStyle = "#fff";
    g.fillRect(470, 655, 40, 40);
    paint(g, "#1e9b4f", () => g.roundRect(1470, 300, 300, 100, 12), 3);
    g.fillStyle = "#fff";
    g.font = "800 46px 'Segoe UI', Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("FIRE EXIT →", 1620, 352);
  },
  office(g) {
    wallAndFloor(g, "#e1e8ed", "#9aa5ad", "#adb7be");
    paint(g, "#c3e2f4", () => g.roundRect(1160, 200, 560, 380, 10), 5);
    g.fillStyle = "#c9d1d8";
    g.fillRect(1435, 200, 10, 380);
    paint(g, "#f5f7f8", () => g.roundRect(200, 330, 300, 200, 8), 3);
    g.fillStyle = "#cfd8df";
    for (let i = 0; i < 4; i++) g.fillRect(226, 360 + i * 40, 200 - i * 30, 14);
  },
  binstore(g) {
    g.fillStyle = "#c97f5d";
    g.fillRect(0, 0, W, WALL);
    g.fillStyle = "#b46e4f";
    for (let row = 0, y = 0; y < WALL; row++, y += 52) {
      g.fillRect(0, y, W, 5);
      for (let x = row % 2 ? -64 : 0; x < W; x += 128) g.fillRect(x, y, 5, 52);
    }
    const fg = g.createLinearGradient(0, WALL, 0, H);
    fg.addColorStop(0, "#9c9a94");
    fg.addColorStop(1, "#b3b1ab");
    g.fillStyle = fg;
    g.fillRect(0, WALL, W, H - WALL);
    g.fillStyle = "rgba(20,30,50,0.12)";
    g.fillRect(0, WALL, W, 12);
  },
  cupboard(g) {
    wallAndFloor(g, "#e9ecef", "#a3abb2", "#b6bdc3");
    for (const y of [380, 620, 860]) paint(g, "#c7ced5", () => g.roundRect(160, y, 760, 22, 4), 3);
    const items = [
      [210, 380, "#2f6fd6"],
      [300, 380, "#2f6fd6"],
      [420, 380, "#f2c230"],
      [560, 380, "#d6332f"],
      [700, 380, "#2e9e57"],
      [230, 620, "#ffffff"],
      [380, 620, "#ffffff"],
      [560, 620, "#8fc6e8"],
      [720, 620, "#8fc6e8"],
    ];
    for (const [x, y, c] of items) paint(g, c, () => g.roundRect(x, y - 110, 80, 110, 10), 3);
    paint(g, "#ffffff", () => g.roundRect(1150, 300, 420, 300, 8), 3);
    g.fillStyle = "#d6332f";
    g.fillRect(1150, 300, 420, 60);
    g.fillStyle = "#fff";
    g.font = "800 40px 'Segoe UI', Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("COSHH", 1360, 332);
    g.fillStyle = "#cfd8df";
    for (let i = 0; i < 5; i++) g.fillRect(1180, 390 + i * 40, 340 - i * 40, 14);
  },
};

const bgCache = new Map();
function background(name) {
  if (!bgCache.has(name)) {
    const c = new OffscreenCanvas(W, H);
    BACKGROUNDS[name](c.getContext("2d"));
    bgCache.set(name, c);
  }
  return bgCache.get(name);
}

// ---------- furniture at the people's depth ----------

function worktop(ctx, x0, top = 930) {
  P.shadow(ctx, x0 + 400, F, 900, 0.12);
  paint(ctx, "#ffffff", () => ctx.roundRect(x0, top + 20, 1000, F - top - 20, 6), 3);
  for (let x = x0 + 30; x < x0 + 900; x += 220) paint(ctx, "#eef1f4", () => ctx.roundRect(x, top + 50, 190, F - top - 70, 6), 2);
  paint(ctx, "#5d6673", () => ctx.roundRect(x0 - 10, top, 1020, 26, 6), 3);
}

function vanity(ctx, x0, top = 930) {
  P.shadow(ctx, x0 + 300, F, 700, 0.12);
  paint(ctx, "#d9dee3", () => ctx.roundRect(x0, top + 22, 800, F - top - 22, 6), 3);
  paint(ctx, "#f4f6f8", () => ctx.roundRect(x0 - 10, top, 820, 28, 10), 3);
  paint(ctx, "#ffffff", () => ctx.ellipse(x0 + 190, top + 6, 120, 24, 0, 0, TAU), 3);
  ctx.fillStyle = "#e3edf3";
  ctx.beginPath();
  ctx.ellipse(x0 + 190, top + 8, 100, 16, 0, 0, TAU);
  ctx.fill();
  limb(ctx, [[x0 + 190, top - 4], [x0 + 190, top - 70], [x0 + 150, top - 70]], 12, "#b9c2c8");
  return [x0 + 150, top - 64];
}

function cleanersTrolley(ctx, x, sack = 0.4) {
  P.shadow(ctx, x, F, 360, 0.15);
  paint(ctx, "#f2c230", () => ctx.roundRect(x - 170, F - 60, 340, 30, 8), 3);
  for (const dx of [-140, 140]) paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, F - 16, 16, 0, TAU), 3);
  limb(ctx, [[x - 160, F - 50], [x - 160, F - 360]], 12, "#5d6673");
  paint(ctx, "#2f3440", () => ctx.roundRect(x - 20, F - 360 + (1 - sack) * 60, 190, 320 - (1 - sack) * 60, 30), 3);
  limb(ctx, [[x - 30, F - 360], [x + 180, F - 360]], 12, "#5d6673");
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 150, F - 160, 110, 100, 10), 3);
  paint(ctx, "#2f6fd6", () => ctx.roundRect(x - 140, F - 230, 40, 70, 8), 3);
  paint(ctx, "#2e9e57", () => ctx.roundRect(x - 92, F - 220, 40, 60, 8), 3);
}

// ---------- injuries (used by the injury scene) ----------

function kettle(ctx, x, y, t, steam = 1) {
  P.shadow(ctx, x, y, 130, 0.14);
  paint(ctx, "#d7dde2", () => ctx.roundRect(x - 50, y - 120, 100, 118, 26), 3);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(x - 48, y - 14, 96, 14, 5), 2);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(x + 42, y - 104, 26, 70, 12), 3);
  paint(ctx, "#c3cad0", () => {
    ctx.moveTo(x - 44, y - 90);
    ctx.lineTo(x - 82, y - 116);
    ctx.lineTo(x - 76, y - 124);
    ctx.lineTo(x - 40, y - 104);
    ctx.closePath();
  }, 3);
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.7 + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.85 * (1 - p) * steam})`;
    ctx.lineWidth = 9 - 5 * p;
    ctx.lineCap = "round";
    ctx.beginPath();
    const sx = x - 82 - p * 20;
    const sy = y - 126 - p * 150;
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx - 24, sy - 30, sx + 4, sy - 60);
    ctx.stroke();
  }
}

function water(ctx, spout, y, t) {
  const g = ctx.createLinearGradient(0, spout[1], 0, y);
  g.addColorStop(0, "rgba(150,205,240,0.95)");
  g.addColorStop(1, "rgba(150,205,240,0.6)");
  ctx.fillStyle = g;
  ctx.fillRect(spout[0] - 7, spout[1], 14, y - spout[1]);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.8 + i / 3) % 1;
    ctx.fillRect(spout[0] - 3, spout[1] + p * (y - spout[1]), 3, 14);
  }
  for (const dx of [-26, 22]) {
    ctx.fillStyle = "rgba(150,205,240,0.8)";
    ctx.beginPath();
    ctx.arc(spout[0] + dx + 6 * Math.sin(t * 9 + dx), y + 8 + 6 * Math.abs(Math.sin(t * 7 + dx)), 5, 0, TAU);
    ctx.fill();
  }
}

function firstAider(ctx, t, v, from, toX, look, opts = {}) {
  const w = walkAt(Math.max(0, t - from), { x0: 0, speed: 200 });
  const start = toX + 620;
  const x = Math.max(toX, start - w.x);
  person(ctx, {
    x,
    y: F + 24,
    look,
    t: t + 1,
    walk: x > toX && t > from ? w.walk : null,
    walkDir: -1,
    face: x > toX ? -0.5 : undefined,
    mood: "worried",
    handR: [x + 70, 1000],
    grip: [false, true],
    fingers: { R: "grip", L: "open" },
    hold: (c, h) => P.firstAidKit(c, h.R[0], h.R[1]),
    ...opts,
  });
}

const INJURIES = {
  burn(ctx, t, v) {
    worktop(ctx, 980);
    kettle(ctx, 1110, 930, t);
    paint(ctx, "#8d98a2", () => ctx.roundRect(1430, 930, 220, 14, 6), 2);
    limb(ctx, [[1600, 932], [1600, 800], [1560, 800], [1548, 818]], 13, "#b9c2c8");
    const spout = [1548, 822];
    const recoil = span(t, 0.55, 0.8);
    const toSink = span(t, 2.0, 3.0);
    const x = lerp(880, 1400, toSink);
    const cooling = t > 3.0;
    const armAt = cooling ? [spout[0], 905] : t < 0.55 ? [1040 + 10 * Math.sin(t * 6), 900] : lerp([1040, 900], [x + 40, 905], recoil);
    if (cooling) water(ctx, spout, 905, t);
    person(ctx, {
      x,
      y: F,
      look: v.look,
      t,
      walk: t > 2.0 && t < 3.0 ? walkAt(t - 2.0, { x0: 0, speed: 520 }).walk : null,
      walkDir: 1,
      face: t > 2.0 && t < 3.0 ? 0.5 : undefined,
      mood: t > 0.55 && t < 4 ? "o" : "worried",
      lookAt: t < 0.55 ? [1110, 840] : cooling ? [spout[0], 900] : armAt,
      handR: armAt,
      handL: t > 0.7 && !cooling ? [armAt[0] - 70, armAt[1] + 20] : cooling ? [x - 20, 1000] : null,
      fingers: { R: cooling ? "open" : "grip", L: "open" },
      injury: { arm: "R", kind: "burn", amt: span(t, 0.6, 1.6) },
      hold: (c, h) => {
        if (t < 0.55) P.cloth(c, h.R[0], h.R[1], v.colour || "#2f6fd6");
      },
    });
    if (cooling) {
      water(ctx, [spout[0], 905], 935, t);
      P.bubble(ctx, 1560, 560, "20 MIN", P.pop(t, 3.4), 200);
    }
    if (t > 1.2) {
      const w = walkAt(t - 1.2, { x0: 0, speed: 200 });
      const cx = Math.min(1080, 200 + w.x);
      person(ctx, {
        x: cx,
        y: F + 24,
        look: v.look2,
        t: t + 1,
        walk: cx < 1080 ? w.walk : null,
        walkDir: 1,
        face: cx < 1080 ? 0.5 : undefined,
        mood: "worried",
        talk: t > 3.4,
        lookAt: [x, 760],
        handR: t > 3.2 ? [cx + 140, 930] : null,
        fingers: { R: t > 3.2 ? "point" : "open", L: "open" },
      });
    }
  },

  cut(ctx, t, v) {
    P.deskBin(ctx, 1100, F + 4);
    ctx.fillStyle = "rgba(200,230,245,0.9)";
    ctx.strokeStyle = "#7fa6bd";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1080, F - 150);
    ctx.lineTo(1100, F - 196);
    ctx.lineTo(1116, F - 150);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const reach = span(t, 0.1, 0.5) * (1 - span(t, 0.6, 0.85));
    const dressed = t > 3.8;
    person(ctx, {
      x: 900,
      y: F,
      look: v.look,
      t,
      crouch: 0.35 * reach + 0.1,
      mood: t > 0.6 && t < 3.8 ? "o" : "worried",
      lookAt: t < 0.6 ? [1100, F - 160] : [960, 960],
      rolled: "R",
      handR: t < 0.85 ? lerp([980, 1010], [1090, F - 170], reach) : [990, 940],
      handL: t > 0.9 && t < 3.6 ? [960, 935] : t >= 3.6 ? [830, 1000] : null,
      fingers: "open",
      injury: { arm: "R", kind: "cut", amt: span(t, 0.6, 1.2), dressed },
    });
    firstAider(ctx, t, v, 1.4, 1240, v.look2, {
      handL: t > 3.0 && t < 3.9 ? [1010, 930] : null,
      lookAt: [990, 940],
    });
    P.tick(ctx, 1240, 560, P.pop(t, 4.2));
  },

  rash(ctx, t, v) {
    const spout = vanity(ctx, 1200);
    const rinse = t > 2.6 && t < 4.6;
    const gloves = t > 4.9;
    const x = lerp(900, 1240, span(t, 1.9, 2.6));
    person(ctx, {
      x,
      y: F,
      look: v.look,
      t,
      walk: t > 1.9 && t < 2.6 ? walkAt(t - 1.9, { x0: 0, speed: 480 }).walk : null,
      walkDir: 1,
      mood: t > 1.0 && t < 4.6 ? "worried" : "smile",
      lookAt: rinse ? [spout[0], 940] : t < 1.0 ? [1150, 860] : [x + 30, 920],
      rolled: "both",
      gloves: gloves ? NITRILE : null,
      handR: t < 1.0 ? [x + 90, 860] : rinse ? [spout[0] + 10, 920] : gloves ? null : [x + 50, 930],
      handL: t > 1.0 && t < 1.9 ? [x + 40 + 12 * Math.sin(t * 16), 945] : rinse ? [spout[0] - 50, 935] : null,
      fingers: { R: t < 1.0 ? "grip" : "open", L: "open" },
      injury: { arm: "R", kind: "rash", amt: span(t, 0.7, 1.6) * (1 - 0.6 * span(t, 3.0, 4.6)) },
      hold: (c, h) => {
        if (t < 1.0) {
          P.sprayBottle(c, h.R[0], h.R[1] - 10, 0.3, v.colour || "#2f6fd6", 0.9);
          P.mist(c, h.R[0] + 40, h.R[1] - 40, 1, t, 0.7);
        }
      },
    });
    if (rinse) water(ctx, spout, 935, t);
    P.tick(ctx, 1500, 560, P.pop(t, 5.1));
  },

  sprain(ctx, t, v) {
    P.wetPatch(ctx, 820, F + 10, 420, 1);
    P.wetFloorSign(ctx, 420, F + 10, 1);
    person(ctx, {
      x: 820,
      y: F,
      look: v.look,
      t,
      sit: true,
      mood: "worried",
      tilt: 0.05,
      lookAt: [940, 1220],
      handL: [880, 1150],
      handR: t > 3.4 ? [960, 1210] : [990, 1200],
      fingers: "open",
      injury: { ankle: "R", amt: span(t, 0.3, 1.2) },
      hold: (c, h) => {
        if (t > 3.4) paint(c, "#7fc3f0", () => c.roundRect(h.R[0] - 30, h.R[1] - 26, 60, 40, 10), 3);
      },
    });
    firstAider(ctx, t, v, 0.8, 1200, v.look2, { crouch: span(t, 2.4, 3.0) * 0.6, handL: t > 3.0 && t < 3.5 ? [990, 1150] : null, lookAt: [960, 1220] });
  },

  strain(ctx, t, v) {
    P.cardboardBox(ctx, 1080, F + 10, 200, 150);
    const wince = 0.06 * Math.sin(t * 2.2);
    person(ctx, {
      x: 880,
      y: F,
      look: v.look,
      t,
      crouch: 0.15,
      lean: -0.25 + wince,
      mood: "worried",
      lookAt: [700, 700],
      handL: [800, 990],
      handR: [972, 1035],
      fingers: "open",
      fist: false,
      injury: { back: "R", amt: span(t, 0.2, 1.0) },
    });
    if (t > 1.2) {
      const w = walkAt(Math.max(0, t - 1.2), { x0: 0, speed: 180 });
      const x = Math.max(1560, 2040 - w.x);
      P.trolley(ctx, x - 230, F + 24);
      person(ctx, { x, y: F + 24, look: v.look2, t, walk: x > 1560 ? w.walk : null, walkDir: -1, face: -0.5, lookAt: [880, 760], mood: "smile", talk: x <= 1560, handL: [x - 100, 960], grip: [true, false], fingers: { L: "grip", R: "open" } });
    }
  },
};

// ---------- the scenes ----------

const SCENES = {
  briefing: {
    bg: "openoffice",
    draw(ctx, t, v) {
      const turn = Math.floor(t / 3) % 2;
      person(ctx, {
        x: 760,
        y: F,
        look: v.look,
        t,
        lookAt: [1160, 720],
        talk: turn === 1,
        tilt: turn ? 0 : 0.05 * Math.sin(t * 3),
        fingers: turn === 1 ? { R: "open", L: "open" } : "open",
      });
      const nod = turn === 1 ? 0.05 * Math.sin(t * 3.4) : 0;
      person(ctx, {
        x: 1160,
        y: F,
        look: BOSS,
        t: t + 0.7,
        tabard: false,
        lookAt: [760, 720],
        talk: turn === 0,
        tilt: nod,
        // explains with open hands while talking, listens with them at rest
        handL: turn === 0 ? [1075 - 25 * Math.max(0, Math.sin(t * 2.2)), 950 - 50 * Math.max(0, Math.sin(t * 2.2))] : null,
        handR: turn === 0 ? [1240, 990 - 25 * Math.max(0, Math.sin(t * 2.2 + 1.4))] : null,
        fingers: "open",
      });
    },
  },

  wetfloor: {
    bg: "washroom",
    draw(ctx, t, v) {
      P.mopBucket(ctx, 520, F);
      const placed = t > 1.1;
      const walk = walkAt(Math.max(0, t - 1.2), { x0: 0, speed: 170 });
      const x = t < 1.2 ? 1230 : Math.max(900, 1230 - walk.x);
      const walking = t > 1.2 && x > 900;
      const mopping = t > 2.9;
      const ph = mopping ? Math.sin((t - 2.9) * 2.6) : 0;
      const head = mopping ? [1060 + 170 * ph, F - 4] : [700, F - 4];
      const topPt = mopping ? [head[0] - 170 - 30 * ph, 850] : [760, 860];
      const grab = span(t, 2.5, 2.9);
      P.wetPatch(ctx, 1060, F + 6, 520, mopping ? Math.min(1, (t - 2.9) / 1.5) : 0);
      if (placed) P.wetFloorSign(ctx, 1420, F + 8, span(t, 0.6, 1.1));
      if (!mopping) P.mop(ctx, topPt, head);
      const along = (u) => [topPt[0] + (head[0] - topPt[0]) * u, topPt[1] + (head[1] - topPt[1]) * u];
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        walk: walking ? walk.walk : null,
        face: walking ? -0.5 : undefined,
        lookAt: mopping ? head : t < 1.1 ? [1420, 1100] : [700, 1000],
        crouch: t < 1.1 ? span(t, 0.3, 0.8) * 0.4 * (1 - span(t, 0.8, 1.1)) : 0,
        lean: mopping ? 0.4 * ph : 0,
        gloves: NITRILE,
        grip: mopping || grab > 0.5,
        fingers: mopping || grab > 0.5 ? "grip" : "open",
        handR: t < 1.1 ? [key(t, [[0, 1330], [0.9, 1410]]), key(t, [[0, 960], [0.8, 940], [1.1, 960]])] : mopping ? along(0.12) : grab > 0 ? lerp([960, 1000], along(0.12), grab) : null,
        handL: mopping ? along(0.42) : grab > 0 ? lerp([840, 1010], along(0.42), grab) : null,
        hold: (c, h) => {
          if (!placed) P.wetFloorSign(c, h.R[0] + 10, h.R[1] + 330, 0);
          if (mopping) P.mop(c, topPt, head);
        },
      });
    },
  },

  clutter: {
    bg: "openoffice",
    draw(ctx, t, v) {
      P.vacuum(ctx, 1420, F - 20);
      const lift = span(t, 1.3, 1.9) * (1 - span(t, 2.6, 3.0));
      const tidy = span(t, 1.9, 2.8);
      const mid = (x) => [x, lerp(F - 6, WALL + 22, tidy) - lift * 120];
      P.mainsLead(ctx, 380, 990, [mid(780), mid(980), [1250, lerp(F - 8, WALL + 30, tidy)]], [1350, F - 90], { floorY: lerp(F - 10, WALL + 20, tidy) });
      P.hazardBadge(ctx, 980, 980, P.pop(t, 0.3) * (1 - span(t, 2.6, 2.9)));
      P.tick(ctx, 1500, 620, P.pop(t, 3.1));
      const holdingLead = t > 1.0 && t < 3.0;
      person(ctx, {
        x: 880,
        y: F,
        look: v.look,
        t,
        lookAt: t < 3 ? mid(880) : [1700, 900],
        mood: t < 1.3 ? "worried" : "smile",
        crouch: span(t, 0.9, 1.4) * (1 - span(t, 2.7, 3.2)) * 0.9,
        handL: holdingLead ? mid(780) : null,
        handR: holdingLead ? mid(980) : null,
        grip: holdingLead,
        fingers: holdingLead ? "grip" : "open",
      });
      if (t > 3.2) {
        const w = walkAt(t, { x0: 0, t0: 3.2, speed: 190 });
        person(ctx, { x: 1900 - w.x, y: F + 60, s: 1.04, look: OFFICE, t, walk: w.walk, face: -0.6, tabard: false });
      }
    },
  },

  ppe: {
    bg: "cupboard",
    draw(ctx, t, v) {
      const gL = t > 0.9;
      const gR = t > 2.3;
      const goggles = t > 3.6;
      const x = 960;
      let handL = null;
      let handR = null;
      if (t < 1.4) {
        handL = [905, 930];
        handR = [key(t, [[0.2, 930], [0.6, 905], [1.0, 880]]), key(t, [[0.2, 930], [0.6, 920], [1.0, 975]])];
      } else if (t < 2.8) {
        handR = [1015, 930];
        handL = [key(t, [[1.6, 990], [2.0, 1015], [2.4, 1040]]), key(t, [[1.6, 930], [2.0, 920], [2.4, 975]])];
      } else if (t < 4.2) {
        const up = span(t, 2.9, 3.4) * (1 - span(t, 3.8, 4.2));
        handL = lerp([890, 1000], [890, 700], up);
        handR = lerp([1030, 1000], [1030, 700], up);
      } else {
        handL = [880, 900];
        handR = [1040, 900 + 6 * Math.sin(t * 3)];
      }
      person(ctx, {
        x,
        y: F,
        s: 1.08,
        look: v.look,
        t,
        lookAt: t < 2.8 ? [960, 960] : [960, 800],
        mood: t > 4.2 ? "happy" : "smile",
        gloves: [gL ? NITRILE : null, gR ? NITRILE : null],
        goggles,
        handL,
        handR,
        fingers: t > 4.2 ? { L: "open", R: "thumbsUp" } : "open",
      });
      P.tick(ctx, 1380, 560, P.pop(t, 1.0));
      P.tick(ctx, 1500, 720, P.pop(t, 2.4));
      P.tick(ctx, 1380, 880, P.pop(t, 3.7));
    },
  },

  chemical: {
    bg: "kitchen",
    draw(ctx, t, v) {
      worktop(ctx, 1150);
      const x = 1030;
      const reading = t < 1.8;
      const pouring = t >= 1.8 && t < 3.4;
      const working = t >= 3.4;
      const c = v.colour || "#2f6fd6";
      const w = cycle(t, 3.4, 3.4);
      const spraying = working && w < 0.7;
      const wipeX = 1260 + 90 * Math.sin((w - 0.7) * 3);
      let handL;
      let handR;
      if (reading) {
        handR = [1090, 830];
        handL = [970, 980];
      } else if (pouring) {
        handR = [key(t, [[1.8, 1120], [2.2, 1220]]), key(t, [[1.8, 830], [2.2, 820]])];
        handL = [1150, 920];
      } else if (spraying) {
        handR = [1150, 850];
        handL = [1230, 900];
      } else {
        handR = [1120, 940];
        handL = [wipeX, 922];
      }
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        goggles: true,
        gloves: NITRILE,
        lean: reading ? 0 : 0.35,
        face: 0.45,
        lookAt: reading ? [1100, 800] : pouring ? [1230, 880] : spraying ? [1230, 880] : [wipeX, 930],
        handL,
        handR,
        grip: true,
        fingers: spraying ? { R: "point", L: "grip" } : "grip",
        hold: (ctx2, h) => {
          if (reading) P.concentrate(ctx2, h.R[0] + 10, h.R[1] - 30, 0);
          if (pouring) {
            const tilt = span(t, 2.1, 2.5) * 1.6 * (1 - span(t, 3.0, 3.3));
            P.concentrate(ctx2, h.R[0], h.R[1] - 30, tilt);
            if (tilt > 1.2) {
              ctx2.strokeStyle = "rgba(120,190,240,0.9)";
              ctx2.lineWidth = 8;
              ctx2.beginPath();
              ctx2.moveTo(h.R[0] + 70, h.R[1] - 20);
              ctx2.lineTo(1250, 860);
              ctx2.stroke();
            }
          } else if (!reading) P.concentrate(ctx2, 1500, 920, 0);
          if (!working) P.sprayBottle(ctx2, 1250, 840, 0, c);
          else if (spraying) {
            P.sprayBottle(ctx2, h.R[0], h.R[1] - 20, 0.3, c, 0.9);
            P.mist(ctx2, h.R[0] + 40, h.R[1] - 40, 1, t, 0.5);
          } else P.sprayBottle(ctx2, 1560, 840, 0, c);
          if (working) P.cloth(ctx2, h.L[0] + 4, h.L[1] + 6, c, 0.1);
          if (working && !spraying) P.sparkle(ctx2, wipeX - 120, 900, t, 1);
        },
      });
    },
  },

  evacuate: {
    bg: "corridor",
    draw(ctx, t, v) {
      const flash = Math.floor(t * 2.5) % 2 === 0;
      paint(ctx, flash ? "#ff4b3e" : "#a8322b", () => ctx.roundRect(1080, 440, 70, 46, 12), 3);
      if (flash) P.noiseLines(ctx, 1150, 462, t, 1);
      P.vacuum(ctx, 620, F - 20);
      P.mainsLead(ctx, 260, 1000, [[400, F - 6]], [540, F - 110], { floorY: F - 10 });
      const start = 0.9;
      const lead = walkAt(t, { x0: 0, t0: start, speed: 180 });
      const wrap = (d) => ((d % 2400) + 2400) % 2400;
      const x1 = 760 + lead.x > 1700 ? wrap(760 + lead.x - 1700) - 700 : 760 + lead.x;
      person(ctx, { x: x1, y: F, look: v.look, t, walk: t > start ? lead.walk : null, face: t > start ? 0.55 : undefined, lookAt: t < start ? [1110, 460] : null, mood: t < start ? "o" : "flat", fingers: "open" });
      const x2 = x1 - 360;
      person(ctx, { x: x2, y: F + 30, s: 0.97, look: v.look2, t: t + 1, walk: t > start ? lead.walk + 0.3 : null, face: 0.55, mood: "flat", fingers: "open" });
    },
  },

  phone: {
    bg: "corridor",
    draw(ctx, t, v) {
      P.wetPatch(ctx, 900, F + 10, 420, 1);
      person(ctx, { x: 790, y: F, look: v.look2, t, sit: true, mood: "worried", tilt: 0.05, lookAt: [1100, 760], handL: [700, 1200], handR: [900, 1240], fingers: "open" });
      const toChest = span(t, 0.7, 1.3);
      const toEar = span(t, 2.1, 2.7);
      const mixP = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const tap = t > 1.4 && t < 2.0 ? Math.max(0, Math.sin((t - 1.4) * TAU * 3)) * 6 : 0;
      person(ctx, {
        x: 1090,
        y: F,
        look: v.look,
        t,
        crouch: 0.45,
        talk: t > 2.8,
        mood: t > 2.8 ? "flat" : "worried",
        lookAt: t > 1.2 && t < 2.2 ? [1130, 1000] : [820, 1000],
        tilt: -0.08 * toEar,
        handL: [850, 1040],
        grip: [false, true],
        fingers: { R: "grip", L: "open" },
        handR: (A) => {
          const pocket = [A.hipR[0] + 4, A.hipR[1] - 6];
          const front = [A.chest[0] + 50, A.chest[1] + 75 + tap];
          const ear = [A.earR[0] + 6, A.earR[1] + 14];
          return toEar > 0 ? mixP(front, ear, toEar) : mixP(pocket, front, toChest);
        },
        hold: (c, h) => {
          if (t < 0.7) return;
          const ang = 0.1 * (1 - toEar) + 0.35 * toEar;
          P.phone(c, h.R[0] + 6, h.R[1] - 22 + toEar * 4, ang);
        },
      });
      P.bubble(ctx, 1380, 600, "999", P.pop(t, 1.0), 220);
    },
  },

  sharps: {
    bg: "washroom",
    draw(ctx, t, v) {
      P.deskBin(ctx, 700, F + 4);
      P.sharpsBox(ctx, 1380, F);
      const picked = t > 3.0 && t < 4.1;
      const inBox = t >= 4.1;
      const jaws = key(t, [[2.0, [1060, 1100]], [2.8, [800, F - 14]], [3.1, [800, F - 14]], [3.8, [1380, 1080]], [4.3, [1300, 1060]]]);
      if (!picked && !inBox) P.needle(ctx, 800, F - 10, 0.2);
      P.hazardBadge(ctx, 800, 1110, P.pop(t, 1.0) * (1 - span(t, 3.0, 3.3)));
      P.tick(ctx, 1500, 700, P.pop(t, 4.3));
      const flinch = span(t, 0.9, 1.1) * (1 - span(t, 1.4, 1.9));
      person(ctx, {
        x: 950,
        y: F,
        look: v.look,
        t,
        gloves: NITRILE,
        crouch: t < 2 ? 0.7 * (1 - flinch * 0.6) * (1 - span(t, 1.5, 2.0)) : 0.3 * span(t, 2.2, 2.8) * (1 - span(t, 3.3, 3.8)),
        mood: t > 0.9 && t < 2.4 ? "o" : "smile",
        lookAt: t < 4.2 ? [800, F - 10] : [1300, 900],
        talk: t > 4.6,
        handL: t < 2 ? [key(t, [[0, 780], [0.9, 760], [1.1, 860]]), key(t, [[0, 1060], [0.9, 1070], [1.1, 980]])] : null,
        handR: t > 2.0 ? [1060, 1000] : null,
        grip: [false, t > 2.0],
        fingers: { R: t > 2.0 ? "grip" : "open", L: "open" },
        hold: (c, h) => {
          if (t > 2.0) {
            P.litterPicker(c, h.R, jaws);
            if (picked) P.needle(c, jaws[0], jaws[1] + 10, 0.4, 0.9);
          }
        },
      });
    },
  },

  lifting: {
    bg: "openoffice",
    draw(ctx, t, v) {
      const T = 8.4;
      const n = Math.floor(t / T);
      const u = t % T;
      const TX = 1330;
      const onTrolley = Math.min(3, n + (u >= 5.2 ? 1 : 0));
      const left = Math.max(0, 3 - n);
      for (let i = 1; i < left; i++) P.cardboardBox(ctx, 640 - 230 * i, F + 6);
      let x = 640;
      let walking = null;
      let face;
      if (u > 2.4 && u < 4.6) (x = lerp(640, TX, span(u, 2.4, 4.6))), (walking = (u - 2.4) * 1.3), (face = 0.55);
      else if (u >= 4.6 && u < 5.4) x = TX;
      else if (u >= 5.4 && u < 7.6) (x = lerp(TX, 640, span(u, 5.4, 7.6))), (walking = (u - 5.4) * 1.3), (face = -0.55);
      const crouch = Math.max(span(u, 0.5, 1.2) * (1 - span(u, 1.4, 2.3)), span(u, 4.6, 5.0) * (1 - span(u, 5.2, 5.5)) * 0.6);
      const carrying = left > 0 && u > 1.2 && u < 5.2;
      const startY = F + 6;
      const slot = F - 58 - Math.min(2, n) * 140;
      const by = u < 2.3 ? lerp(startY, CARRY_Y, span(u, 1.4, 2.3)) : u < 4.6 ? CARRY_Y : lerp(CARRY_Y, slot, span(u, 4.6, 5.1));
      const bx = x;
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        walk: walking,
        walkDir: face > 0 ? 1 : -1,
        face,
        crouch,
        lookAt: u < 1.4 ? [640, 1100] : u < 5.2 ? [TX, 1000] : [640, 1000],
        handL: u < 1.3 && u > 0.5 ? lerp([x - 100, 1010], boxGrip(640, startY, 180, 140).handL, span(u, 0.5, 1.1)) : null,
        handR: u < 1.3 && u > 0.5 ? lerp([x + 100, 1010], boxGrip(640, startY, 180, 140).handR, span(u, 0.5, 1.1)) : null,
        fingers: "open",
        ...(carrying ? boxGrip(bx, by, 180, 140) : {}),
        hold: (c) => {
          if (carrying) P.cardboardBox(c, bx, by, 180, 140);
          else if (left > 0 && u <= 1.2) P.cardboardBox(c, 640, F + 6, 180, 140);
        },
      });
      P.trolley(ctx, 1400, F, true);
      for (let i = 0; i < onTrolley; i++) P.cardboardBox(ctx, TX, F - 58 - i * 140, 180, 140);
      P.tick(ctx, 1560, 620, P.pop(u, 5.3));
    },
  },

  electric: {
    bg: "openoffice",
    draw(ctx, t, v) {
      P.socket(ctx, 420, 990, true);
      P.vacuum(ctx, 1380, F - 10);
      const found = t > 2.4;
      const L = [860, 1015];
      const R = [1040, 1020];
      P.cable(ctx, [[1310, F - 90], [1260, F - 10], [1160, F - 20], R, L, [800, 1040], [700, F - 10], [600, F - 14]]);
      P.plugOnFloor(ctx, 590, F - 10);
      const tagged = t > 4.0;
      if (tagged) P.doNotUseTag(ctx, 1470, 920, 1, 0.08 * Math.sin(t * 3) * Math.exp(-(t - 4)));
      P.tick(ctx, 1560, 600, P.pop(t, 4.4));
      person(ctx, {
        x: 950,
        y: F,
        look: v.look,
        t,
        crouch: 0.3,
        mood: found && t < 4 ? "worried" : "smile",
        lookAt: t < 3.4 ? [lerp(L[0], R[0], (t * 0.9) % 1), 960] : [1470, 920],
        handL: t < 3.4 ? [L[0] + 10 * Math.sin(t * 5), L[1]] : null,
        handR: t < 3.4 ? R : [key(t, [[3.4, 1100], [3.9, 1300]]), key(t, [[3.4, 960], [3.9, 900]])],
        grip: t < 3.4,
        fingers: t < 3.4 ? "grip" : "open",
        hold: (c, h) => {
          if (t < 3.4) P.cable(c, [[h.R[0], h.R[1] + 6], [(h.L[0] + h.R[0]) / 2, Math.max(h.L[1], h.R[1]) + 26], [h.L[0], h.L[1] + 6]]);
          const mx = (h.L[0] + h.R[0]) / 2;
          const my = Math.max(h.L[1], h.R[1]) + 20;
          if (!found && t < 3.4) {
            const u = (t * 0.9) % 1;
            c.fillStyle = "rgba(255,255,255,0.85)";
            c.beginPath();
            c.arc(lerp(h.R[0], h.L[0], u), lerp(h.R[1], h.L[1], u) + 6 + 20 * Math.sin(u * Math.PI), 6, 0, TAU);
            c.fill();
          } else if (t < 3.4) {
            c.fillStyle = "#c46a2b";
            c.fillRect(mx - 16, my - 6, 30, 5);
            c.fillStyle = "#2f6fd6";
            c.fillRect(mx - 12, my + 1, 26, 5);
          }
          if (t > 3.4 && !tagged) P.doNotUseTag(c, h.R[0], h.R[1] - 10, 0.9);
        },
      });
      if (found) P.hazardBadge(ctx, 1180, 760, P.pop(t, 2.5) * (1 - span(t, 3.4, 3.7)));
    },
  },

  ladder: {
    bg: "openoffice",
    zoom: 1.14,
    draw(ctx, t, v) {
      const steps = P.stepLadder(ctx, 1020, F, 430);
      const climb = Math.min(3, Math.floor(span(t, 0.2, 1.8) * 3.999));
      const feet = climb === 0 ? F : steps[climb - 1] + 4;
      const working = t > 1.9;
      // a point on the ladder's side (stile, then handrail) at the climber's hip height
      const railAt = (sd, feetY) => {
        const yy = Math.max(F - 430 - 195, feetY - 245);
        const top = F - 430 - 60;
        const off = yy > top ? 103.5 - ((F - yy) / 490) * 47.7 : 56 + ((top - yy) / 140) * 40;
        return [1020 + sd * off, yy];
      };
      const wipe = [1090 + 50 * Math.sin(t * 3), 470 + 14 * Math.cos(t * 3)];
      paint(ctx, "#f4f6f8", () => ctx.roundRect(960, 370, 300, 40, 10), 3);
      ctx.fillStyle = "rgba(255,240,180,0.5)";
      ctx.fillRect(980, 410, 260, 16);
      // the helper foots the ladder: close beside it, leaning in, the near hand
      // gripping the stile (the far arm stays relaxed at the side rather than
      // reaching across the body)
      const stileX = (y) => 1020 - 103.5 + ((F - y) / 490) * 47.7;
      person(ctx, {
        x: 800,
        y: F + 20,
        look: v.look2,
        t: t + 1.3,
        face: 0.5,
        lean: 0.35,
        lookAt: [1020, 600],
        handR: [stileX(950) + 2, 950], // wrapped round the upright
        grip: [false, true],
        fingers: { L: "open", R: "grip" },
      });
      person(ctx, {
        x: 1020,
        y: feet,
        s: 0.94,
        look: v.look,
        t,
        gloves: NITRILE,
        lookAt: working ? wipe : [1020, steps[2]],
        // one hand always on the ladder: sliding up the side rail as she climbs,
        // then holding the handrail at hip height while she works
        handL: railAt(-1, feet),
        handR: working ? wipe : railAt(1, feet),
        grip: true,
        fingers: "grip",
        hold: (c, h) => working && P.cloth(c, h.R[0], h.R[1] - 10, v.colour || "#2f6fd6"),
      });
      if (working) P.sparkle(ctx, 1200, 430, t, 1);
      P.tick(ctx, 1500, 560, P.pop(t, 2.4));
    },
  },

  ventilate: {
    bg: "office",
    draw(ctx, t, v) {
      const open = span(t, 0.6, 1.3);
      paint(ctx, "#ffffff", () => ctx.roundRect(1180, 600, 520, 20, 4), 3);
      ctx.save();
      ctx.translate(1440, 580);
      ctx.transform(1, 0, 0, 1 - 0.25 * open, 0, 0);
      paint(ctx, "rgba(205,235,250,0.85)", () => ctx.roundRect(-240, -370, 480, 370, 6), 5);
      ctx.restore();
      paint(ctx, "#9aa4ae", () => ctx.roundRect(1430, 560 - 90 * open, 40, 16, 6), 3);
      if (open > 0.5) {
        ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        for (let i = 0; i < 4; i++) {
          const p = (t * 0.5 + i / 4) % 1;
          ctx.globalAlpha = (1 - p) * (open - 0.5) * 2;
          ctx.beginPath();
          ctx.moveTo(1400 - p * 600, 300 + i * 70);
          ctx.bezierCurveTo(1300 - p * 600, 260 + i * 70, 1250 - p * 600, 340 + i * 70, 1150 - p * 600, 300 + i * 70);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      person(ctx, {
        x: 1300,
        y: F,
        look: v.look,
        t,
        lookAt: t < 1.5 ? [1450, 560] : [700, 800],
        face: t < 1.5 ? 0.3 : -0.3,
        handR: t < 1.4 ? [1450, 575 - 90 * open] : null,
        grip: [false, t < 1.4],
        fingers: { R: t < 1.4 ? "grip" : "open", L: "open" },
        talk: t > 1.8,
        mood: t > 1.5 ? "happy" : "smile",
      });
      P.tick(ctx, 700, 620, P.pop(t, 1.6));
    },
  },

  eyewash: {
    // First aid for a splash in the eyes: lean over the basin and keep
    // splashing clean water into them, for a long time.
    bg: "washroom",
    draw(ctx, t, v) {
      const mixP = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const spout = vanity(ctx, 1280);
      const on = t > 0.5;
      if (on) {
        ctx.fillStyle = "rgba(140,200,240,0.8)";
        ctx.fillRect(spout[0] - 5, spout[1], 10, 80);
      }
      const cyc = t < 1.2 ? 0 : ((t - 1.2) % 1.5) / 1.5;
      // 0 = hands cupped under the tap, 1 = hands at the eyes
      const up = t < 1.2 ? 0 : cyc < 0.3 ? span(cyc, 0, 0.3) : cyc < 0.75 ? 1 : 1 - span(cyc, 0.75, 1);
      const reach = span(t, 0.1, 0.7);
      const low = (dx) => [spout[0] + dx, spout[1] + 72];
      const at = (A, dx) => [A.head[0] + dx, A.head[1] + 6];
      person(ctx, {
        x: spout[0] - 170,
        y: F,
        look: v.look,
        t,
        face: 0.35,
        lean: 0.5,
        mood: "worried",
        lookAt: [spout[0], spout[1] + 40],
        handL: (A) => (t < 0.7 ? mixP([A.hipL[0], 1000], low(-30), reach) : mixP(low(-30), at(A, -26), up)),
        handR: (A) => (t < 0.7 ? mixP([A.hipR[0], 1000], low(18), reach) : mixP(low(18), at(A, 30), up)),
        fingers: [0.25, 0.35, 0.35, 0.35, 0.4],
        hold: (c, h) => {
          if (up > 0.6) {
            // water splashing off the face
            for (let i = 0; i < 7; i++) {
              const a = i * 0.9 + t * 4;
              const r = 30 + ((t * 120 + i * 23) % 60);
              paint(c, "rgba(150,205,245,0.85)", () => c.arc((h.L[0] + h.R[0]) / 2 + Math.cos(a) * r, (h.L[1] + h.R[1]) / 2 + Math.abs(Math.sin(a)) * r, 6 + (i % 3) * 2, 0, TAU), 1.5);
            }
          } else if (on && t > 0.7) {
            paint(c, "rgba(150,205,245,0.7)", () => c.ellipse((h.L[0] + h.R[0]) / 2, Math.max(h.L[1], h.R[1]) - 6, 34, 10, 0, 0, TAU), 1.5);
          }
        },
      });
      P.bubble(ctx, spout[0] + 150, 700, "15 mins", P.pop(t, 1.8), 230);
    },
  },

  handwash: {
    bg: "washroom",
    draw(ctx, t, v) {
      const spout = vanity(ctx, 1280);
      const on = t > 0.6 && t < 5.2;
      if (on) {
        ctx.fillStyle = "rgba(140,200,240,0.8)";
        ctx.fillRect(spout[0] - 5, spout[1], 10, 80);
      }
      paint(ctx, "#ffffff", () => ctx.roundRect(1640, 760, 70, 110, 12), 3);
      paint(ctx, "#9aa4ae", () => ctx.roundRect(1650, 740, 50, 24, 6), 3);
      const rub = t > 1.8 && t < 4.4;
      const r = Math.sin(t * 9) * 18;
      let handL;
      let handR;
      if (t < 0.7) handR = [key(t, [[0, 1190], [0.5, spout[0] + 20]]), key(t, [[0, 1000], [0.5, spout[1] - 10]])];
      else if (t < 1.4) (handL = [spout[0] - 30, spout[1] + 70]), (handR = [spout[0] + 20, spout[1] + 75]);
      else if (t < 1.8) handR = [1670, 750];
      else if (rub) (handL = [1180 + r, 900 - r * 0.4]), (handR = [1220 - r, 905 + r * 0.4]);
      else if (t < 5.2) (handL = [spout[0] - 30, spout[1] + 70 + r * 0.3]), (handR = [spout[0] + 20, spout[1] + 75 - r * 0.3]);
      else (handL = [1170, 930 + r * 0.5]), (handR = [1230, 935 - r * 0.5]);
      person(ctx, {
        x: 1200,
        y: F,
        look: v.look,
        t,
        face: 0.4,
        lean: t < 1.8 || (t > 4.4 && t < 5.2) ? 0.5 : 0.1,
        lookAt: rub ? [1200, 900] : [spout[0], spout[1] + 60],
        handL,
        handR,
        fingers: "open",
        hold: (c) => {
          if (rub) for (let i = 0; i < 6; i++) paint(c, "rgba(255,255,255,0.9)", () => c.arc(1200 + Math.sin(i * 2 + t * 3) * 40, 890 + Math.cos(i * 3 + t * 2) * 30, 8 + (i % 3) * 4, 0, TAU), 2);
          if (t > 5.2) paint(c, "#f5f1e6", () => c.roundRect(1160, 900, 90, 70, 8), 2);
        },
      });
      P.tick(ctx, 700, 620, P.pop(t, 5.6));
    },
  },

  waste: {
    bg: "openoffice",
    draw(ctx, t, v) {
      const T = 7.4;
      const u = t % T;
      const binX = 640;
      const rimY = F - 150;
      cleanersTrolley(ctx, 1260, 0.35 + Math.min(0.6, Math.floor(t / T) * 0.2 + (u > 4.3 ? 0.2 : 0)));
      P.deskBin(ctx, binX, F + 4, u < 1.3 || u > 5.6);
      const stage = u < 1.3 ? "reach" : u < 2.1 ? "lift" : u < 2.9 ? "tie" : u < 4.3 ? "carry" : "after";
      let handL = null;
      let handR = null;
      let crouch = 0;
      let face;
      let lookAt = [binX, rimY];
      if (stage === "reach") {
        crouch = span(u, 0.3, 1.0);
        handL = lerp([700, 1020], [binX - 58, rimY - 6], span(u, 0.4, 1.0));
        handR = lerp([900, 1020], [binX + 58, rimY - 6], span(u, 0.4, 1.0));
      } else if (stage === "lift") {
        crouch = 1 - span(u, 1.3, 2.0) * 0.8;
        const y = lerp(rimY - 6, 920, span(u, 1.3, 2.0));
        handL = [lerp(binX - 58, 700, span(u, 1.3, 2.0)), y];
        handR = [lerp(binX + 58, 800, span(u, 1.3, 2.0)), y];
        lookAt = [750, 960];
      } else if (stage === "tie") {
        crouch = 0.2 * (1 - span(u, 2.1, 2.9));
        const tw = Math.sin(u * 14) * 10;
        handL = [lerp(700, 735, span(u, 2.1, 2.4)) + tw, 900 - tw * 0.5];
        handR = [lerp(800, 765, span(u, 2.1, 2.4)) - tw, 900 + tw * 0.5];
        lookAt = [750, 920];
      } else if (stage === "carry") {
        face = 0.5;
        handR = [key(u, [[2.9, 830], [3.4, 980], [3.9, 1200], [4.3, 1240]]), key(u, [[2.9, 900], [3.4, 960], [3.9, 860], [4.3, 880]])];
        lookAt = [1250, 900];
      } else if (u < 5.6) {
        face = 0.2;
        lookAt = [binX, rimY];
      } else {
        crouch = span(u, 5.6, 6.1) * (1 - span(u, 6.6, 7.2));
        handL = u < 6.6 ? [binX - 58, rimY - 4] : null;
        handR = u < 6.6 ? [binX + 58, rimY - 4] : null;
      }
      const gripping = stage === "lift" || stage === "carry" || (stage === "after" && u >= 5.6 && u < 6.6);
      person(ctx, {
        x: 860,
        y: F,
        look: v.look,
        t,
        gloves: NITRILE,
        crouch,
        face,
        lookAt,
        lean: stage === "reach" ? -0.4 * span(u, 0.4, 1.0) : stage === "carry" ? 0.35 * span(u, 3.3, 3.9) : 0,
        handL,
        handR,
        grip: gripping,
        fingers: gripping ? "grip" : stage === "tie" ? [0.4, 0.3, 0.5, 0.6, 0.7] : "open",
        hold: (c, h) => {
          if (stage === "lift") P.openBag(c, h.L, h.R);
          else if (stage === "tie") P.binBag(c, [(h.L[0] + h.R[0]) / 2, (h.L[1] + h.R[1]) / 2 + 10], "tied", "#2f3440", 0.9);
          else if (stage === "carry" && u < 4.1) P.binBag(c, [h.R[0], h.R[1] + 16], "tied", "#2f3440", 0.9);
          else if (stage === "carry") P.binBag(c, [h.R[0], h.R[1] + 16 + span(u, 4.1, 4.3) * 120], "tied", "#2f3440", 0.9);
        },
      });
    },
  },

  hazwaste: {
    bg: "binstore",
    draw(ctx, t, v) {
      const lid = span(t, 3.2, 3.6) * (1 - span(t, 4.4, 4.8));
      P.wheelieBin(ctx, 640, F, 0, "#2f3440");
      P.wheelieBin(ctx, 1380, F, lid, "#e5b31a");
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 30px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("GENERAL", 640, F - 200);
      ctx.fillStyle = "#1d2433";
      ctx.fillText("HAZARDOUS", 1380, F - 200);
      const w = walkAt(Math.max(0, t - 1.4), { x0: 0, speed: 200 });
      const x = t < 1.4 ? 820 : Math.min(1150, 820 + w.x);
      const walking = t > 1.4 && x < 1150;
      const labelled = t > 1.0;
      const dropped = t > 4.2;
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        gloves: NITRILE,
        walk: walking ? w.walk : null,
        face: walking ? 0.55 : undefined,
        lookAt: t < 1.4 ? [880, 900] : [1380, 900],
        lean: t > 3.4 && t < 4.4 ? 0.5 : 0,
        handL: t < 1.4 ? [key(t, [[0, 820], [0.6, 900], [1.0, 880]]), key(t, [[0, 1000], [0.6, 960], [1.0, 1000]])] : t > 3.0 && t < 4.6 ? [1300, F - 380 - lid * 120] : null,
        handR: t < 1.4 ? [910, 900] : t < 4.2 ? [key(t, [[1.4, 950], [3.4, x + 110], [3.9, 1360]]), key(t, [[1.4, 900], [3.4, 920], [3.9, 860]])] : null,
        grip: [false, !dropped],
        fingers: { R: !dropped ? "grip" : "open", L: "open" },
        hold: (c, h) => {
          if (!dropped) {
            P.binBag(c, [h.R[0], h.R[1] + 14], "tied", "#f2c230", 0.85);
            if (labelled) {
              paint(c, "#ffffff", () => c.roundRect(h.R[0] - 30, h.R[1] + 100, 60, 40, 4), 2);
              c.fillStyle = "#d6332f";
              c.fillRect(h.R[0] - 22, h.R[1] + 110, 44, 8);
            }
          }
        },
      });
      P.tick(ctx, 1600, 600, P.pop(t, 4.8));
    },
  },

  wipe: {
    bg: "washroom",
    draw(ctx, t, v) {
      vanity(ctx, 1280);
      const c = v.colour || "#2f6fd6";
      const spraying = t % 6 < 0.8;
      const s = Math.sin(t * 3.2);
      const wipeAt = [1360 + 120 * s, 926 + 6 * Math.cos(t * 6.4)];
      person(ctx, {
        x: 1180,
        y: F,
        look: v.look,
        t,
        gloves: NITRILE,
        face: 0.45,
        lean: spraying ? 0.1 : 0.45 + 0.1 * s,
        lookAt: spraying ? [1240, 880] : wipeAt,
        handR: spraying ? [1230, 880] : wipeAt,
        handL: spraying ? [1180, 870] : [1110, 1000],
        grip: true,
        fingers: spraying ? { L: "grip", R: "point" } : "grip",
        hold: (cx, h) => {
          if (spraying) {
            P.sprayBottle(cx, h.L[0] - 10, h.L[1] - 30, 0.5, "#2f6fd6", 0.85);
            P.mist(cx, h.L[0] + 20, h.L[1] - 40, 1, t, 0.4);
          } else P.sprayBottle(cx, 1720, 900, 0, "#2f6fd6", 0.8);
          P.cloth(cx, h.R[0] + 4, h.R[1] + 4, c, s * 0.2);
        },
      });
      if (!spraying) {
        P.sparkle(ctx, 1500, 900, t, 0);
        P.sparkle(ctx, 1640, 880, t, 2);
      }
    },
  },

  report: {
    bg: "office",
    draw(ctx, t, v) {
      const drip = (t * 1.4) % 1;
      paint(ctx, "#cfd8df", () => ctx.roundRect(300, 0, 300, 40, 0), 3);
      ctx.fillStyle = "rgba(120,180,230,0.9)";
      ctx.beginPath();
      ctx.ellipse(450, 60 + drip * 1100, 9, 14, 0, 0, TAU);
      ctx.fill();
      P.wetPatch(ctx, 450, F, 260, 1);
      P.wetFloorSign(ctx, 640, F, 1, 0.85);
      const pointing = t % 4 < 1.6;
      person(ctx, {
        x: 930,
        y: F,
        look: v.look,
        t,
        talk: true,
        lookAt: pointing ? [450, 400] : [1350, 720],
        face: -0.1,
        handL: pointing ? [760, 800] : null,
        handR: !pointing ? [1010, 960 - 30 * Math.max(0, Math.sin(t * 4))] : null,
        fingers: pointing ? { L: "point", R: "open" } : "open",
      });
      // the supervisor listens, nods, then phones it through to be fixed
      const toChest = span(t, 1.6, 2.1);
      const toEar = span(t, 2.9, 3.4);
      const mixP = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const tap = t > 2.2 && t < 2.8 ? Math.max(0, Math.sin((t - 2.2) * TAU * 3)) * 6 : 0;
      person(ctx, {
        x: 1350,
        y: F,
        look: BOSS,
        t: t + 0.4,
        tabard: false,
        lookAt: t < 1.6 ? [930, 720] : t < 2.9 ? [1390, 1000] : [450, 400],
        tilt: t < 1.6 ? 0.05 * Math.sin(t * 5) : -0.08 * toEar,
        talk: t > 3.5,
        grip: [false, true],
        fingers: { L: "open", R: t > 1.6 ? "grip" : "open" },
        handR: t < 1.6 ? null : (A) => {
          const pocket = [A.hipR[0] + 4, A.hipR[1] - 6];
          const front = [A.chest[0] + 50, A.chest[1] + 75 + tap];
          const ear = [A.earR[0] + 6, A.earR[1] + 14];
          return toEar > 0 ? mixP(front, ear, toEar) : mixP(pocket, front, toChest);
        },
        hold: (c, h) => {
          if (t < 1.7) return;
          P.phone(c, h.R[0] + 6, h.R[1] - 22 + toEar * 4, 0.1 * (1 - toEar) + 0.35 * toEar);
        },
      });
      P.hazardBadge(ctx, 450, 820, P.pop(t, 0.3));
    },
  },

  training: {
    bg: "office",
    draw(ctx, t, v) {
      const bx = 520;
      limb(ctx, [[bx - 120, F], [bx - 40, 600]], 12, "#7a5a3a");
      limb(ctx, [[bx + 120, F], [bx + 40, 600]], 12, "#7a5a3a");
      paint(ctx, "#ffffff", () => ctx.roundRect(bx - 200, 420, 400, 380, 8), 4);
      ctx.fillStyle = "#1f7a4d";
      ctx.fillRect(bx - 180, 440, 360, 56);
      ctx.fillStyle = "#fff";
      ctx.font = "800 30px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("TOOLBOX TALK", bx, 468);
      const item = Math.min(4, Math.floor(t / 1.6));
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "#cfd8df";
        ctx.fillRect(bx - 120, 530 + i * 64, 270, 18);
        if (i < item) P.tick(ctx, bx - 150, 540 + i * 64, 0.36);
      }
      const pointingBoard = t % 3.2 < 1.2;
      person(ctx, {
        x: 880,
        y: F,
        look: BOSS,
        t,
        tabard: false,
        talk: true,
        lookAt: pointingBoard ? [bx, 560] : [1300, 700],
        handL: pointingBoard ? [bx + 170, 548 + Math.min(3, item) * 64] : [830, 960],
        handR: [960, 990 - 30 * Math.max(0, Math.sin(t * 3))],
        fingers: { L: pointingBoard ? "point" : "open", R: "open" },
      });
      const ask = t % 6 > 4 && t % 6 < 5.4;
      person(ctx, {
        x: 1260,
        y: F + 20,
        look: v.look,
        t: t + 0.5,
        lookAt: [880, 720],
        tilt: 0.05 * Math.sin(t * 2.4),
        handR: ask ? [1350, 640] : null,
        fingers: { R: ask ? "point" : "open", L: "open" },
        mood: ask ? "o" : "smile",
      });
      person(ctx, { x: 1560, y: F + 10, s: 0.98, look: v.look2, t: t + 1.1, lookAt: [880, 720], tilt: 0.05 * Math.sin(t * 2.1 + 1) });
    },
  },

  mewp: {
    bg: "openoffice",
    zoom: 1.0,
    draw(ctx, t, v) {
      for (const x of [330, 1590]) P.cone(ctx, x, F + 40, 0.9);
      const rise = span(t, 0.8, 3.0);
      const top = F - 150 - rise * 330;
      paint(ctx, "#f2c230", () => ctx.roundRect(600, F - 110, 720, 90, 12));
      for (const x of [660, 1260]) paint(ctx, "#2b2f3a", () => ctx.arc(x, F - 18, 28, 0, TAU), 3);
      const n = 3;
      const step = (F - 110 - (top + 40)) / n;
      for (let i = 0; i < n; i++) {
        const y0 = F - 110 - i * step;
        limb(ctx, [[640, y0], [1280, y0 - step]], 16, "#8a96a3");
        limb(ctx, [[1280, y0], [640, y0 - step]], 16, "#8a96a3");
      }
      paint(ctx, "#f2c230", () => ctx.roundRect(580, top, 760, 44, 8));
      const wiping = t > 3.1;
      const sq = [1000 + 160 * Math.sin(t * 1.8), top - 560 + 50 * Math.cos(t * 1.8)];
      person(ctx, {
        x: 880,
        y: top,
        look: v.look,
        t,
        harness: true,
        gloves: NITRILE,
        lookAt: wiping ? sq : [880, top - 100],
        handL: [700, top - 200],
        handR: wiping ? lerp([960, top - 300], [sq[0] - 20, sq[1] + 260], 0.6) : [1000, top - 200],
        grip: true,
        fingers: "grip",
        hold: (c, h) => {
          if (wiping) {
            limb(c, [h.R, sq], 10, "#9aa4ae");
            paint(c, "#2b2f3a", () => c.roundRect(sq[0] - 70, sq[1] - 12, 140, 22, 6), 3);
          }
        },
      });
      limb(ctx, [[600, top], [600, top - 200], [1320, top - 200], [1320, top]], 12, "#e0a800");
      limb(ctx, [[600, top - 100], [1320, top - 100]], 10, "#e0a800");
      ctx.strokeStyle = "#e0601f";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(880, top - 260);
      ctx.quadraticCurveTo(760, top - 120, 640, top - 200);
      ctx.stroke();
      if (wiping) P.sparkle(ctx, sq[0] + 100, sq[1] - 60, t, 1);
    },
  },

  extraction: {
    bg: "openoffice",
    draw(ctx, t, v) {
      P.wetFloorSign(ctx, 1600, F + 20, 1, 0.9);
      const stroke = Math.sin(t * 1.6);
      const back = Math.min(260, t * 22);
      const x = 980 - back;
      const head = [x + 260 + 120 * stroke, F + 10];
      ctx.fillStyle = "rgba(40,60,90,0.18)";
      ctx.fillRect(x + 140, F - 30, 1000, 70);
      P.shadow(ctx, 520, F, 260);
      paint(ctx, "#5a6573", () => ctx.roundRect(400, F - 220, 240, 200, 26));
      paint(ctx, "#d6332f", () => ctx.roundRect(420, F - 250, 200, 46, 14), 3);
      for (const dx of [440, 600]) paint(ctx, "#2b2f3a", () => ctx.arc(dx, F - 16, 22, 0, TAU), 3);
      P.mainsLead(ctx, 200, 990, [[300, F - 6]], [404, F - 120], { floorY: F - 8 });
      const grip = [head[0] - 150, 900];
      P.cable(ctx, [[640, F - 120], [760, F - 20], [x, F + 30], [head[0] - 60, F - 60], grip], "#2a5aa8", 14);
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        face: 0.45,
        lookAt: head,
        lean: 0.25 + 0.2 * stroke,
        handR: grip,
        handL: [grip[0] - 40, grip[1] + 60],
        grip: true,
        fingers: "grip",
        hold: () => {
          limb(ctx, [grip, [head[0], head[1] - 20]], 12, "#9aa4ae");
          paint(ctx, "#3a4250", () => ctx.roundRect(head[0] - 70, head[1] - 30, 140, 30, 8), 3);
        },
      });
    },
  },

  compactor: {
    bg: "binstore",
    draw(ctx, t, v) {
      const gate = span(t, 2.2, 2.8);
      const running = t > 3.9;
      const shake = running ? Math.sin(t * 40) * 3 : 0;
      ctx.save();
      ctx.translate(shake, 0);
      paint(ctx, "#8e99a4", () => ctx.roundRect(1020, 420, 640, F - 420, 14));
      paint(ctx, "#2f3440", () => ctx.roundRect(1080, 560, 380, 320, 10), 3);
      if (gate > 0) paint(ctx, "#b8c1c9", () => ctx.roundRect(1080, 560, 380, 320 * gate, 6), 3);
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 ? "#2b2f3a" : "#f2c230";
        ctx.fillRect(1080 + i * 32, 892, 32, 26);
      }
      paint(ctx, "#f2c230", () => ctx.roundRect(1110, 440, 320, 90, 10), 3);
      ctx.fillStyle = "#1d2433";
      ctx.font = "900 50px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("DANGER", 1270, 486);
      ctx.restore();
      paint(ctx, "#dfe3e8", () => ctx.roundRect(1500, 600, 120, 220, 10), 3);
      paint(ctx, running ? "#ff6a5f" : "#7a2b2b", () => ctx.arc(1560, 650, 18, 0, TAU), 3);
      paint(ctx, "#2f9e57", () => ctx.arc(1560, 740, 24, 0, TAU), 3);
      ctx.fillStyle = "#f2c230";
      ctx.fillRect(400, F + 30, 560, 14);
      const atChute = t < 1.6;
      const w = walkAt(Math.max(0, t - 4.2), { x0: 0, speed: 200 });
      const x = t < 4.2 ? 1000 : Math.max(700, 1000 - w.x);
      const walking = t > 4.2 && x > 700;
      const press = t > 3.3 && t < 4.0;
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        gloves: NITRILE,
        walk: walking ? w.walk : null,
        face: walking ? -0.5 : 0.4,
        lookAt: running ? [1270, 700] : press ? [1560, 740] : [1270, 720],
        mood: "flat",
        lean: press ? 0.9 : atChute ? 0.4 : 0,
        handL: atChute ? [lerp(1000, 1120, span(t, 0.2, 1.0)), lerp(980, 760, span(t, 0.2, 1.0))] : t < 3 && t > 2.0 ? [1180, 560 + 320 * gate] : null,
        handR: atChute ? [lerp(1060, 1190, span(t, 0.2, 1.0)), lerp(990, 770, span(t, 0.2, 1.0))] : press ? [1540, 740] : null,
        grip: atChute,
        fingers: press ? { R: "point", L: "open" } : atChute ? "grip" : "open",
        hold: (c, h) => {
          if (t < 1.2) P.binBag(c, [(h.L[0] + h.R[0]) / 2, (h.L[1] + h.R[1]) / 2 - 10], "tied", "#2f3440", 0.9);
        },
      });
      P.tick(ctx, 520, 600, P.pop(t, 4.6));
    },
  },

  window: {
    bg: "openoffice",
    zoom: 1.12,
    draw(ctx, t, v) {
      const s = Math.sin(t * 1.5);
      const head = [1080 + 170 * s, 300 + 120 * ((t * 0.25) % 1)];
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(head[0] - 80, 120, 160, head[1] - 120);
      const base = [880, 1010];
      const dir = [head[0] - base[0], head[1] - base[1]];
      const at = (u) => [base[0] + dir[0] * u, base[1] + dir[1] * u];
      person(ctx, {
        x: 730,
        y: F,
        look: v.look,
        t,
        gloves: NITRILE,
        lookAt: head,
        handR: at(0.05),
        handL: at(0.38),
        grip: true,
        fingers: "grip",
        hold: (c) => {
          limb(c, [base, head], 12, "#9aa4ae");
          paint(c, "#2b2f3a", () => c.roundRect(head[0] - 80, head[1] - 12, 160, 24, 6), 3);
          for (let i = 0; i < 4; i++) {
            const p = (t * 0.9 + i / 4) % 1;
            c.fillStyle = "rgba(120,180,230,0.8)";
            c.beginPath();
            c.ellipse(head[0] - 50 + i * 32, head[1] + 20 + p * 260, 6, 10, 0, 0, TAU);
            c.fill();
          }
        },
      });
      P.sparkle(ctx, head[0] + 120, head[1] - 40, t, 2);
    },
  },

  weather: {
    bg: "openoffice",
    draw(ctx, t, v) {
      ctx.fillStyle = "rgba(60,70,90,0.45)";
      ctx.fillRect(90, 110, W - 180, 600);
      ctx.strokeStyle = "rgba(220,235,250,0.7)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 60; i++) {
        const x = ((i * 97 + t * 300) % (W - 200)) + 100;
        const y = ((i * 53 + t * 900) % 560) + 120;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 10, y + 34);
        ctx.stroke();
      }
      const shake = t > 0.8 && t < 2.4 ? 0.12 * Math.sin(t * 9) : 0;
      person(ctx, {
        x: 960,
        y: F,
        look: v.look,
        t,
        lookAt: t < 2.6 ? [1100, 400] : [700, 900],
        tilt: shake,
        mood: t < 2.6 ? "worried" : "smile",
        talk: t > 2.6,
        handR: t > 2.8 ? [1060, 960 - 30 * Math.max(0, Math.sin(t * 3))] : null,
        fingers: "open",
      });
      P.cross(ctx, 1500, 560, P.pop(t, 1.0) * (1 - span(t, 2.6, 2.9)));
      P.tick(ctx, 1500, 560, P.pop(t, 2.9));
    },
  },

  noise: {
    bg: "corridor",
    draw(ctx, t, v) {
      const on = t > 1.0;
      const go = t > 1.4;
      const w = walkAt(Math.max(0, t - 1.4), { x0: 0, speed: 90 });
      const raw = 600 + w.x;
      const xx = raw > 1700 ? ((raw - 1700) % 2400) - 700 : raw;
      const mx = xx + 260;
      ctx.fillStyle = "rgba(40,60,90,0.12)";
      ctx.fillRect(0, F + 10, Math.max(0, mx - 120), 40);
      person(ctx, {
        x: xx,
        y: F,
        look: v.look,
        t,
        earDefenders: on,
        walk: go ? w.walk : null,
        face: go ? 0.5 : 0,
        lookAt: go ? [mx + 200, F] : [xx, 640],
        handL: go ? [mx - 120, 950] : t > 0.3 ? [xx - 70, 690] : null,
        handR: go ? [mx - 80, 960] : t > 0.3 ? [xx + 70, 690] : null,
        grip: go,
        fingers: go ? "grip" : "open",
      });
      P.shadow(ctx, mx, F + 20, 320);
      paint(ctx, "#2f6fd6", () => ctx.roundRect(mx - 130, F - 190, 260, 180, 30));
      paint(ctx, "#2b2f3a", () => ctx.roundRect(mx - 150, F - 30, 300, 40, 12), 3);
      limb(ctx, [[mx - 110, F - 170], [mx - 120, 950]], 12, "#5d6673");
      if (go) P.noiseLines(ctx, mx + 140, F - 120, t, 1, "#f2a03d");
      P.tick(ctx, 1560, 600, P.pop(t, 1.1));
    },
  },

  // Something that burns is left against a heater: the cleaner moves it well
  // clear, then switches the heater off at its dial.
  heater: {
    bg: "office",
    draw(ctx, t, v) {
      const HX = 900;
      const BX0 = 1150;
      const BX1 = 1580;
      const on = 1 - span(t, 6.2, 6.6);
      P.mainsLead(ctx, 600, 1000, [[760, F - 6]], [HX - 120, F - 40], { floorY: F - 6 });
      P.heater(ctx, HX, F, on, t);
      // where the cleaner is
      let x = 1440;
      let walking = null;
      let face;
      if (t > 0.8 && t < 1.8) (x = lerp(1440, BX0, span(t, 0.8, 1.8))), (walking = (t - 0.8) * 1.3), (face = -0.55);
      else if (t >= 1.8 && t < 2.8) x = BX0;
      else if (t >= 2.8 && t < 4.2) (x = lerp(BX0, BX1, span(t, 2.8, 4.2))), (walking = (t - 2.8) * 1.3), (face = 0.55);
      else if (t >= 4.2 && t < 4.9) x = BX1;
      else if (t >= 4.9 && t < 6.0) (x = lerp(BX1, 1110, span(t, 4.9, 6.0))), (walking = (t - 4.9) * 1.3), (face = -0.55);
      else if (t >= 6.0) x = 1110;
      const carrying = t > 2.25 && t < 4.6;
      const by = t < 2.8 ? lerp(F + 10, CARRY_Y, span(t, 2.25, 2.8)) : t < 4.2 ? CARRY_Y : lerp(CARRY_Y, F + 10, span(t, 4.2, 4.6));
      const bx = carrying ? x : t < 2.3 ? BX0 : BX1;
      const crouch = span(t, 1.8, 2.2) * (1 - span(t, 2.35, 2.8)) + span(t, 4.2, 4.5) * (1 - span(t, 4.6, 4.9)) * 0.6 + span(t, 5.9, 6.2) * (1 - span(t, 6.8, 7.2)) * 0.45;
      const dial = [HX + 92, F - 96];
      const reachDial = t > 5.9 && t < 6.9;
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        walk: walking,
        walkDir: face > 0 ? 1 : -1,
        face,
        crouch,
        lookAt: t < 2.6 ? [BX0, F - 80] : t < 4.6 ? [BX1, F - 80] : dial,
        handL: reachDial ? dial : t > 1.9 && t <= 2.25 ? boxGrip(BX0, F + 10, 190, 140).handL : null,
        handR: t > 1.9 && t <= 2.25 ? boxGrip(BX0, F + 10, 190, 140).handR : null,
        fingers: reachDial ? { L: "grip", R: "open" } : "open",
        ...(carrying ? boxGrip(bx, by, 190, 140) : {}),
        hold: (c) => carrying && P.cardboardBox(c, bx, by, 190, 140),
      });
      if (!carrying) P.cardboardBox(ctx, bx, F + 10, 190, 140);
      P.hazardBadge(ctx, (HX + BX0) / 2 + 30, F - 330, P.pop(t, 0.3) * (1 - span(t, 2.2, 2.5)));
      P.tick(ctx, BX1 + 170, F - 300, P.pop(t, 4.6));
      P.tick(ctx, HX, F - 330, P.pop(t, 6.6));
    },
  },

  injury: {
    bg: (v) => ({ burn: "kitchen", rash: "washroom", cut: "openoffice", sprain: "corridor", strain: "openoffice" })[v.injury || "strain"],
    draw(ctx, t, v) {
      INJURIES[v.injury || "strain"](ctx, t, v);
    },
  },

  inspect: {
    bg: "openoffice",
    draw(ctx, t, v) {
      const hazards = [520, 960, 1380];
      P.wetPatch(ctx, 520, F + 10, 240, 1);
      P.vacuum(ctx, 1150, F - 10);
      P.mainsLead(ctx, 760, 990, [[860, F + 8], [980, F - 4]], [1072, F - 90], { floorY: F - 6 });
      P.cardboardBox(ctx, 1380, F + 10, 150, 110);
      const w = walkAt(t, { x0: 0, speed: 120 });
      const x = 420 + Math.min(w.x, 1000);
      const seen = (hx) => x - 140 > hx - 80;
      const next = hazards.find((hx) => !seen(hx));
      const pointAt = next != null && next - (x - 140) < 380;
      person(ctx, {
        x: x - 140,
        y: F + 60,
        look: BOSS,
        t,
        tabard: false,
        walk: w.x < 1000 ? w.walk : null,
        face: 0.5,
        lookAt: [x + 60, F],
        // the clipboard faces him: held up in the left hand, written on with the right
        handL: [x - 185, 1050],
        handR: pointAt ? [x - 10, 990] : [x - 140 + 6 * Math.sin(t * 9), 975],
        grip: [true, !pointAt],
        fingers: { L: "grip", R: pointAt ? "point" : "grip" },
        hold: (c, h) => {
          if (!pointAt) P.pen(c, h.R[0] - 2, h.R[1] + 6);
          P.clipboardBack(c, h.L[0] + 16, h.L[1] + 6, 1, 0.78);
        },
      });
      for (const hx of hazards) {
        if (seen(hx)) P.tick(ctx, hx, F - 230, P.pop(t, (hx - 80 - 280) / 120 + 0.01, 0.4));
        else P.hazardBadge(ctx, hx, F - 210, 0.8);
      }
    },
  },

  buildup: {
    bg: "office",
    draw(ctx, t, v) {
      paint(ctx, "#f4f6f8", () => ctx.roundRect(260, 860, 360, 200, 12), 3);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = "#d9dee3";
        ctx.fillRect(285 + i * 56, 880, 30, 160);
      }
      const glow = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.strokeStyle = `rgba(255,120,60,${0.5 * glow})`;
      ctx.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(320 + i * 110, 840);
        ctx.quadraticCurveTo(340 + i * 110, 800, 320 + i * 110, 760);
        ctx.stroke();
      }
      const SX = 1400;
      const holding = t > 1.0 && t < 4.9;
      const moved = t >= 4.9;
      const back = span(t, 5.2, 5.9);
      const x = t < 1.6 ? 680 : t < 4.4 ? lerp(680, SX, span(t, 1.6, 4.4)) : lerp(SX, SX - 240, back);
      const walking = (t > 1.6 && t < 4.4) || (back > 0 && back < 1);
      const crouch = span(t, 0.5, 1.0) * (1 - span(t, 1.1, 1.6)) + span(t, 4.3, 4.6) * (1 - span(t, 4.9, 5.2)) * 0.5;
      const top = F - 140;
      const by = t < 1.6 ? lerp(F + 10, CARRY_Y, span(t, 1.1, 1.6)) : t < 4.4 ? CARRY_Y : lerp(CARRY_Y, top, span(t, 4.4, 4.9));
      const bx = x;
      person(ctx, {
        x,
        y: F,
        look: v.look,
        t,
        walk: walking ? (t < 4.4 ? (t - 1.6) * 1.07 : (t - 5.2) * 1.2) : null,
        walkDir: t < 4.4 ? 1 : -1,
        face: walking ? (t < 4.4 ? 0.55 : -0.4) : undefined,
        crouch,
        lookAt: t < 1.4 ? [680, F - 100] : t < 5.2 ? [SX, 1000] : [620, 800],
        handL: t > 0.5 && t <= 1.0 ? boxGrip(680, F + 10, 200, 150).handL : null,
        handR: t > 0.5 && t <= 1.0 ? boxGrip(680, F + 10, 200, 150).handR : null,
        fingers: "open",
        ...(holding ? boxGrip(bx, by, 200, 150) : {}),
        hold: (c) => {
          if (holding) P.cardboardBox(c, bx, by, 200, 150);
          else if (t <= 1.0) P.cardboardBox(c, 680, F + 10, 200, 150);
        },
      });
      P.cardboardBox(ctx, SX, F + 10, 200, 150);
      if (moved) P.cardboardBox(ctx, SX, top, 200, 150);
      P.tick(ctx, 620, 620, P.pop(t, 5.6));
    },
  },

  thumbs: {
    bg: "office",
    draw(ctx, t, v) {
      const talking = t < 2.2;
      const g = Math.max(0, Math.sin(t * 2.4));
      person(ctx, {
        x: 1180,
        y: F,
        look: BOSS,
        t: t + 0.6,
        tabard: false,
        talk: talking,
        lookAt: [820, 720],
        handL: talking ? [1080 - 20 * g, 960 - 45 * g] : [1090, 830],
        thumbsUp: talking ? null : "L",
        fingers: talking ? "open" : { L: "thumbsUp", R: "open" },
        mood: "happy",
      });
      person(ctx, {
        x: 820,
        y: F,
        look: v.look,
        t,
        lookAt: [1180, 720],
        tilt: talking ? 0.05 * Math.sin(t * 4) : 0,
        mood: talking ? "smile" : "happy",
        handR: talking ? null : [900, 830],
        thumbsUp: talking ? null : "R",
        fingers: talking ? "open" : { R: "thumbsUp", L: "open" },
      });
      P.tick(ctx, 1560, 560, P.pop(t, 2.4));
    },
  },
};

export const SCENE_NAMES = Object.keys(SCENES);

export function cast(seed) {
  return { look: LOOKS[seed % LOOKS.length], look2: LOOKS[(seed + 1) % LOOKS.length] };
}

export function sceneVariant(seed, text) {
  return { ...cast(seed), colour: namedColour(text), injury: injuryKind(text) };
}

const KIT = { person, walkAt, P, key, span, lerp, F, NITRILE, BOSS, OFFICE, cleanersTrolley, worktop };
const GENERATED = { zoom: 1.2 };

export function drawScene(ctx, name, t, variant) {
  const sc = name === "gen" && variant.plan ? { ...GENERATED, bg: variant.plan.bg, draw: (c, tt, v) => drawPlan(c, tt, v.plan, v, KIT) } : SCENES[name] || SCENES.briefing;
  const bg = typeof sc.bg === "function" ? sc.bg(variant) : sc.bg;
  ctx.save();
  const shot = [1, 0.92, 1.08][variant.shot || 0];
  const z = (sc.zoom ?? 1.25) * shot + 0.04 * easeOut(t / 6);
  ctx.translate(W / 2, H * 0.97);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H * 0.97);
  ctx.drawImage(background(bg), 0, 0);
  const samples = [];
  for (let k = 0; k < SMOOTH.length; k++) {
    if (SMOOTH[k][0] === 0) continue;
    const tt = t + SMOOTH[k][0];
    if (tt < 0) continue;
    const map = new Map();
    poseFilter({ mode: "record", map, counts: new Map() });
    try {
      sc.draw(BLANK, tt, variant);
    } catch {
      /* a sample that fails is left out */
    }
    samples.push({ map, w: SMOOTH[k][1], dt: SMOOTH[k][0] });
  }
  const now = new Map();
  poseFilter({ mode: "record", map: now, counts: new Map() });
  try {
    sc.draw(BLANK, t, variant);
  } catch {
    /* ignore */
  }
  samples.push({ map: now, w: 5, dt: 0 });
  poseFilter({ mode: "apply", samples, counts: new Map() });
  try {
    sc.draw(ctx, t, variant);
  } finally {
    poseFilter(null);
  }
  ctx.restore();
}

const SMOOTH = [[-0.16, 1], [-0.08, 3], [0, 5], [0.08, 3], [0.16, 1]];
const NOOP = () => {};
const GRAD = { addColorStop: NOOP };
const BLANK = new Proxy(
  {},
  {
    get(_, k) {
      if (k === "createLinearGradient" || k === "createRadialGradient" || k === "createPattern") return () => GRAD;
      if (k === "measureText") return () => ({ width: 0 });
      return NOOP;
    },
    set: () => true,
  }
);
