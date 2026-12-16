// Cartoon scenes of people doing the job, in a flat 2D explainer style:
// outlined office cleaners in tabards, on commercial office sites (open-plan
// office, office washroom, kitchenette, corridor), matching what is said.
//
// pickScene(text) chooses a scene for a caption (or null: show the document).
// drawScene(ctx, name, t, variant) draws it at time t seconds into the scene.
// Everything is drawn for a 1920 x 1440 frame.

const W = 1920;
const H = 1440;
const FLOOR = 1060; // where the wall meets the floor
const INK = "#26262b";
const OUT = 7; // outline width

// ---------- which scene for which sentence ----------

const RULES = [
  ["sharps", /sharps|needle|syringe/i],
  ["compactor", /\b(compact\w*|compress\w*|crush\w*|guarding|interlocks?|balers?)\b/i],
  ["mewp", /\b(MEWP|scissor lifts?|platforms?|harness\w*|guardrails?|lanyards?|tipping)\b/i],
  ["training", /\b(train\w*|induction|competent|qualified|awareness)\b/i],
  ["waste", /\b(flammable|combustible|build-?up)\b/i],
  ["evacuate", /\b(evacuat\w*|alarm|assembly point|fire exits?|exit routes?|nearest exit|fire)\b/i],
  ["phone", /\b(999|nine nine nine|ambulance|first aid|call (for|the))\b/i],
  ["ppe", /\b(gloves?|goggles|ppe|footwear|boots|hard ?hats?|hi-?vis|masks?|eye protection|ear protection|protective)\b/i],
  ["extraction", /\b(wet extraction|extract\w*|scrubb\w*|scrubber|carpets?|hoses?|machines?|tanks?)\b/i],
  ["window", /\b(glazing|windows?|glass|squeegee|extendable|poles?|reach\w*)\b/i],
  ["chemical", /\b(chemicals?|COSHH|disinfect\w*|dilution|bleach|spray\w*|substances?|data sheet|products?)\b/i],
  ["ladder", /\b(ladders?|heights?|step ?ladders?|fall from)\b/i],
  ["electric", /\b(electr\w*|cables?|plugs?|sockets?|PAT|RCD|power)\b/i],
  ["lifting", /\b(lift\w*|manual handling|carry\w*|heavy|loads?|mechanical aids)\b/i],
  ["ventilate", /\b(ventilat\w*|fumes)\b/i],
  ["wetfloor", /\b(wet floor|wet surfaces?|slip\w*|spill\w*|mop\w*|warning signs?)\b/i],
  ["clutter", /\b(trip\w*|clutter\w*|walkways?|housekeeping|obstruct\w*|tidy)\b/i],
  ["handwash", /\bwash\w* (and dry )?(your )?hands\b|hand hygiene/i],
  ["waste", /\b(waste|dispos\w*|rubbish|bins?|bags?)\b/i],
  ["wipe", /\b(clean\w*|wip\w*|cloths?|basins?|toilets?|surfaces?|taps?)\b/i],
  ["report", /\b(report\w*|supervisor|manager|monitor\w*|near miss\w*|record\w*|defects?)\b/i],
  ["thumbs", /\b(confirm\w*|understood|declaration|responsibilit\w*)\b/i],
];

export function pickScene(text) {
  if (/^This video\b/i.test(text)) return null; // the intro keeps the title card
  for (const [name, re] of RULES) if (re.test(text)) return name;
  return null;
}

/** A cloth or bin colour named in the sentence (colour-coded cleaning). */
function namedColour(text) {
  const m = /\b(red|blue|green|yellow)\b/i.exec(text || "");
  return m ? { red: "#d93a3a", blue: "#2f6fd6", green: "#2e9e57", yellow: "#f2c230" }[m[1].toLowerCase()] : null;
}

// ---------- drawing helpers ----------

function shape(ctx, fill, draw, line = OUT) {
  ctx.beginPath();
  draw();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}
const rr = (ctx, x, y, w, h, r) => ctx.roundRect(x, y, w, h, r);
const ell = (ctx, x, y, rx, ry, rot = 0) => ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);

/** A thick limb with an outline, through a list of points. */
function stroke(ctx, pts, width, colour) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [w, c] of [
    [width + OUT * 2, INK],
    [width, colour],
  ]) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
}

const wave = (t, speed = 1, phase = 0) => Math.sin(t * Math.PI * 2 * speed + phase);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const pop = (t, at) => {
  // springy 0 -> 1 scale for things appearing
  const x = clamp01((t - at) / 0.45);
  return x === 0 ? 0 : 1 + Math.sin(x * Math.PI) * 0.25 * (1 - x) - (1 - easeOut(x)) * 0.9;
};

// ---------- the character ----------

// "Idle life" added to every pose, so nobody stands like a statue: slow
// breathing, a little weight shift, small head and arm movements, and hand
// gestures while talking. Each person gets their own timing (phase).
const TAU = Math.PI * 2;
function alive(pose, t, seed, talk) {
  const ph = (seed * 0.731) % TAU;
  const sn = (f, k = 0) => Math.sin(t * TAU * f + ph * (1 + k));
  const arm = (a, def, amp, k) => {
    const [s0, e0] = a || def;
    return [s0 + amp * (0.6 * sn(0.31, k) + 0.4 * sn(0.53, k + 1)), e0 + amp * 1.3 * sn(0.41, k + 2)];
  };
  // talking: the front hand moves in beats, as people do when they explain
  const beat = talk ? 0.16 * Math.max(0, sn(0.55, 3)) * (0.6 + 0.4 * sn(1.7, 4)) : 0;
  const armF = arm(pose.armF, [0.1, 0.2], 0.045, 0);
  armF[0] += beat;
  armF[1] += beat * 1.4;
  return {
    ...pose,
    lean: (pose.lean || 0) + 0.02 * sn(0.19, 5),
    head: (pose.head || 0) + 0.045 * sn(0.23, 6) + (talk ? 0.03 * sn(1.3, 7) : 0),
    armF,
    armB: arm(pose.armB, [0.2, 0.3], 0.035, 8),
    breathe: Math.sin(t * TAU * 0.28 + ph),
  };
}

// Cleaners: tabard over a long-sleeved top, dark work trousers.
const LOOKS = [
  { skin: "#f1c6a5", hair: "#7a4a24", glasses: false, female: true, tabard: "#1f8a8a", top: "#eef1f4", trousers: "#2b2f3a" },
  { skin: "#c98e63", hair: "#2a1d16", glasses: true, female: false, tabard: "#5a3f8f", top: "#30343f", trousers: "#2b2f3a" },
  { skin: "#8d5a3b", hair: "#141414", glasses: false, female: true, tabard: "#2a5aa8", top: "#eef1f4", trousers: "#23262e" },
  { skin: "#e9b48f", hair: "#c9a15a", glasses: true, female: false, tabard: "#1f8a8a", top: "#30343f", trousers: "#2b2f3a" },
];
const NITRILE = "#3f7fe0"; // disposable gloves

/**
 * Draw a worker standing on the floor at x, facing dir (1 right, -1 left).
 * pose angles are radians: 0 points straight down, positive swings forward.
 *  arm: [shoulder, elbow]  leg: [hip, knee]  lean: torso tilt forward
 * hand(ctx, x, y, angle) draws whatever the front hand holds.
 */
function worker(ctx, x, floorY, dir, look, pose, t, { tabard = true, gloves = null, goggles = false, hand, backHand, talk = false, s = 1 } = {}) {
  gloves = gloves || look.skin;
  pose = alive(pose, t, look.skin.charCodeAt(2) * 7 + look.hair.charCodeAt(3) * 3 + floorY, talk); // stable per person, not per position
  const L = { thigh: 120, shin: 118, upper: 96, fore: 92, torso: 210 };
  const legB = pose.legB || [0, 0];
  const legF = pose.legF || [0, 0];
  const legH = (l) => L.thigh * Math.cos(l[0]) + L.shin * Math.cos(l[0] + l[1]);
  const hipY = -Math.max(legH(legB), legH(legF)) - 22;

  ctx.save();
  ctx.translate(x, floorY);
  ctx.scale(dir * s, s);

  const legPts = (l, off) => {
    const k = [off + Math.sin(l[0]) * L.thigh, hipY + Math.cos(l[0]) * L.thigh];
    const f = [k[0] + Math.sin(l[0] + l[1]) * L.shin, k[1] + Math.cos(l[0] + l[1]) * L.shin];
    return [[off, hipY], k, f];
  };
  const boot = (f) => shape(ctx, "#1d1f24", () => rr(ctx, f[0] - 24, f[1] - 6, 66, 28, 12));

  // back leg, back arm (slightly darker), torso, front leg, head, front arm
  const back = legPts(legB, -14);
  stroke(ctx, back, 46, shade(look.trousers, -10));
  boot(back[2]);

  const lift = (pose.breathe || 0) * 3.5;
  ctx.save();
  ctx.translate(0, hipY - lift);
  ctx.rotate(pose.lean || 0);
  const sh = [6, -L.torso + 30]; // shoulder
  const armPts = (a) => {
    const e = [sh[0] + Math.sin(a[0]) * L.upper, sh[1] + Math.cos(a[0]) * L.upper];
    const h = [e[0] + Math.sin(a[0] + a[1]) * L.fore, e[1] + Math.cos(a[0] + a[1]) * L.fore];
    return [sh, e, h];
  };
  const armB = armPts(pose.armB || [0.2, 0.3]);
  stroke(ctx, armB, 34, shade(look.top, -24));
  if (backHand) backHand(ctx, armB[2][0], armB[2][1], (pose.armB || [0])[0] + (pose.armB || [0, 0])[1]);
  shape(ctx, gloves, () => ell(ctx, armB[2][0], armB[2][1], 20, 20));
  ctx.restore();

  const front = legPts(legF, 14);
  stroke(ctx, front, 46, look.trousers);
  boot(front[2]);

  ctx.save();
  ctx.translate(0, hipY - lift);
  ctx.rotate(pose.lean || 0);
  // torso: top, then the tabard over it (longer, with a V neck, side tie, pocket and badge)
  shape(ctx, look.top, () => rr(ctx, -50, -L.torso, 106, L.torso + 20, 30));
  if (tabard) {
    shape(ctx, look.tabard, () => {
      ctx.moveTo(-46, -L.torso + 6);
      ctx.lineTo(-6, -L.torso + 6);
      ctx.lineTo(10, -L.torso + 46);
      ctx.lineTo(26, -L.torso + 6);
      ctx.lineTo(58, -L.torso + 6);
      ctx.quadraticCurveTo(64, -60, 62, 54);
      ctx.lineTo(-54, 54);
      ctx.quadraticCurveTo(-56, -60, -46, -L.torso + 6);
      ctx.closePath();
    });
    ctx.fillStyle = shade(look.tabard, -30);
    ctx.fillRect(-54, -60, 116, 12); // side tie
    shape(ctx, shade(look.tabard, 14), () => rr(ctx, 4, -8, 46, 40, 6), 4); // pocket
    shape(ctx, "#ffffff", () => rr(ctx, 22, -L.torso + 62, 30, 22, 5), 3); // badge
    ctx.fillStyle = look.tabard;
    ctx.beginPath();
    ell(ctx, 37, -L.torso + 73, 7, 7);
    ctx.fill();
  }
  // head
  ctx.save();
  ctx.translate(14, -L.torso - 58);
  ctx.rotate(pose.head || 0);
  shape(ctx, look.skin, () => rr(ctx, -16, 30, 32, 34, 8)); // neck
  if (look.female) shape(ctx, look.hair, () => ell(ctx, -58, 14, 26, 44, 0.3));
  shape(ctx, look.skin, () => ell(ctx, 0, 0, 58, 64));
  shape(ctx, look.hair, () => {
    ctx.moveTo(-58, 4);
    ctx.quadraticCurveTo(-60, -60, 0, -62);
    ctx.quadraticCurveTo(-30, -30, -34, 10);
    ctx.closePath();
  }, 4);
  shape(ctx, look.skin, () => ell(ctx, -22, 6, 12, 16)); // ear
  const blink = t % 3.7 < 0.12;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ell(ctx, 28, -4, 7, blink ? 1.5 : 10);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(16, -24);
  ctx.lineTo(42, -22);
  ctx.stroke(); // brow
  ctx.beginPath();
  ctx.moveTo(56, 2);
  ctx.quadraticCurveTo(66, 14, 54, 18);
  ctx.stroke(); // nose
  const open = talk ? Math.max(0, wave(t, 3.1) * 0.6 + wave(t, 4.7, 1) * 0.4) * Math.max(0, 0.3 + wave(t, 0.4)) * 12 : 0;
  shape(ctx, open > 2 ? "#7a2626" : null, () => {
    ctx.moveTo(28, 32);
    ctx.quadraticCurveTo(42, 40 + open, 52, 30);
    if (open > 2) ctx.closePath();
  }, 5);
  if (look.glasses || goggles) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.fillStyle = goggles ? "rgba(140,210,255,0.45)" : "rgba(255,255,255,0.15)";
    ctx.beginPath();
    rr(ctx, 12, -18, 40, 30, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(-20, -8);
    ctx.stroke();
  }
  // hair on top
  shape(ctx, look.hair, () => {
    ctx.moveTo(-60, 6);
    ctx.bezierCurveTo(-70, -80, 50, -96, 60, -26);
    ctx.quadraticCurveTo(30, -44, 8, -34);
    ctx.quadraticCurveTo(-30, -30, -40, 14);
    ctx.closePath();
  }, 5);
  ctx.restore();
  // front arm
  const armF = armPts(pose.armF || [0.1, 0.2]);
  stroke(ctx, armF, 34, look.top);
  if (hand) hand(ctx, armF[2][0], armF[2][1], (pose.armF || [0, 0])[0] + (pose.armF || [0, 0])[1]);
  shape(ctx, gloves, () => ell(ctx, armF[2][0], armF[2][1], 21, 21));
  ctx.restore();
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

const easeInOutQ = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const walk = (t, speed = 1.4, size = 0.45) => {
  const p = wave(t, speed);
  return {
    legF: [p * size, Math.max(0, -p) * -0.6],
    legB: [-p * size, Math.max(0, p) * -0.6],
    armF: [-p * 0.5, 0.4],
    armB: [p * 0.5, 0.4],
  };
};

// ---------- backgrounds (drawn once, then reused) ----------

function brickWall(g) {
  g.fillStyle = "#c4563b";
  g.fillRect(0, 0, W, FLOOR);
  g.fillStyle = "#d9d2c5";
  const bw = 120;
  const bh = 48;
  for (let row = 0, y = 0; y < FLOOR; row++, y += bh) {
    g.fillRect(0, y, W, 6);
    for (let x = row % 2 ? -bw / 2 : 0; x < W; x += bw) g.fillRect(x, y, 6, bh);
  }
  g.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 90; i++) g.fillRect(((i * 397) % W) + 8, ((i * 263) % FLOOR) + 8, 100, 10);
}

function floor(g, colour = "#a7a9ad", line = "#8f9196") {
  const gr = g.createLinearGradient(0, FLOOR, 0, H);
  gr.addColorStop(0, shade(colour, -12));
  gr.addColorStop(1, shade(colour, 14));
  g.fillStyle = gr;
  g.fillRect(0, FLOOR, W, H - FLOOR);
  g.fillStyle = line;
  g.fillRect(0, FLOOR, W, 10);
}

function tiles(g) {
  g.fillStyle = "#e9f1f5";
  g.fillRect(0, 0, W, FLOOR);
  g.strokeStyle = "#c9d6de";
  g.lineWidth = 4;
  for (let y = 0; y < FLOOR; y += 90) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  for (let x = 0; x < W; x += 90) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, FLOOR);
    g.stroke();
  }
  g.fillStyle = "#5c8fb0";
  g.fillRect(0, FLOOR - 70, W, 70);
}

function box(g, x, y, w, h, c = "#c9a36b") {
  shape(g, c, () => g.rect(x, y, w, h), 5);
  g.fillStyle = shade(c, -25);
  g.fillRect(x + w * 0.42, y, w * 0.16, h * 0.35);
  g.fillStyle = "#f3efe6";
  g.fillRect(x + w * 0.62, y + h * 0.5, w * 0.24, h * 0.16);
}

function desk(g, x, y) {
  shape(g, "#e8e2d6", () => rr(g, x, y, 460, 30, 6), 6);
  shape(g, "#8e959d", () => rr(g, x + 20, y + 30, 18, FLOOR + 80 - y - 30, 4), 5);
  shape(g, "#8e959d", () => rr(g, x + 420, y + 30, 18, FLOOR + 80 - y - 30, 4), 5);
  shape(g, "#2b2f3a", () => rr(g, x + 140, y - 170, 220, 140, 10), 6); // monitor
  g.fillStyle = "#5b8db8";
  g.fillRect(x + 152, y - 158, 196, 116);
  shape(g, "#2b2f3a", () => rr(g, x + 236, y - 32, 28, 34, 4), 4);
}

function plant(g, x, y) {
  shape(g, "#d9d4c7", () => rr(g, x - 50, y - 110, 100, 110, 10), 6);
  for (let i = 0; i < 7; i++) shape(g, i % 2 ? "#3f8f4f" : "#4fa85f", () => ell(g, x + (i - 3) * 24, y - 170 - (i % 3) * 30, 26, 70, (i - 3) * 0.25), 5);
}

const BACKGROUNDS = {
  openoffice(g) {
    g.fillStyle = "#eef1f3";
    g.fillRect(0, 0, W, FLOOR);
    // floor-to-ceiling windows with a city outside
    shape(g, "#bfe0f2", () => rr(g, 80, 90, W - 160, 640, 6), 8);
    g.fillStyle = "#a9c9dc";
    for (let i = 0; i < 12; i++) g.fillRect(120 + i * 150, 730 - 120 - ((i * 73) % 260), 110, 120 + ((i * 73) % 260));
    g.strokeStyle = INK;
    g.lineWidth = 8;
    for (let x = 80 + (W - 160) / 4; x < W - 100; x += (W - 160) / 4) {
      g.beginPath();
      g.moveTo(x, 90);
      g.lineTo(x, 730);
      g.stroke();
    }
    floor(g, "#7f8c99", "#5f6b77"); // carpet
    desk(g, 130, 880);
    desk(g, 1330, 880);
    plant(g, 1000, FLOOR + 20);
  },
  kitchen(g) {
    g.fillStyle = "#f2efe9";
    g.fillRect(0, 0, W, FLOOR);
    floor(g, "#b8b2a7", "#9a948a");
    shape(g, "#ffffff", () => rr(g, 980, 200, 840, 220, 8), 6); // wall cupboards
    shape(g, "#ffffff", () => rr(g, 980, 720, 840, FLOOR - 720 + 60, 8), 6); // base units
    shape(g, "#5d6673", () => rr(g, 960, 690, 880, 40, 6), 6); // worktop
    shape(g, "#c9d1d8", () => rr(g, 1500, 696, 220, 24, 6), 4); // sink
    shape(g, "#b9c2c8", () => rr(g, 1600, 610, 20, 86, 8), 5); // tap
    shape(g, "#e0e4e8", () => rr(g, 120, 300, 260, FLOOR - 300 + 60, 10), 6); // fridge
  },
  washroom(g) {
    tiles(g);
    floor(g, "#b7c3cc", "#93a3ad");
    for (const x of [80, 380]) {
      shape(g, "#8fb3c9", () => rr(g, x, 300, 250, FLOOR - 300, 8), 6);
      shape(g, "#d0dfe8", () => ell(g, x + 210, 700, 12, 12), 4);
    }
    shape(g, "#ffffff", () => rr(g, 1500, 560, 300, 90, 30), 6); // basin
    shape(g, "#b9c2c8", () => rr(g, 1630, 500, 24, 70, 8), 5); // tap
    shape(g, "#d8eef8", () => rr(g, 1520, 230, 260, 260, 16), 6); // mirror
  },
  corridor(g) {
    g.fillStyle = "#e6eaee";
    g.fillRect(0, 0, W, FLOOR);
    g.fillStyle = "#b6bec6";
    g.fillRect(0, FLOOR - 30, W, 30);
    floor(g, "#7f8c99", "#5f6b77");
    for (const x of [200, 1500]) shape(g, "rgba(190,225,240,0.9)", () => rr(g, x, 420, 260, FLOOR - 420, 6), 6); // glass doors
    shape(g, "#d73a32", () => rr(g, 900, 560, 70, 70, 10), 5); // call point
    g.fillStyle = "#fff";
    g.fillRect(915, 575, 40, 40);
  },
  office(g) {
    g.fillStyle = "#dfe7ec";
    g.fillRect(0, 0, W, FLOOR);
    floor(g, "#9aa5ad", "#7e8a92");
    shape(g, "#bfe3f5", () => rr(g, 1180, 180, 560, 420, 10), 8);
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(1460, 180);
    g.lineTo(1460, 600);
    g.stroke();
    shape(g, "#a9865c", () => rr(g, 120, 760, 620, 40, 8), 6);
    shape(g, "#a9865c", () => rr(g, 150, 800, 30, FLOOR - 800 + 60, 4), 5);
    shape(g, "#a9865c", () => rr(g, 680, 800, 30, FLOOR - 800 + 60, 4), 5);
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

// ---------- props ----------

function wetFloorSign(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shape(ctx, "#f5c518", () => {
    ctx.moveTo(-90, 0);
    ctx.lineTo(-40, -300);
    ctx.lineTo(40, -300);
    ctx.lineTo(90, 0);
    ctx.closePath();
  });
  shape(ctx, "#f5c518", () => {
    ctx.moveTo(-40, -300);
    ctx.lineTo(0, -330);
    ctx.lineTo(40, -300);
  });
  shape(ctx, "#fff", () => {
    ctx.moveTo(0, -250);
    ctx.lineTo(45, -170);
    ctx.lineTo(-45, -170);
    ctx.closePath();
  }, 5);
  ctx.fillStyle = INK;
  ctx.font = "800 34px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("!", 0, -182);
  ctx.font = "800 26px Arial, sans-serif";
  ctx.fillText("WET", 0, -110);
  ctx.fillText("FLOOR", 0, -78);
  ctx.restore();
}

function tick(ctx, x, y, s) {
  if (s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shape(ctx, "#2e9e57", () => ell(ctx, 0, 0, 56, 56), 6);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-24, 2);
  ctx.lineTo(-6, 22);
  ctx.lineTo(28, -20);
  ctx.stroke();
  ctx.restore();
}

function bubble(ctx, x, y, text, s = 1, w = 230) {
  if (s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shape(ctx, "#fff", () => {
    rr(ctx, -w / 2, -110, w, 110, 30);
    ctx.moveTo(-30, -2);
    ctx.lineTo(-60, 50);
    ctx.lineTo(10, -2);
  });
  ctx.fillStyle = INK;
  ctx.font = "800 64px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 0, -34);
  ctx.restore();
}

function puddle(ctx, x, y, t) {
  ctx.fillStyle = "rgba(120,180,230,0.55)";
  ctx.beginPath();
  ell(ctx, x, y, 260, 46);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.45 + 0.25 * wave(t, 0.7)})`;
  ctx.beginPath();
  ell(ctx, x - 80, y - 10, 70, 10);
  ctx.fill();
}

function sparkle(ctx, x, y, t, phase = 0) {
  const a = Math.max(0, wave(t, 1.2, phase));
  if (a <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(a, a);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#f2c230";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 10 : 34;
    const ang = (i * Math.PI) / 4;
    ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function sprayBottle(ctx, x, y) {
  shape(ctx, "#f1f6fa", () => rr(ctx, x - 26, y - 10, 52, 90, 12), 5);
  shape(ctx, "#2f6fd6", () => rr(ctx, x - 18, y - 46, 36, 40, 6), 5);
  shape(ctx, "#2f6fd6", () => rr(ctx, x + 8, y - 46, 46, 16, 4), 5);
  // hazard diamond
  ctx.save();
  ctx.translate(x, y + 36);
  ctx.rotate(Math.PI / 4);
  shape(ctx, "#fff", () => ctx.rect(-14, -14, 28, 28), 4);
  ctx.restore();
  ctx.strokeStyle = "#d6332f";
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 8, y + 28, 16, 16);
}

function mist(ctx, x, y, t) {
  for (let i = 0; i < 14; i++) {
    const p = (t * 1.6 + i / 14) % 1;
    ctx.fillStyle = `rgba(170,215,245,${0.7 * (1 - p)})`;
    ctx.beginPath();
    ell(ctx, x + p * 260, y + Math.sin(i * 7) * p * 70, 8 + p * 26, 8 + p * 26);
    ctx.fill();
  }
}

// ---------- scenes ----------
// Each scene: background name, and draw(ctx, t, v) where v = {look, look2, colour}.

const SCENES = {
  wetfloor: {
    bg: "washroom",
    draw(ctx, t, v) {
      puddle(ctx, 1080, 1230, t);
      wetFloorSign(ctx, 1500, 1260, 1.1 * pop(t, 0.2) || 0.001);
      const sweep = wave(t, 0.8);
      worker(ctx, 760, 1260, 1, v.look, { lean: 0.25, armF: [0.9 + sweep * 0.25, 0.5], armB: [0.6 + sweep * 0.2, 0.9], legF: [0.25, -0.2], legB: [-0.25, -0.1] }, t, {
        gloves: NITRILE,
        hand: (c, x, y) => {
          stroke(c, [[x - 40, y - 140], [x + 150, y + 270]], 14, "#a5743d");
          shape(c, "#e7e2d3", () => rr(c, x + 100, y + 256, 140, 40, 12), 5);
        },
      });
      // yellow mop bucket with wringer
      shape(ctx, "#f2c230", () => rr(ctx, 360, 1100, 220, 150, 16));
      shape(ctx, "#8a96a3", () => rr(ctx, 400, 1060, 120, 50, 8), 5);
      shape(ctx, "#2b2b30", () => ell(ctx, 390, 1262, 16, 16));
      shape(ctx, "#2b2b30", () => ell(ctx, 550, 1262, 16, 16));
    },
  },
  clutter: {
    bg: "openoffice",
    draw(ctx, t, v) {
      box(ctx, 900, 1150, 170, 120, "#c9a36b");
      stroke(ctx, [[1150, 1250], [1300, 1230], [1420, 1255]], 10, "#d6332f");
      const arrive = 2.4;
      const x = 380 + 320 * easeInOutQ(Math.min(1, t / arrive));
      const g = walk(t, 1.2, 0.35 * (1 - clamp01((t - arrive + 0.4) / 0.4)));
      const point = easeOut((t - arrive) / 0.6);
      worker(ctx, x, 1260, 1, v.look, { lean: 0.1, ...g, armF: [g.armF[0] * (1 - point) + 1.25 * point, 0.4 - 0.25 * point], head: 0.25 }, t, { talk: t > arrive });
      tick(ctx, 1600, 760, pop(t, 1.6));
    },
  },
  ppe: {
    bg: "openoffice",
    draw(ctx, t, v) {
      const g1 = t > 0.8;
      const g2 = t > 1.6;
      worker(ctx, 960, 1270, 1, v.look, { armF: [0.3 + wave(t, 0.5) * 0.05, 1.4], armB: [0.2, 1.2], head: -0.05 }, t, {
        gloves: g1 ? NITRILE : v.look.skin,
        goggles: g2,
        s: 1.15,
      });
      tick(ctx, 1330, 520, pop(t, 0.8));
      tick(ctx, 1460, 680, pop(t, 1.6));
      tick(ctx, 1330, 840, pop(t, 2.4));
    },
  },
  chemical: {
    bg: "kitchen",
    draw(ctx, t, v) {
      worker(ctx, 700, 1260, 1, v.look, { armF: [1.35, 0.15], armB: [0.4, 0.9], lean: 0.05 }, t, {
        goggles: true,
        gloves: NITRILE,
        hand: (c, x, y) => sprayBottle(c, x + 10, y - 40),
      });
      if (wave(t, 0.9) > -0.2) mist(ctx, 990, 740, t);
      ctx.save();
      ctx.translate(1360, 560);
      ctx.rotate(Math.PI / 4);
      shape(ctx, "#fff", () => ctx.rect(-80, -80, 160, 160), 10);
      ctx.restore();
      ctx.strokeStyle = "#d6332f";
      ctx.lineWidth = 12;
      ctx.save();
      ctx.translate(1360, 560);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-70, -70, 140, 140);
      ctx.restore();
      ctx.fillStyle = INK;
      ctx.font = "900 110px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", 1360, 600);
    },
  },
  evacuate: {
    bg: "corridor",
    draw(ctx, t, v) {
      // flashing alarm and exit sign
      if (Math.floor(t * 3) % 2 === 0) {
        ctx.fillStyle = "rgba(255,60,40,0.18)";
        ctx.fillRect(0, 0, W, H);
      }
      shape(ctx, "#1e9b4f", () => rr(ctx, 1300, 480, 300, 130, 12));
      ctx.fillStyle = "#fff";
      ctx.font = "800 64px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXIT →", 1450, 568);
      const x = ((t * 220 + 700) % 2700) - 400; // wraps round while off screen
      worker(ctx, x, 1260, 1, v.look, { lean: 0.18, ...walk(t, 2, 0.6) }, t);
      worker(ctx, x - 330, 1250, 1, v.look2, { lean: 0.18, ...walk(t + 0.3, 2, 0.6) }, t + 1, { s: 0.95 });
    },
  },
  phone: {
    bg: "office",
    draw(ctx, t, v) {
      // phone held to the ear with the far hand, so the face stays clear
      worker(ctx, 900, 1260, 1, v.look, { armB: [3.0, 2.12], armF: [0.35 + wave(t, 0.7) * 0.1, 0.9] }, t, {
        talk: true,
        backHand: (c, x, y) => shape(c, "#2b2b30", () => rr(c, x + 4, y - 74, 34, 84, 10), 5),
      });
      bubble(ctx, 1280, 560, "999", pop(t, 0.4), 260);
    },
  },
  sharps: {
    bg: "washroom",
    draw(ctx, t, v) {
      shape(ctx, "#f2c230", () => rr(ctx, 1180, 900, 220, 300, 14));
      shape(ctx, "#d6332f", () => rr(ctx, 1170, 870, 240, 50, 10));
      ctx.fillStyle = INK;
      ctx.font = "800 40px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SHARPS", 1290, 1050);
      const reach = 0.5 + 0.5 * wave(t, 0.5);
      worker(ctx, 820, 1260, 1, v.look, { lean: 0.2, armF: [1.0 + reach * 0.6, 0.3], armB: [0.3, 0.6] }, t, {
        gloves: NITRILE,
        hand: (c, x, y) => stroke(c, [[x, y - 10], [x + 70, y - 40]], 6, "#bfc5cc"),
      });
      tick(ctx, 1560, 640, pop(t, 2));
    },
  },
  lifting: {
    bg: "openoffice",
    draw(ctx, t, v) {
      // squat down, then stand up with the box held close
      const u = (Math.sin(((t % 4) / 4) * Math.PI * 2 - Math.PI / 2) + 1) / 2; // 0 standing .. 1 squat
      const pose = {
        lean: 0.15 + u * 0.25,
        legF: [0.2 + u * 1.2, -u * 2.0],
        legB: [-0.1 + u * 1.0, -u * 1.9],
        armF: [0.6 + u * 0.3, 0.9],
        armB: [0.5 + u * 0.3, 0.9],
      };
      worker(ctx, 860, 1260, 1, v.look, pose, t, {
        hand: (c, x, y) => box(c, x - 40, y - 120, 200, 160),
      });
      tick(ctx, 1460, 640, u < 0.2 ? pop(t % 4, 3.2) : 0);
    },
  },
  electric: {
    bg: "openoffice",
    draw(ctx, t, v) {
      // a cleaner checks the vacuum cleaner's cable before plugging it in
      shape(ctx, "#f1f1f1", () => rr(ctx, 1560, 1000, 90, 80, 10)); // socket
      ctx.fillStyle = INK;
      ctx.fillRect(1590, 1025, 8, 22);
      ctx.fillRect(1612, 1025, 8, 22);
      stroke(ctx, [[560, 1150], [760, 1230], [1100, 1215], [1400, 1240]], 12, "#2b2b30");
      shape(ctx, "#d6332f", () => rr(ctx, 380, 1030, 200, 220, 60)); // vacuum body
      shape(ctx, "#2b2b30", () => ell(ctx, 420, 1250, 26, 26));
      shape(ctx, "#2b2b30", () => ell(ctx, 540, 1250, 26, 26));
      stroke(ctx, [[480, 1040], [560, 860]], 14, "#8a96a3");
      const mx = 760 + (wave(t, 0.3) + 1) * 300;
      worker(ctx, mx - 140, 1260, 1, v.look, { lean: 0.5, armF: [1.2, 0.5], armB: [0.8, 0.6], legF: [0.5, -0.7], legB: [-0.1, -0.4] }, t, {
        hand: (c, x, y) => {
          shape(c, "rgba(200,235,255,0.5)", () => ell(c, x + 70, y + 30, 46, 46), 8);
        },
      });
      tick(ctx, 1500, 640, pop(t, 2.4));
    },
  },
  ladder: {
    bg: "openoffice",
    zoom: 1.15,
    draw(ctx, t, v) {
      const lx = 900;
      for (const dx of [0, 200]) stroke(ctx, [[lx + dx, 1260], [lx + dx + 40, 600]], 18, "#8a96a3");
      for (let i = 1; i < 7; i++) stroke(ctx, [[lx + i * 5, 1260 - i * 95], [lx + 200 + i * 5, 1260 - i * 95]], 12, "#8a96a3");
      worker(ctx, lx + 110, 1260 - 2 * 95, 1, v.look, { armF: [2.4 + wave(t, 0.6) * 0.1, 0.4], armB: [2.2, 0.4], legF: [0.1, 0], legB: [-0.1, 0] }, t, { s: 0.95 });
      worker(ctx, lx - 250, 1260, 1, v.look2, { armF: [1.2, 0.3], armB: [1.0, 0.4] }, t, { s: 1 });
      tick(ctx, 1500, 500, pop(t, 1.8));
    },
  },
  ventilate: {
    bg: "office",
    draw(ctx, t, v) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const p = (t * 0.6 + i / 4) % 1;
        ctx.globalAlpha = 1 - p;
        ctx.beginPath();
        ctx.arc(1320 - p * 500, 300 + i * 90, 50, 0, Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      worker(ctx, 900, 1260, 1, v.look, { armF: [2.3, 0.3], armB: [0.2, 0.3], head: -0.1 }, t, {});
    },
  },
  handwash: {
    bg: "kitchen",
    draw(ctx, t, v) {
      worker(ctx, 1320, 1260, 1, v.look, { armF: [1.2 + wave(t, 2) * 0.12, 0.8], armB: [1.0 - wave(t, 2) * 0.12, 0.9], lean: 0.1 }, t);
      for (let i = 0; i < 9; i++) {
        const p = (t * 0.7 + i / 9) % 1;
        shape(ctx, "rgba(255,255,255,0.8)", () => ell(ctx, 1540 + Math.sin(i * 3) * 80, 640 - p * 300, 12 + (i % 3) * 6, 12 + (i % 3) * 6), 3);
      }
      stroke(ctx, [[1610, 640], [1610, 660 + ((t * 300) % 30)]], 8, "#8fd0ff");
    },
  },
  waste: {
    bg: "openoffice",
    draw(ctx, t, v) {
      shape(ctx, "#4c7a4c", () => rr(ctx, 1150, 880, 280, 380, 18));
      shape(ctx, "#3d653d", () => rr(ctx, 1130, 850 - Math.max(0, wave(t, 0.5)) * 40, 320, 50, 10));
      const u = (wave(t, 0.5) + 1) / 2;
      worker(ctx, 820, 1260, 1, v.look, { armF: [0.5 + u * 0.8, 0.3], armB: [0.3, 0.4] }, t, {
        gloves: NITRILE,
        hand: (c, x, y) => shape(c, "#2b2b30", () => ell(c, x + 30, y + 40, 60, 70)),
      });
    },
  },
  wipe: {
    bg: "washroom",
    draw(ctx, t, v) {
      const c = v.colour || "#2f6fd6";
      const s = wave(t, 1.1);
      worker(ctx, 1240, 1260, 1, v.look, { armF: [1.5 + s * 0.15, 0.2 + s * 0.2], armB: [0.4, 0.6], lean: 0.12 }, t, {
        gloves: NITRILE,
        hand: (cx, x, y) => shape(cx, c, () => rr(cx, x - 30, y - 20, 70, 50, 10), 5),
      });
      sparkle(ctx, 1560, 520, t, 0);
      sparkle(ctx, 1720, 600, t, 2);
    },
  },
  report: {
    bg: "office",
    draw(ctx, t, v) {
      worker(ctx, 640, 1260, 1, v.look, { armF: [1.0 + wave(t, 1.3) * 0.2, 1.0], armB: [0.2, 0.3] }, t, { talk: true });
      worker(ctx, 1240, 1260, -1, v.look2, { armF: [1.1, 1.3], armB: [0.2, 0.3] }, t + 0.7, {
        tabard: false,
        hand: (c, x, y) => {
          shape(c, "#a9865c", () => rr(c, x - 40, y - 110, 100, 130, 8), 5);
          shape(c, "#fff", () => rr(c, x - 30, y - 96, 80, 104, 4), 3);
        },
      });
      bubble(ctx, 860, 560, "!", pop(t, 0.5), 140);
      tick(ctx, 1500, 520, pop(t, 2.2));
    },
  },
  training: {
    bg: "office",
    draw(ctx, t, v) {
      shape(ctx, "#ffffff", () => rr(ctx, 1040, 420, 560, 360, 12), 8);
      ctx.fillStyle = "#1f7a4d";
      ctx.fillRect(1070, 450, 500, 56);
      ctx.fillStyle = "#c9d3da";
      for (let i = 0; i < 4; i++) ctx.fillRect(1070, 540 + i * 56, 520 * Math.min(1, clamp01(t - 0.3 - i * 0.4) * 1.5), 24);
      worker(ctx, 820, 1260, 1, v.look, { armF: [2.2, 0.3], armB: [0.2, 0.3] }, t, { talk: true });
      tick(ctx, 1560, 820, pop(t, 2.2));
    },
  },
  mewp: {
    bg: "openoffice",
    zoom: 1.02,
    draw(ctx, t, v) {
      // the platform rises, then the cleaner (harness clipped to the rail) cleans the high glazing
      const rise = easeOut((t - 0.2) / 2.2);
      const top = 1180 - rise * 330; // platform floor (kept low enough to stay in shot)
      shape(ctx, "#f2c230", () => rr(ctx, 560, 1170, 700, 90, 12)); // base
      for (const x of [620, 1200]) shape(ctx, "#2b2b30", () => ell(ctx, x, 1262, 34, 34));
      const n = 3;
      const step = (1170 - (top + 40)) / n;
      for (let i = 0; i < n; i++) {
        const y0 = 1170 - i * step;
        stroke(ctx, [[600, y0], [1220, y0 - step]], 18, "#8a96a3");
        stroke(ctx, [[1220, y0], [600, y0 - step]], 18, "#8a96a3");
      }
      shape(ctx, "#f2c230", () => rr(ctx, 540, top, 740, 46, 8)); // platform
      worker(ctx, 860, top, 1, v.look, { armF: [2.5 + wave(t, 1.1) * 0.25, 0.3], armB: [0.4, 0.5] }, t, {
        gloves: NITRILE,
        hand: (c, x, y) => shape(c, "#f2f2f2", () => rr(c, x - 10, y - 50, 70, 26, 8), 5),
      });
      // guardrails and harness line
      stroke(ctx, [[560, top], [560, top - 200], [1260, top - 200], [1260, top]], 12, "#e0a800");
      stroke(ctx, [[560, top - 100], [1260, top - 100]], 10, "#e0a800");
      ctx.strokeStyle = "#d6332f";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(850, top - 300);
      ctx.quadraticCurveTo(760, top - 150, 700, top - 200);
      ctx.stroke();
      sparkle(ctx, 1080, Math.max(140, top - 640), t, 1);
    },
  },
  extraction: {
    bg: "openoffice",
    draw(ctx, t, v) {
      const x = 700 + wave(t, 0.25) * 220;
      // freshly cleaned (darker) carpet behind the machine
      ctx.fillStyle = "rgba(40,60,80,0.25)";
      ctx.fillRect(Math.min(x, 480) + 60, 1180, Math.abs(x - 480) + 200, 90);
      shape(ctx, "#5a6573", () => rr(ctx, x + 120, 1080, 260, 160, 24)); // machine
      shape(ctx, "#d6332f", () => rr(ctx, x + 140, 1050, 220, 50, 14)); // tank lid
      shape(ctx, "#2b2b30", () => ell(ctx, x + 170, 1248, 26, 26));
      shape(ctx, "#2b2b30", () => ell(ctx, x + 330, 1248, 26, 26));
      stroke(ctx, [[x + 140, 1100], [x + 40, 880]], 14, "#8a96a3"); // handle
      stroke(ctx, [[x + 380, 1160], [x + 520, 1190], [x + 620, 1250]], 16, "#2a5aa8"); // hose
      worker(ctx, x - 120, 1260, 1, v.look, { lean: 0.15, ...walk(t, 0.9, 0.3), armF: [1.25, 0.2], armB: [1.1, 0.3] }, t, { gloves: NITRILE });
      wetFloorSign(ctx, 1640, 1260, 0.9);
    },
  },
  compactor: {
    bg: "corridor",
    draw(ctx, t, v) {
      shape(ctx, "#8e99a4", () => rr(ctx, 1000, 520, 620, 740, 14)); // machine
      shape(ctx, "#5d6673", () => rr(ctx, 1060, 600, 380, 300, 10)); // chute door
      ctx.save();
      ctx.beginPath();
      ctx.rect(1060, 900, 380, 40);
      ctx.clip();
      for (let i = -2; i < 14; i++) {
        ctx.fillStyle = i % 2 ? "#2b2b30" : "#f2c230";
        ctx.beginPath();
        ctx.moveTo(1060 + i * 30, 940);
        ctx.lineTo(1090 + i * 30, 900);
        ctx.lineTo(1120 + i * 30, 900);
        ctx.lineTo(1090 + i * 30, 940);
        ctx.fill();
      }
      ctx.restore();
      shape(ctx, "#dfe3e8", () => rr(ctx, 1480, 620, 110, 200, 10), 5); // control panel
      shape(ctx, "#2e9e57", () => ell(ctx, 1535, 670, 24, 24), 5);
      const pressing = t % 4 > 2.6;
      shape(ctx, pressing ? "#ff6a5f" : "#d6332f", () => ell(ctx, 1535, 740, 24, 24), 5);
      shape(ctx, "#f2c230", () => rr(ctx, 1080, 380, 340, 110, 10)); // DANGER sign
      ctx.fillStyle = INK;
      ctx.font = "900 58px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DANGER", 1250, 455);
      const u = clamp01(((t % 4) - 0.4) / 1.4);
      worker(ctx, 760, 1260, 1, v.look, { armF: pressing ? [1.6, 0.1] : [0.6 + u * 1.0, 0.3], armB: [0.3, 0.4], lean: 0.05 }, t, {
        gloves: NITRILE,
        hand: pressing ? null : (c, x, y) => shape(c, "#2b2b30", () => ell(c, x + 30, y + 40, 56, 66)),
      });
    },
  },
  window: {
    bg: "openoffice",
    draw(ctx, t, v) {
      // squeegee on an extendable pole, from the ground
      const sx = 860 + wave(t, 0.45) * 220;
      const sy = 300 + (t * 40) % 220;
      worker(ctx, 760, 1260, 1, v.look, { armF: [2.2, 0.4], armB: [1.9, 0.6], head: -0.25 }, t, { gloves: NITRILE });
      stroke(ctx, [[880, 760], [sx, sy]], 12, "#8a96a3");
      shape(ctx, "#2b2b30", () => rr(ctx, sx - 70, sy - 14, 140, 24, 6), 5);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(sx - 70, 120, 140, sy - 130); // clean streak
      for (let i = 0; i < 5; i++) {
        const p = (t * 0.8 + i / 5) % 1;
        ctx.fillStyle = "rgba(120,180,230,0.8)";
        ctx.beginPath();
        ell(ctx, sx - 50 + i * 25, sy + 20 + p * 300, 6, 10);
        ctx.fill();
      }
      sparkle(ctx, sx + 120, sy - 60, t, 2);
    },
  },
  briefing: {
    bg: "openoffice",
    draw(ctx, t, v) {
      // a supervisor with a clipboard briefs a cleaner before the shift
      const turn = Math.floor(t / 3.2) % 2; // they take turns to talk
      worker(ctx, 1130, 1260, 1, v.look, { armF: [0.35, 0.6], armB: [0.2, 0.3], head: turn ? 0.06 : -0.02 }, t, { talk: turn === 1 });
      worker(ctx, 1520, 1260, -1, v.look2, { armF: [1.1, 1.3], armB: [0.25, 0.5] }, t + 0.7, {
        tabard: false,
        talk: turn === 0,
        hand: (c, x, y) => {
          shape(c, "#a9865c", () => rr(c, x - 40, y - 110, 100, 130, 8), 5);
          shape(c, "#fff", () => rr(c, x - 30, y - 96, 80, 104, 4), 3);
          c.fillStyle = "#c9d3da";
          for (let i = 0; i < 4; i++) c.fillRect(x - 20, y - 82 + i * 22, 60, 8);
        },
      });
    },
  },
  thumbs: {
    bg: "openoffice",
    draw(ctx, t, v) {
      worker(ctx, 860, 1260, 1, v.look, { armF: [1.6, 1.4 + wave(t, 0.8) * 0.05], armB: [0.2, 0.3] }, t, {
        hand: (c, x, y) => shape(c, v.look.skin, () => rr(c, x - 10, y - 60, 22, 50, 10), 5),
      });
      tick(ctx, 1300, 520, pop(t, 0.4));
    },
  },
};

export const SCENE_NAMES = Object.keys(SCENES);

/** Pick the people for a video: two different looks, chosen by a number. */
export function cast(seed) {
  const a = LOOKS[seed % LOOKS.length];
  const b = LOOKS[(seed + 1) % LOOKS.length];
  return { look: a, look2: b };
}

export function sceneVariant(seed, text) {
  return { ...cast(seed), colour: namedColour(text) };
}

export function drawScene(ctx, name, t, variant) {
  const sc = SCENES[name];
  ctx.save();
  // Camera close to the people (like the reference style), slowly pushing in.
  // Working-at-height scenes need a wider shot to keep the person in frame.
  const z = (sc.zoom ?? 1.32) + 0.05 * easeOut(t / 6);
  ctx.translate(W / 2, H * 0.97);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H * 0.97);
  ctx.drawImage(background(sc.bg), 0, 0);
  sc.draw(ctx, t, variant);
  ctx.restore();
}
