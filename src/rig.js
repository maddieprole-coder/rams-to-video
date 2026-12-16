// The character rig: front-facing (three-quarter) office cleaner in a clean
// educational illustration style (inspired by professional safety / public-health
// animations). Soft outlines, restrained shading, balanced proportions,
// rounded shapes and a soft contact shadow.
//
// Arms are posed by hand targets (two-bone IK, elbows always bend outward),
// so a scene says "right hand on the mop handle here" rather than angles.
// Everything is a pure function of t, so every frame can be drawn on its own.
//
// person(ctx, o) draws one person standing on the floor at (o.x, o.y) and
// returns the world positions of the hands and head, so scenes can hang
// props on them.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Mix a hex colour toward black (amt < 0) or white (amt > 0). amt in -100..100. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => clamp(Math.round(amt < 0 ? c * (1 + amt / 100) : c + (255 - c) * (amt / 100)), 0, 255);
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
// Softer outlines for a cleaner educational illustration look (less harsh cartoon edge)
const line = (fill) => shade(fill, -32);

/** Fill a path with a clean outline in a darker tone of the same colour. */
export function paint(ctx, fill, path, lw = 3.2) {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = line(fill);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

/** Soft shading (reduced intensity for cleaner educational style). */
export function celShade(ctx, path, x0, amount = 0.07) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  ctx.fillStyle = `rgba(20,30,50,${amount})`;
  ctx.fillRect(x0, -2000, 2000, 4000);
  ctx.restore();
}

/** A limb: a thick rounded line through points, with a thin darker edge. */
export function limb(ctx, pts, width, colour, cap = "round") {
  ctx.lineCap = cap;
  ctx.lineJoin = "round";
  for (const [w, c] of [
    [width + 6, line(colour)],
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

/**
 * Two-bone IK: shoulder S, hand target P, bone lengths a, b. side -1 (viewer's
 * left arm) or 1. Elbows hang outward and down, like real ones. The choice
 * between the two possible elbows is blended (not switched), so an arm never
 * flips from one frame to the next.
 */
function ik(S, P, a, b, side) {
  let dx = P[0] - S[0];
  let dy = P[1] - S[1];
  let d = Math.hypot(dx, dy);
  const max = a + b - 0.5;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  // A hand close to the shoulder is reached by bringing the forearm toward the
  // viewer, not by sticking the elbow out sideways: shorten (foreshorten) the
  // bones so the arm only bends as much as it would seen from the front.
  // (kept to a gentle bend, so an elbow never sticks out in a sharp point)
  const relaxed = (a + b) * 0.93;
  if (d < relaxed) {
    const k = clamp(d / relaxed, 0.35, 1);
    a *= k;
    b *= k;
  }
  const ang = Math.atan2(dy, dx);
  const A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d || 1), -1, 1));
  // which side of the shoulder-hand line the elbow goes: the one more outward and lower
  const n = [-Math.sin(ang), Math.cos(ang)]; // normal for +A
  const pref = n[0] * side * 0.5 + n[1] * 1.0;
  const k = Math.tanh(pref * 5);
  const ea = ang + A * k;
  const E = [S[0] + Math.cos(ea) * a, S[1] + Math.sin(ea) * a];
  return { E, H: [S[0] + dx, S[1] + dy] };
}

/** Small deterministic noise from a number. */
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// Body measurements, in pixels at s = 1 (origin at the feet, y up is negative).
// Tuned for a cleaner educational look: slightly larger head, more balanced
// adult proportions, less elongated torso (closer to SafeConsume-style illustration).
const M = { hip: 238, torso: 188, upper: 108, fore: 104, head: 92 };

/**
 * Draw a person. Options (all but x, y, look optional):
 *  x, y        where the feet stand (world)
 *  s           scale
 *  look        { skin, hair, hairStyle, glasses, tabard, top, trousers, shoes }
 *  t           time (drives breathing, blinking, talking)
 *  face        -1..1: turn the face to the viewer's left/right (three-quarter view)
 *  lookAt      [x, y] world point the eyes look at (also turns the face a little)
 *  handL/R     [x, y] world hand targets (L = the arm on the viewer's left)
 *  crouch      0..1 bend the knees and lower the body
 *  sit         true: sit on the floor (one knee up); "out": both legs out
 *  walk        walk-cycle phase (any number; one cycle per 1.0), or null
 *  talk        true to move the mouth
 *  mood        "smile" | "happy" | "o" | "worried" | "flat"
 *  tabard      false for a supervisor's plain top
 *  gloves      glove colour (null = bare hands)
 *  goggles, earDefenders, harness   PPE to wear
 *  lean        -1..1 lean the upper body toward the viewer's left/right (to reach)
 *  gloves      glove colour for both hands, or [left, right] (null = bare)
 *  thumbsUp    "L" or "R": that hand gives a thumbs up
 *  rolled      "L", "R" or "both": sleeves rolled up to the elbow
 *  injury      { arm: "L"|"R", kind: "burn"|"cut"|"rash"|"bruise", amt, dressed } on a forearm,
 *              or { back: "L"|"R", amt } / { ankle: "L"|"R", amt } for a strain or sprain
 *  hold(ctx, h)  draw props held in the hands (called before the hands are drawn)
 */
/*
 * Pose smoothing. A scene is a pure function of t, so poses can jump: a hand
 * snaps from a box to the hip, a crouch starts at full speed. drawScene first
 * draws the scene a few times just before and after t with poseFilter set to
 * "record" (on a canvas that draws nothing), then draws for real in "apply"
 * mode: each person's hands, crouch, lean, face and walk are averaged over
 * those moments, so every move eases in and out and starts a little early.
 */
let PF = null;
export function poseFilter(f) {
  PF = f;
}
function poseSlot(look) {
  if (!PF) return null;
  const id = look.seed ?? 1;
  const n = PF.counts.get(id) || 0;
  PF.counts.set(id, n + 1);
  const key = id + ":" + n;
  if (PF.mode === "record") {
    const rec = {};
    PF.map.set(key, rec);
    return { rec };
  }
  const got = PF.samples.map((m) => ({ r: m.map.get(key), w: m.w })).filter((g) => g.r);
  return got.length ? { got } : null;
}
// weighted average of one recorded number (missing samples use `now`)
function avgNum(got, k, now) {
  let a = 0;
  let w = 0;
  for (const g of got) {
    a += (g.r[k] ?? now) * g.w;
    w += g.w;
  }
  return a / w;
}

export function person(ctx, o) {
  const { x, y, s = 1, look, t = 0 } = o;
  const seed = (look.seed ?? 1) * 7.31;
  const sit = !!o.sit;
  const slot = poseSlot(look);
  const rec = slot && slot.rec;
  const got = slot && slot.got;
  let crouch = sit ? 0 : clamp(o.crouch || 0, 0, 1);
  if (rec) rec.crouch = crouch;
  if (got && !sit) crouch = clamp(avgNum(got, "crouch", crouch), 0, 1);
  const walking = o.walk != null;
  if (rec) rec.walk = walking ? 1 : 0;
  // how far into walking: legs and arms ease between standing and striding
  const wa = got && walking ? Math.max(0.25, avgNum(got, "walk", 1)) : 1;
  // Stronger, more natural breathing + subtle idle weight shift when standing
  const breathe = Math.sin(t * TAU * 0.22 + seed);
  const idleSway = walking ? 0 : 2.2 * Math.sin(t * TAU * 0.31 + seed * 1.3);
  // Walk cycle (phase 0..1 per two steps). Each foot is planted for 60% of
  // the cycle and slides back under the body at exactly the walking speed (so
  // it stays still on the floor), then swings forward in a lifted arc. The
  // body is lowest as each foot lands and highest as the legs pass.
  const dir = o.walkDir ?? (Math.sign(o.face || 0) || 1);
  const STEP = 240; // body travel per cycle (walkAt's stride)
  const legPhase = (sd) => (((o.walk || 0) + (sd > 0 ? 0.5 : 0)) % 1 + 1) % 1;
  const footWalk = (sd) => {
    const p = legPhase(sd);
    const half = STEP * 0.3; // foot runs from +half to -half while planted
    if (p < 0.6) return { x: wa * dir * (half - (p / 0.6) * 2 * half), lift: 0, swing: 0 };
    const u = (p - 0.6) / 0.4;
    const e = u * u * (3 - 2 * u);
    // Slightly higher foot lift + smoother swing for less stiff locomotion
    return { x: wa * dir * (-half + e * 2 * half), lift: wa * Math.sin(u * Math.PI) * 42, swing: wa * Math.sin(u * Math.PI) };
  };
  // More natural vertical bob and lateral weight transfer
  const bob = walking ? wa * (9 * Math.cos(o.walk * TAU * 2) - 1.5) : breathe * 1.8;
  const sway = walking ? wa * 9 * Math.sin(o.walk * TAU) : idleSway; // weight over the planted foot / idle sway

  // world <-> local
  const toLocal = (p) => [(p[0] - x) / s, (p[1] - y) / s];
  const toWorld = (p) => [x + p[0] * s, y + p[1] * s];

  const hipY = sit ? -44 : -M.hip + crouch * 150 + bob;
  // Stronger breathing movement on the shoulders + small idle lean
  const sh = hipY - M.torso - breathe * 4.5;
  // Head sits a bit higher relative to shoulders with the new proportions
  const headC = [0, sh - 96];

  // where the face points: given, or toward what the person looks at
  let face = o.face ?? 0;
  let eye = [0, 0];
  if (o.lookAt) {
    const L = toLocal(o.lookAt);
    const dx = L[0] - headC[0];
    const dy = L[1] - headC[1];
    const d = Math.hypot(dx, dy) || 1;
    eye = [dx / d, dy / d];
    if (o.face == null) face = clamp(dx / 700, -0.55, 0.55);
  } else eye = [face * 0.6, 0.05];
  if (rec) rec.face = face;
  if (got) face = avgNum(got, "face", face);
  // a little life: the head drifts and tilts (slightly more noticeable for less "statue" feel)
  const tilt = (o.tilt || 0) + 0.048 * Math.sin(t * TAU * 0.17 + seed) + (o.talk ? 0.032 * Math.sin(t * TAU * 1.05 + seed) : 0);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // soft contact shadow
  ctx.fillStyle = "rgba(20,30,50,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 120, 18, 0, 0, TAU);
  ctx.fill();

  // ---- legs ----
  const trousers = look.trousers;
  for (const sd of [-1, 1]) {
    let lift = 0;
    let swing = 0;
    let kneeFwd = 0;
    if (walking) {
      const f = footWalk(sd);
      lift = f.lift;
      swing = f.x;
      kneeFwd = f.swing; // the knee bends forward as the leg swings through
    }
    const Hp = [sd * 30 + sway, hipY + 20];
    let F = [sd * (36 + crouch * 26) + swing * 0.62, -lift];
    // seen three-quarter on, a step reads mostly as the feet moving across the frame
    let K = [(Hp[0] + F[0]) / 2 + sd * crouch * 44 + dir * kneeFwd * 26, (Hp[1] + F[1]) / 2 - lift * 0.35 - crouch * 10 - kneeFwd * 8];
    if (sit) {
      // sitting on the floor: legs out in front, one knee drawn up unless o.sit says "out"
      const up = o.sit === "out" ? 0 : sd < 0 ? 1 : 0.25;
      F = [sd * (150 - up * 50), 2];
      K = [sd * (95 - up * 10), -26 - up * 70];
    }
    // shoe first (front view: a rounded toe with a sole), turned the way the person faces
    shoe(ctx, F[0] + sd * 4 + face * 12, F[1], look.shoes || "#2a2d34", face, sd);
    // then the trouser leg, its hem over the top of the shoe
    limb(ctx, [Hp, K, [F[0], F[1] - 26]], 46, sd > 0 ? shade(trousers, -8) : trousers, "butt");
    if (o.injury && o.injury.ankle === (sd < 0 ? "L" : "R")) {
      // a swollen ankle: puffy skin above the shoe and a glow
      paint(ctx, look.skin, () => ctx.ellipse(F[0], F[1] - 30, 30, 16, 0, 0, TAU), 3);
      ctx.fillStyle = "rgba(220,80,70,0.35)";
      ctx.beginPath();
      ctx.ellipse(F[0], F[1] - 30, 24, 11, 0, 0, TAU);
      ctx.fill();
      pain(ctx, F[0], F[1] - 30, 70, t, o.injury.amt ?? 1);
    }
  }

  // ---- upper body, leaning about the hips ----
  let leanIn = clamp(o.lean || 0, -1, 1);
  if (rec) rec.lean = leanIn;
  if (got) leanIn = avgNum(got, "lean", leanIn);
  const lean = leanIn * 0.16;
  ctx.save();
  ctx.translate(0, hipY + 30);
  ctx.rotate(lean);
  ctx.translate(0, -hipY - 30);
  const rot = (p) => {
    const dx = p[0];
    const dy = p[1] - (hipY + 30);
    return [dx * Math.cos(lean) - dy * Math.sin(lean), hipY + 30 + dx * Math.sin(lean) + dy * Math.cos(lean)];
  };
  const top = look.top;
  // ---- arms (IK to the hand targets) ----
  // Anchors on the body, in world space, so a scene can say "phone at the right ear".
  const anchors = {
    earL: toWorld(rot([headC[0] - M.head * 0.92 + face * 14, headC[1] + 10])),
    earR: toWorld(rot([headC[0] + M.head * 0.92 + face * 14, headC[1] + 10])),
    mouth: toWorld(rot([headC[0] + face * 20, headC[1] + 40])),
    chest: toWorld(rot([0, sh + 95])),
    waist: toWorld(rot([0, hipY + 10])),
    hipL: toWorld([-90, hipY + 10]),
    hipR: toWorld([90, hipY + 10]),
    head: toWorld(rot(headC)),
  };
  // Slightly larger idle hand motion so standing characters feel less frozen
  const idle = (k) => [4.5 * Math.sin(t * TAU * 0.29 + seed + k), 5.5 * Math.sin(t * TAU * 0.37 + seed * 2 + k)];
  // arms swing opposite the legs: the arm on the side of the back foot comes forward
  // Stronger opposite-arm swing for more natural walking
  const swingArm = (sd) => (walking ? -wa * Math.sin((o.walk + (sd > 0 ? 0.5 : 0)) * TAU + 0.6) * 1.25 : 0);
  const rest = (sd) => {
    const i = idle(sd);
    const sw = swingArm(sd);
    const fwd = Math.max(0, sw); // swinging forward: the elbow bends and the hand rises
    return [sd * (80 + crouch * 30) + i[0] + sw * dir * 30 + sway * 0.5, hipY + 2 + i[1] - Math.abs(sw) * 10 - fwd * 18];
  };
  const target = (p, sd) => {
    if (typeof p === "function") p = p(anchors);
    if (typeof p === "string") p = anchors[p];
    const L = p ? toLocal(p) : null;
    const k = sd < 0 ? "hl" : "hr";
    if (rec) rec[k] = L;
    const i = idle(sd + 3);
    const here = L ? [L[0] + i[0] * 0.4, L[1] + i[1] * 0.4] : rest(sd);
    handAtRest[k] = !L;
    if (!got) return here;
    // ease between where the hand was and where it is going (a hand at rest
    // counts as the rest pose now, so the arm swings down and back up smoothly)
    let ax = 0;
    let ay = 0;
    let w = 0;
    // and how fast it is moving (a weighted slope over the samples), so the
    // wrist can trail behind a quick move and catch up after it
    let vx = 0;
    let vy = 0;
    let vw = 0;
    for (const g of got) {
      const q = g.r[k] === undefined ? here : g.r[k] ? [g.r[k][0] + i[0] * 0.4, g.r[k][1] + i[1] * 0.4] : rest(sd);
      ax += q[0] * g.w;
      ay += q[1] * g.w;
      w += g.w;
      vx += g.w * g.dt * (q[0] - here[0]);
      vy += g.w * g.dt * (q[1] - here[1]);
      vw += g.w * g.dt * g.dt;
    }
    if (vw > 0) handVel[k] = [vx / vw, vy / vw];
    return [ax / w, ay / w];
  };
  const handAtRest = {};
  const handVel = { hl: [0, 0], hr: [0, 0] };
  const tl = target(o.handL, -1);
  const tr = target(o.handR, 1);
  // shoulders follow the hands a little: they lift when a hand goes up and
  // come forward (inward) when a hand reaches across, so the body moves with the arm
  const shoulder = (sd, T) => {
    const S0 = rot([sd * 62, sh + 22]);
    const up = clamp((S0[1] + 40 - T[1]) / 200, 0, 1); // hand above chest
    const across = clamp((sd * (S0[0] - T[0])) / 160, 0, 1); // hand reaching to the other side
    const far = clamp((Math.hypot(T[0] - S0[0], T[1] - S0[1]) - 170) / 60, 0, 1); // nearly full reach
    const dir = [T[0] - S0[0], T[1] - S0[1]];
    const dl = Math.hypot(dir[0], dir[1]) || 1;
    return [S0[0] - sd * across * 10 + (dir[0] / dl) * far * 10, S0[1] - up * 12 + (dir[1] / dl) * far * 6];
  };
  const SL = shoulder(-1, tl);
  const SR = shoulder(1, tr);
  const armL = ik(SL, tl, M.upper, M.fore, -1);
  const armR = ik(SR, tr, M.upper, M.fore, 1);
  // First pass: the whole arms, behind the body, so each arm comes out from
  // behind the shoulder (drawn without the lean, as the arm points are already leaned).
  ctx.save();
  ctx.translate(0, hipY + 30);
  ctx.rotate(-lean);
  ctx.translate(0, -hipY - 30);
  const inj = o.injury || null; // { arm: "L" | "R", kind, amt, dressed } or { back | ankle: "L" | "R", amt }
  const bareL = (o.rolled === "L" || o.rolled === "both" || (inj && inj.arm === "L")) && look.skin;
  const bareR = (o.rolled === "R" || o.rolled === "both" || (inj && inj.arm === "R")) && look.skin;
  arm(ctx, SL, armL, top, bareL);
  arm(ctx, SR, armR, shade(top, -6), bareR);
  ctx.restore();
  const torsoPath = () => {
    ctx.moveTo(-74, sh + 26);
    ctx.quadraticCurveTo(-74, sh - 4, -44, sh - 6);
    ctx.lineTo(44, sh - 6);
    ctx.quadraticCurveTo(74, sh - 4, 74, sh + 26);
    ctx.lineTo(68, hipY + 30);
    ctx.quadraticCurveTo(0, hipY + 44, -68, hipY + 30);
    ctx.closePath();
  };
  paint(ctx, top, torsoPath);
  celShade(ctx, torsoPath, 34);
  // neck
  paint(ctx, look.skin, () => ctx.roundRect(-17, sh - 38, 34, 40, 12), 3);
  ctx.fillStyle = "rgba(60,30,20,0.15)";
  ctx.fillRect(-17, sh - 12, 34, 12);

  if (o.tabard !== false) {
    const tab = look.tabard;
    const tabPath = () => {
      ctx.moveTo(-58, sh - 2);
      ctx.lineTo(-20, sh - 2);
      ctx.lineTo(0, sh + 40);
      ctx.lineTo(20, sh - 2);
      ctx.lineTo(58, sh - 2);
      ctx.quadraticCurveTo(66, sh + 60, 64, hipY + 62);
      ctx.quadraticCurveTo(0, hipY + 72, -64, hipY + 62);
      ctx.quadraticCurveTo(-66, sh + 60, -58, sh - 2);
      ctx.closePath();
    };
    paint(ctx, tab, tabPath);
    celShade(ctx, tabPath, 30, 0.12);
    // piping, pocket and name badge
    ctx.strokeStyle = shade(tab, 35);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-50, hipY + 56);
    ctx.quadraticCurveTo(0, hipY + 64, 50, hipY + 56);
    ctx.stroke();
    paint(ctx, shade(tab, -10), () => ctx.roundRect(-46, hipY - 30, 42, 36, 7), 3);
    paint(ctx, "#ffffff", () => ctx.roundRect(18, sh + 42, 30, 20, 4), 2);
    ctx.fillStyle = tab;
    ctx.fillRect(23, sh + 48, 20, 4);
    // side ties
    ctx.fillStyle = shade(tab, -25);
    ctx.fillRect(-72, hipY - 10, 14, 10);
    ctx.fillRect(58, hipY - 10, 14, 10);
  } else {
    // supervisor: collar and buttons
    ctx.fillStyle = shade(top, 30);
    ctx.beginPath();
    ctx.moveTo(-24, sh - 4);
    ctx.lineTo(0, sh + 26);
    ctx.lineTo(24, sh - 4);
    ctx.fill();
    ctx.fillStyle = shade(top, -30);
    for (let i = 0; i < 4; i++) ctx.beginPath(), ctx.arc(0, sh + 50 + i * 40, 4, 0, TAU), ctx.fill();
  }
  if (o.harness) {
    ctx.strokeStyle = "#e0601f";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-42, sh);
    ctx.lineTo(30, hipY + 20);
    ctx.moveTo(42, sh);
    ctx.lineTo(-30, hipY + 20);
    ctx.moveTo(-66, hipY + 10);
    ctx.lineTo(66, hipY + 10);
    ctx.stroke();
  }

  // ---- head ----
  ctx.save();
  ctx.translate(headC[0], headC[1] + 40);
  ctx.rotate(tilt);
  ctx.translate(0, -40);
  drawHead(ctx, o, look, face, eye, t, seed);
  ctx.restore();
  ctx.restore(); // end of lean

  // Second pass: the arms again in front of the body (a hand can cross the
  // chest), leaving out a round area at each shoulder so the joint stays hidden
  // under the torso's own shoulder line.
  for (const [Sx, A, c, bare, sd] of [[SL, armL, top, bareL, "L"], [SR, armR, shade(top, -6), bareR, "R"]]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-3000, -3000, 6000, 6000);
    ctx.arc(Sx[0], Sx[1], 30, 0, TAU);
    ctx.clip("evenodd");
    arm(ctx, Sx, A, c, bare);
    ctx.restore();
    if (inj && inj.arm === sd) wound(ctx, A, inj.kind, inj.amt ?? 1, inj.dressed);
  }
  // where it hurts: the lower back, or an ankle
  if (inj && inj.back) {
    pain(ctx, inj.back === "L" ? -78 : 78, hipY - 20, 120, t, inj.amt ?? 1);
    pain(ctx, inj.back === "L" ? -78 : 78, hipY - 20, 60, t + 0.3, inj.amt ?? 1);
  }

  const hands = { L: toWorld(armL.H), R: toWorld(armR.H), head: anchors.head, ...anchors };
  if (o.hold) {
    ctx.restore(); // props are drawn in world coordinates
    o.hold(ctx, hands);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
  }
  const gl = Array.isArray(o.gloves) ? o.gloves : [o.gloves, o.gloves];
  const grip = Array.isArray(o.grip) ? o.grip : [o.grip, o.grip];
  // how each hand is held: curled round something (curl), hanging loose at the
  // side (relax), or open; both are eased like the pose, so a hand closes and
  // opens over a few frames instead of snapping
  const state = (sd, k) => {
    const g = !!(o.fist || grip[sd < 0 ? 0 : 1]);
    let curl = g ? 1 : 0;
    let relax = handAtRest[k] && !g ? 1 : 0;
    if (rec) (rec[k + "c"] = curl), (rec[k + "x"] = relax);
    if (got) (curl = avgNum(got, k + "c", curl)), (relax = avgNum(got, k + "x", relax));
    return { curl, relax, vel: handVel[k] };
  };
  hand(ctx, armL, -1, gl[0] || look.skin, o.thumbsUp === "L", state(-1, "hl"));
  hand(ctx, armR, 1, gl[1] || look.skin, o.thumbsUp === "R", state(1, "hr"));
  ctx.restore();
  return hands;
}

/**
 * An arm: a sleeve from shoulder to elbow and a slightly thinner forearm, drawn
 * as two rounded strokes (all outlines first, then all fills) so the shoulder
 * and elbow are always smooth round joints with no seams.
 */
function arm(ctx, S, a, sleeve, bare) {
  const { E, H } = a;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // bare: the sleeve is rolled up to the elbow, showing the forearm in skin colour
  // The elbow is a curve, not a corner: the stroke leaves the upper arm a
  // little before the elbow and joins the forearm a little after it.
  const ua = Math.hypot(E[0] - S[0], E[1] - S[1]) || 1;
  const fa = Math.hypot(H[0] - E[0], H[1] - E[1]) || 1;
  const r = Math.min(26, ua * 0.35, fa * 0.35);
  const A1 = [E[0] + ((S[0] - E[0]) * r) / ua, E[1] + ((S[1] - E[1]) * r) / ua];
  const B1 = [E[0] + ((H[0] - E[0]) * r) / fa, E[1] + ((H[1] - E[1]) * r) / fa];
  const whole = () => {
    ctx.beginPath();
    ctx.moveTo(S[0], S[1]);
    ctx.lineTo(A1[0], A1[1]);
    ctx.quadraticCurveTo(E[0], E[1], B1[0], B1[1]);
    ctx.lineTo(H[0], H[1]);
  };
  for (const pass of [0, 1]) {
    ctx.lineWidth = pass ? 30 : 37;
    ctx.strokeStyle = pass ? sleeve : line(sleeve);
    whole();
    ctx.stroke();
    if (bare) {
      // the forearm below the cuff, in skin
      ctx.lineWidth = pass ? 27 : 34;
      ctx.strokeStyle = pass ? bare : line(bare);
      ctx.beginPath();
      ctx.moveTo(B1[0], B1[1]);
      ctx.lineTo(H[0], H[1]);
      ctx.stroke();
    }
  }
  if (bare) {
    // the rolled cuff at the elbow
    const ang = Math.atan2(H[1] - E[1], H[0] - E[0]);
    ctx.save();
    ctx.translate(E[0] + Math.cos(ang) * 10, E[1] + Math.sin(ang) * 10);
    ctx.rotate(ang);
    paint(ctx, shade(sleeve, -6), () => ctx.roundRect(-11, -19, 22, 38, 9), 3);
    ctx.restore();
  }
}

/**
 * An injury drawn on the forearm, a little below the elbow: kind is "burn"
 * (red, blistered, with an angry halo), "cut" (a gash with a drop of blood),
 * "rash" (blotchy irritation from a chemical) or "bruise". amt 0..1 lets it
 * come up; dressed covers it (a plaster or a dressing).
 */
function wound(ctx, a, kind, amt = 1, dressed = false) {
  if (amt <= 0) return;
  const { E, H } = a;
  const ang = Math.atan2(H[1] - E[1], H[0] - E[0]);
  const u = 0.52;
  ctx.save();
  ctx.translate(E[0] + (H[0] - E[0]) * u, E[1] + (H[1] - E[1]) * u);
  ctx.rotate(ang);
  ctx.globalAlpha = Math.min(1, amt * 1.4);
  const k = 0.6 + 0.4 * amt;
  if (dressed) {
    if (kind === "cut") {
      // a fabric plaster with a pad and breathing holes
      paint(ctx, "#e8c39a", () => ctx.roundRect(-24, -10, 48, 20, 8), 2);
      paint(ctx, "#f6efe6", () => ctx.roundRect(-9, -8, 18, 16, 3), 0);
      ctx.fillStyle = "rgba(120,80,40,0.35)";
      for (const dx of [-17, -13, 13, 17]) for (const dy of [-4, 4]) ctx.fillRect(dx, dy, 2, 2);
    } else {
      // a clean dressing wrapped round the forearm
      paint(ctx, "#f4f6f8", () => ctx.roundRect(-30, -16, 60, 32, 6), 3);
      ctx.strokeStyle = "#d6dde3";
      ctx.lineWidth = 2;
      for (const dx of [-14, 0, 14]) (ctx.beginPath(), ctx.moveTo(dx - 6, -15), ctx.lineTo(dx + 6, 15), ctx.stroke());
    }
  } else if (kind === "burn") {
    // angry halo, raw centre, glossy blisters
    ctx.fillStyle = "rgba(235,110,95,0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * k, 17 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24 * k);
    g.addColorStop(0, "#c2312b");
    g.addColorStop(0.7, "#de5a48");
    g.addColorStop(1, "rgba(230,100,85,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 * k, 12.5 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [bx, by, r] of [[-9, -3, 5.5], [6, 2, 4.5], [14, -4, 3.5]]) {
      ctx.fillStyle = "#fbe0c4";
      ctx.strokeStyle = "rgba(160,60,40,0.6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx * k, by * k, r * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(bx * k - r * 0.35, by * k - r * 0.35, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "cut") {
    ctx.fillStyle = "rgba(225,110,100,0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8f1d1b";
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18 * k, -3);
    ctx.quadraticCurveTo(0, 3, 18 * k, -2);
    ctx.stroke();
    ctx.strokeStyle = "#d8423a";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // one drop of blood running down
    ctx.fillStyle = "#c22a25";
    ctx.beginPath();
    ctx.arc(4, 9 + 6 * amt, 3.5, 0, Math.PI * 2);
    ctx.moveTo(1, 8 + 6 * amt);
    ctx.lineTo(4, 1);
    ctx.lineTo(7, 8 + 6 * amt);
    ctx.fill();
  } else if (kind === "rash") {
    for (const [bx, by, r] of [[-16, -4, 7], [-4, 3, 9], [9, -5, 6], [18, 4, 7], [2, -8, 4], [-12, 7, 5]]) {
      ctx.fillStyle = "rgba(214,70,60,0.55)";
      ctx.beginPath();
      ctx.arc(bx, by, r * k, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "bruise") {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 * k);
    g.addColorStop(0, "rgba(90,60,140,0.85)");
    g.addColorStop(0.6, "rgba(110,80,150,0.55)");
    g.addColorStop(1, "rgba(160,150,90,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24 * k, 13 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A pulsing glow where something hurts (a strained back, a sprained ankle). */
function pain(ctx, x, y, r, t, amt = 1) {
  if (amt <= 0) return;
  const p = 0.65 + 0.35 * Math.sin(t * 5);
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(225,45,40,${0.8 * p * amt})`);
  g.addColorStop(0.45, `rgba(240,80,60,${0.45 * p * amt})`);
  g.addColorStop(1, "rgba(240,90,70,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** A finger or thumb: tapered shape for a cleaner silhouette. */
function digit(ctx, colour, x, y, ang, len, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, colour, () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(-w * 0.32, len * 0.85);
    ctx.quadraticCurveTo(0, len + w * 0.25, w * 0.32, len * 0.85);
    ctx.lineTo(w * 0.5, 0);
    ctx.closePath();
  }, 2.1);
  ctx.restore();
}

/**
 * Hand rewrite — cleaner proportions for educational safety style.
 * st.curl 0..1 → open to gripped
 * st.relax 0..1 → hanging at rest
 * st.vel → soft fingertip lag
 * thumbUp → raised thumb fist
 */
function hand(ctx, arm, side, colour, thumbUp, st = { curl: 0, relax: 0, vel: [0, 0] }) {
  const [hx, hy] = arm.H;
  const fore = Math.atan2(arm.H[1] - arm.E[1], arm.H[0] - arm.E[0]);
  const { curl, relax } = st;

  // Wrist follows forearm; drops toward floor when relaxed
  let ang = fore + angDiff(fore, Math.PI / 2) * 0.65 * relax;

  // Soft velocity lag on the wrist
  const v = st.vel || [0, 0];
  const vp = -v[0] * Math.sin(ang) + v[1] * Math.cos(ang);
  ang += clamp(-vp / 1500, -0.38, 0.38) * (1 - curl * 0.5);

  if (thumbUp) ang = -Math.PI / 2 + side * 0.15;

  const knuckle = shade(colour, -9);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);

  if (thumbUp || curl > 0.5) {
    // —— Gripping / fist ——
    paint(ctx, colour, () => {
      ctx.beginPath();
      ctx.ellipse(1, 1, 15, 17, 0, 0, TAU);
    }, 2.3);

    // Single rounded finger mass (reads better than 4 separate curls at small size)
    paint(ctx, knuckle, () => {
      ctx.beginPath();
      ctx.roundRect(5, -13, 17, 26, 8);
    }, 2);

    // Subtle knuckle hints
    for (let i = 0; i < 4; i++) {
      paint(ctx, shade(colour, -16), () => {
        ctx.beginPath();
        ctx.ellipse(13, -10 + i * 6.8, 4.8, 2.8, 0, 0, TAU);
      }, 0);
    }

    // Thumb on the side of the fist
    if (!thumbUp) {
      digit(ctx, colour, -5, -side * 12, side * 0.75, 14, 8);
    }
  } else {
    // —— Open / relaxed hand ——
    const c = Math.max(0, Math.min(1, curl / 0.5));
    const r = relax;

    // Palm (narrower when relaxed / side-on)
    const pw = 26 - 8 * r;
    paint(ctx, colour, () => {
      ctx.beginPath();
      ctx.ellipse(1, 0, pw * 0.46, 11 - 2 * r, 0, 0, TAU);
    }, 2.3);

    // Fingers
    const lens = [16, 19, 18, 14.5];
    const gap = 6.5 - 2.5 * r;
    const foldIn = -side * (0.2 * r + 0.45 * c);

    for (let i = 0; i < 4; i++) {
      const len = lens[i] * (1 - 0.2 * r - 0.4 * c);
      const spread = (i - 1.5) * 0.085 * (1 - r * 0.65);
      digit(ctx, colour, 8.5, (-1.5 + i) * gap, spread + foldIn * (0.5 + i * 0.13), len, 6.8);
    }

    // Thumb
    const tAng = -side * (0.9 - 0.5 * r - 0.35 * c);
    digit(ctx, colour, -2, -side * (11 - 3 * r), tAng, 13.5 - 2 * r, 8);
  }

  ctx.restore();

  // Raised thumb in world space so it points cleanly upward
  if (thumbUp) {
    digit(ctx, colour, hx - side * 2, hy - 13, -Math.PI / 2 + side * 0.08, 19, 9.5);
  }
}

// the signed difference between two angles, in -PI..PI
function angDiff(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

/** A shoe seen from the front: a rounded toe on a lighter sole, turned with the face. */
function shoe(ctx, x, y, colour, face, sd) {
  const w = 62;
  const turn = face * 10;
  paint(ctx, shade(colour, 35), () => ctx.roundRect(x - w / 2 + turn, y - 9, w, 12, 6), 3); // sole
  paint(ctx, colour, () => {
    ctx.moveTo(x - w / 2 + 2 + turn, y - 6);
    ctx.quadraticCurveTo(x - w / 2 + turn, y - 34, x - 6 + turn * 1.4, y - 36);
    ctx.quadraticCurveTo(x + w / 2 + turn, y - 34, x + w / 2 - 2 + turn, y - 6);
    ctx.closePath();
  }, 3);
  // a soft shine on the toe
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(x - 10 + turn * 1.6, y - 24, 11, 5, -0.2, 0, TAU);
  ctx.fill();
}

function drawHead(ctx, o, look, face, eye, t, seed) {
  const R = M.head;
  const skin = look.skin;
  const hair = look.hair;
  const fx = face * 20; // how far the features shift with the turn
  const style = look.hairStyle || "short";

  // hair behind the head
  if (style === "bob" || style === "long") paint(ctx, hair, () => ctx.roundRect(-R - 6, -R + 4, 2 * R + 12, R * 1.55, 40), 3);
  if (style === "ponytail") paint(ctx, hair, () => ctx.ellipse(-face * 30 - 62, 10, 26, 50, 0.35, 0, TAU), 3);
  if (style === "bun") paint(ctx, hair, () => ctx.ellipse(0, -R - 10, 30, 26, 0, 0, TAU), 3);

  // ears (the far one hides as the face turns)
  for (const sd of [-1, 1]) {
    if (sd * face < -0.35) continue;
    paint(ctx, skin, () => ctx.ellipse(sd * (R - 4) - face * 10, 8, 14, 20, 0, 0, TAU), 3);
  }
  // head
  const headPath = () => ctx.ellipse(0, 0, R * 0.92, R, 0, 0, TAU);
  paint(ctx, skin, headPath);
  celShade(ctx, headPath, R * 0.45 + fx, 0.08);

  // hair on top
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 0.92 + 3, R + 3, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = hair;
  if (style === "curly") {
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(-R + i * 19, -R * 0.62 - (i % 2) * 8, 24, 0, TAU);
      ctx.fill();
    }
  } else if (style === "buzz") {
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.55, R, R * 0.6, 0, Math.PI, TAU);
    ctx.fill();
  } else {
    // a side-swept fringe, parted toward the turn
    ctx.beginPath();
    ctx.moveTo(-R, 0);
    ctx.bezierCurveTo(-R, -R * 1.25, R, -R * 1.25, R, -6);
    ctx.quadraticCurveTo(R * 0.35 + fx, -R * 0.62, -R * 0.1 + fx, -R * 0.58);
    ctx.quadraticCurveTo(-R * 0.7, -R * 0.45, -R * 0.82, R * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (style === "bob" || style === "long") {
    // side locks over the cheeks
    ctx.fillStyle = hair;
    for (const sd of [-1, 1]) ctx.beginPath(), ctx.ellipse(sd * (R * 0.86), 6, 16, R * 0.62, 0, 0, TAU), ctx.fill();
  }

  // eyes, with scattered blinks
  const bt = (t + hash(seed) * 5) % 4.3;
  const blink = bt < 0.12 || (bt > 2.1 && bt < 2.2 && hash(seed + Math.floor((t + hash(seed) * 5) / 4.3)) > 0.5);
  const ex = (sd) => fx + sd * 27 * (1 - Math.abs(face) * 0.25);
  const ey = -4;
  for (const sd of [-1, 1]) {
    const cx = ex(sd);
    if (blink) {
      ctx.strokeStyle = "#2a2230";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, ey, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, ey, 12, 15, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#2a2230";
    ctx.beginPath();
    ctx.ellipse(cx + eye[0] * 5, ey + eye[1] * 5 + 2, 7.5, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx + eye[0] * 5 + 3, ey + eye[1] * 5 - 2, 2.6, 0, TAU);
    ctx.fill();
  }
  // eyebrows: raised when worried or surprised
  const mood = o.mood || (o.talk ? "smile" : "smile");
  const lift = mood === "worried" || mood === "o" ? 7 : 0;
  ctx.strokeStyle = shade(hair, -20);
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const sd of [-1, 1]) {
    const cx = ex(sd);
    ctx.beginPath();
    if (mood === "worried") {
      ctx.moveTo(cx - sd * 12, ey - 24 - lift);
      ctx.lineTo(cx + sd * 12, ey - 20 - lift + 6);
    } else {
      ctx.moveTo(cx - 13, ey - 22 - lift);
      ctx.quadraticCurveTo(cx, ey - 28 - lift, cx + 13, ey - 22 - lift);
    }
    ctx.stroke();
  }
  // nose
  ctx.strokeStyle = shade(skin, -28);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx * 1.35 + 2, 8);
  ctx.quadraticCurveTo(fx * 1.35 + 10 * Math.sign(face || 1), 22, fx * 1.35 - 2, 24);
  ctx.stroke();
  // cheeks
  ctx.fillStyle = "rgba(240,110,110,0.18)";
  for (const sd of [-1, 1]) ctx.beginPath(), ctx.ellipse(ex(sd) + sd * 8, 24, 12, 7, 0, 0, TAU), ctx.fill();
  // mouth: open and close in syllables while talking
  const mx = fx * 1.2;
  const my = 40;
  let open = 0;
  if (o.talk) {
    const syl = Math.sin(t * 13.1 + seed) * 0.55 + Math.sin(t * 7.7 + seed * 2) * 0.45;
    open = Math.max(0, syl) * (0.45 + 0.55 * Math.max(0, Math.sin(t * 1.9 + seed)));
  }
  if (mood === "o") open = Math.max(open, 0.6);
  if (open > 0.12) {
    paint(ctx, "#7a2b35", () => ctx.ellipse(mx, my + 2, 13 + open * 4, 5 + open * 12, 0, 0, TAU), 3);
    ctx.fillStyle = "#e46b7a";
    ctx.beginPath();
    ctx.ellipse(mx, my + 4 + open * 7, 8, 3 + open * 3, 0, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.strokeStyle = "#7a2b35";
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (mood === "worried") {
      ctx.moveTo(mx - 14, my + 6);
      ctx.quadraticCurveTo(mx, my - 4, mx + 14, my + 6);
    } else if (mood === "flat") {
      ctx.moveTo(mx - 12, my + 2);
      ctx.lineTo(mx + 12, my + 2);
    } else {
      const w = mood === "happy" ? 20 : 15;
      ctx.moveTo(mx - w, my - 2);
      ctx.quadraticCurveTo(mx, my + (mood === "happy" ? 16 : 11), mx + w, my - 2);
    }
    ctx.stroke();
  }

  // glasses, goggles, ear defenders
  if (look.glasses && !o.goggles) {
    ctx.strokeStyle = "#2a2230";
    ctx.lineWidth = 4;
    for (const sd of [-1, 1]) ctx.beginPath(), ctx.roundRect(ex(sd) - 19, ey - 16, 38, 32, 11), ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex(-1) + 19, ey - 4);
    ctx.lineTo(ex(1) - 19, ey - 4);
    ctx.stroke();
  }
  if (o.goggles) {
    ctx.fillStyle = "#3a4250";
    ctx.fillRect(-R * 0.92, ey - 8, R * 1.84, 12); // strap
    paint(ctx, "rgba(170,225,255,0.55)", () => ctx.roundRect(fx - 52, ey - 22, 104, 42, 18), 5);
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillRect(fx - 38, ey - 14, 22, 6);
  }
  if (o.earDefenders) {
    ctx.strokeStyle = "#e0a800";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(0, -6, R + 8, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    for (const sd of [-1, 1]) paint(ctx, "#f2c230", () => ctx.roundRect(sd * (R - 2) - 18 - face * 10, -16, 36, 52, 14), 4);
  }
}

/** Where a walker is at time t: position and the leg phase, with the speed matched to the stride. */
export function walkAt(t, { x0, speed = 170, t0 = 0, stride = 240, s = 1 }) {
  const d = Math.max(0, t - t0) * speed;
  return { x: x0 + d, walk: d / (stride * s) };
}
