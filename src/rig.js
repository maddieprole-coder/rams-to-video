// The character rig: a front-facing (three-quarter) cartoon office cleaner in
// a slick flat style: thin outlines tinted to match each colour, soft cel
// shading on one side, rounded shapes and a soft contact shadow.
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
const line = (fill) => shade(fill, -45); // outline colour for a fill

/** Fill a path with a thin outline in a darker tone of the same colour. */
export function paint(ctx, fill, path, lw = 4) {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = line(fill);
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

/** Cel shading: darken the part of the last shape that lies right of x0 (the side away from the light). */
export function celShade(ctx, path, x0, amount = 0.13) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  ctx.fillStyle = `rgba(20,30,60,${amount})`;
  ctx.fillRect(x0, -2000, 2000, 4000);
  ctx.restore();
}

/** A limb: a thick rounded line through points, with a thin darker edge. */
export function limb(ctx, pts, width, colour) {
  ctx.lineCap = "round";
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
const M = { hip: 250, torso: 205, upper: 110, fore: 108, head: 78 };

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
 *  hold(ctx, h)  draw props held in the hands (called before the hands are drawn)
 */
export function person(ctx, o) {
  const { x, y, s = 1, look, t = 0 } = o;
  const seed = (look.seed ?? 1) * 7.31;
  const sit = !!o.sit;
  const crouch = sit ? 0 : clamp(o.crouch || 0, 0, 1);
  const walking = o.walk != null;
  const wph = walking ? o.walk * TAU : 0;
  const breathe = Math.sin(t * TAU * 0.27 + seed);
  const bob = walking ? -Math.abs(Math.cos(wph)) * 10 + 5 : 0;

  // world <-> local
  const toLocal = (p) => [(p[0] - x) / s, (p[1] - y) / s];
  const toWorld = (p) => [x + p[0] * s, y + p[1] * s];

  const hipY = sit ? -44 : -M.hip + crouch * 150 + bob;
  const sh = hipY - M.torso - breathe * 2.5; // shoulder line
  const headC = [0, sh - 84];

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
  // a little life: the head drifts and tilts
  const tilt = (o.tilt || 0) + 0.035 * Math.sin(t * TAU * 0.19 + seed) + (o.talk ? 0.025 * Math.sin(t * TAU * 1.1 + seed) : 0);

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
    if (walking) {
      const a = wph + (sd > 0 ? Math.PI : 0);
      lift = Math.max(0, Math.sin(a)) * 30;
      swing = Math.cos(a) * 34 * Math.sign(face || 1);
    }
    const Hp = [sd * 34, hipY + 20];
    let F = [sd * (40 + crouch * 26) + swing, -lift];
    let K = [(Hp[0] + F[0]) / 2 + sd * crouch * 44 + swing * 0.3, (Hp[1] + F[1]) / 2 - lift * 0.5 - crouch * 10];
    if (sit) {
      // sitting on the floor: legs out in front, one knee drawn up unless o.sit says "out"
      const up = o.sit === "out" ? 0 : sd < 0 ? 1 : 0.25;
      F = [sd * (150 - up * 50), 2];
      K = [sd * (95 - up * 10), -26 - up * 70];
    }
    limb(ctx, [Hp, K, F], 46, sd > 0 ? shade(trousers, -8) : trousers);
    // shoe, pointing the way the person faces
    paint(ctx, look.shoes || "#2a2d34", () => ctx.roundRect(F[0] - 32 + face * 14, F[1] - 22, 64, 28, 13), 3);
  }

  // ---- upper body, leaning about the hips ----
  const lean = clamp(o.lean || 0, -1, 1) * 0.16;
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
  const idle = (k) => [3 * Math.sin(t * TAU * 0.33 + seed + k), 4 * Math.sin(t * TAU * 0.41 + seed * 2 + k)];
  const swingArm = (sd) => (walking ? Math.cos(wph + (sd > 0 ? 0 : Math.PI)) * 26 : 0);
  const rest = (sd) => {
    const i = idle(sd);
    return [sd * (80 + crouch * 30) + i[0] + swingArm(sd), hipY + 2 + i[1] - Math.abs(swingArm(sd)) * 0.3];
  };
  const target = (p, sd) => {
    if (typeof p === "function") p = p(anchors);
    if (typeof p === "string") p = anchors[p];
    if (!p) return rest(sd);
    const L = toLocal(p);
    const i = idle(sd + 3);
    return [L[0] + i[0] * 0.4, L[1] + i[1] * 0.4];
  };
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
  arm(ctx, SL, armL, top, look.skin, -1);
  arm(ctx, SR, armR, shade(top, -6), look.skin, 1);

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
  hand(ctx, armL, -1, gl[0] || look.skin, o.fist || grip[0], o.thumbsUp === "L", grip[0]);
  hand(ctx, armR, 1, gl[1] || look.skin, o.fist || grip[1], o.thumbsUp === "R", grip[1]);
  ctx.restore();
  return hands;
}

/**
 * An arm as one soft tapered shape: a round shoulder, a sleeve that narrows
 * to the elbow, a slightly thinner forearm and a wrist, with a smooth bend at
 * the elbow instead of two sticks.
 */
function arm(ctx, S, a, sleeve, skin, side) {
  const { E, H } = a;
  const seg = (P, Q, w0, w1) => {
    const ang = Math.atan2(Q[1] - P[1], Q[0] - P[0]);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    return [
      [P[0] + nx * w0, P[1] + ny * w0],
      [Q[0] + nx * w1, Q[1] + ny * w1],
      [Q[0] - nx * w1, Q[1] - ny * w1],
      [P[0] - nx * w0, P[1] - ny * w0],
    ];
  };
  const up = seg(S, E, 19, 15);
  const lo = seg(E, H, 15, 11);
  const shape = () => {
    // outer edge: shoulder -> elbow -> wrist, back along the inner edge, rounded at each joint
    ctx.moveTo(up[0][0], up[0][1]);
    ctx.quadraticCurveTo(up[1][0], up[1][1], (up[1][0] + lo[0][0]) / 2, (up[1][1] + lo[0][1]) / 2);
    ctx.quadraticCurveTo(lo[0][0], lo[0][1], lo[1][0], lo[1][1]);
    ctx.lineTo(lo[2][0], lo[2][1]);
    ctx.quadraticCurveTo(lo[3][0], lo[3][1], (lo[3][0] + up[2][0]) / 2, (lo[3][1] + up[2][1]) / 2);
    ctx.quadraticCurveTo(up[2][0], up[2][1], up[3][0], up[3][1]);
    ctx.arc(S[0], S[1], 19, Math.atan2(up[3][1] - S[1], up[3][0] - S[0]), Math.atan2(up[0][1] - S[1], up[0][0] - S[0]));
    ctx.closePath();
  };
  // elbow and shoulder caps so the bend stays round whichever way it folds
  paint(ctx, sleeve, () => ctx.arc(E[0], E[1], 15, 0, TAU), 4);
  paint(ctx, sleeve, shape, 4);
  ctx.fillStyle = sleeve;
  ctx.beginPath();
  ctx.arc(E[0], E[1], 13, 0, TAU);
  ctx.fill();
  // a crease on the inside of the bend
  const bend = Math.abs(Math.atan2(H[1] - E[1], H[0] - E[0]) - Math.atan2(E[1] - S[1], E[0] - S[0]));
  if (bend > 0.5 && bend < TAU - 0.5) {
    ctx.strokeStyle = line(sleeve);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    const m = [(S[0] + H[0]) / 2, (S[1] + H[1]) / 2];
    const d = Math.hypot(m[0] - E[0], m[1] - E[1]) || 1;
    const c = [E[0] + ((m[0] - E[0]) / d) * 9, E[1] + ((m[1] - E[1]) / d) * 9];
    ctx.beginPath();
    ctx.moveTo(c[0] - ((m[1] - E[1]) / d) * 5, c[1] + ((m[0] - E[0]) / d) * 5);
    ctx.lineTo(c[0] + ((m[1] - E[1]) / d) * 5, c[1] - ((m[0] - E[0]) / d) * 5);
    ctx.stroke();
  }
  // cuff at the wrist
  const ang = Math.atan2(H[1] - E[1], H[0] - E[0]);
  ctx.save();
  ctx.translate(H[0] - Math.cos(ang) * 12, H[1] - Math.sin(ang) * 12);
  ctx.rotate(ang);
  paint(ctx, shade(sleeve, -8), () => ctx.roundRect(-7, -13, 12, 26, 5), 3);
  ctx.restore();
}

/**
 * A hand at the end of the forearm. grip: fingers curl round a held object
 * (drawn after the prop, so they wrap over it). fist: closed. Otherwise open
 * with a thumb.
 */
function hand(ctx, arm, side, colour, fist, thumbUp, grip) {
  const [hx, hy] = arm.H;
  if (thumbUp) {
    paint(ctx, colour, () => ctx.roundRect(hx - 22, hy - 18, 44, 40, 14), 3);
    paint(ctx, colour, () => ctx.roundRect(hx - side * 6 - 8, hy - 48, 18, 36, 9), 3);
    return;
  }
  const ang = Math.atan2(arm.H[1] - arm.E[1], arm.H[0] - arm.E[0]);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  if (grip) {
    // palm, then four curled fingers across the front
    paint(ctx, colour, () => ctx.ellipse(4, 0, 20, 19, 0, 0, TAU), 3);
    const fc = shade(colour, -6);
    for (let i = 0; i < 4; i++) {
      const fy = -13 + i * 8.6;
      paint(ctx, fc, () => ctx.roundRect(8, fy - 4.5, 17 - Math.abs(i - 1.5) * 2, 9, 4.5), 2);
    }
    paint(ctx, colour, () => ctx.ellipse(10, -side * 15, 10, 6.5, side * 0.6, 0, TAU), 3); // thumb over the top
  } else {
    paint(ctx, colour, () => ctx.ellipse(6, 0, 21, 18, 0, 0, TAU), 3);
    if (fist) {
      ctx.strokeStyle = line(colour);
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(16, -8 + i * 8);
        ctx.lineTo(24, -8 + i * 8);
        ctx.stroke();
      }
    } else {
      // fingers together, then the thumb
      paint(ctx, colour, () => ctx.roundRect(14, -14, 20, 28, 11), 3);
      paint(ctx, colour, () => ctx.ellipse(4, -side * 17, 11, 7, -side * 0.6, 0, TAU), 3);
    }
  }
  ctx.restore();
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
