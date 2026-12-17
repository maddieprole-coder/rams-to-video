// The character rig: front-facing (three-quarter) office cleaner in a clean
// educational illustration style. Soft outlines, restrained shading, natural
// head/torso curves, free per-finger control, and a soft contact shadow.
//
// Everything is a pure function of t, so every frame can be drawn on its own.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;

/** Mix a hex colour toward black (amt < 0) or white (amt > 0). amt in -100..100. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => clamp(Math.round(amt < 0 ? c * (1 + amt / 100) : c + (255 - c) * (amt / 100)), 0, 255);
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const line = (fill) => shade(fill, -26);

/** Fill a path with a clean outline in a darker tone of the same colour. */
export function paint(ctx, fill, path, lw = 2.8) {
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

/** Gentle tonal shading without a harsh vertical cut line. */
export function softTone(ctx, path, fill, amt = -8) {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  ctx.fillStyle = shade(fill, amt);
  ctx.globalAlpha = 0.28;
  ctx.fillRect(-1000, -2000, 2000, 4000);
  ctx.restore();
}

/** A limb: a thick rounded line through points, with a soft darker edge. */
export function limb(ctx, pts, width, colour, cap = "round") {
  ctx.lineCap = cap;
  ctx.lineJoin = "round";
  for (const [w, c] of [
    [width + 5, line(colour)],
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
  const relaxed = (a + b) * 0.93;
  if (d < relaxed) {
    const k = clamp(d / relaxed, 0.35, 1);
    a *= k;
    b *= k;
  }
  const ang = Math.atan2(dy, dx);
  const A = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d || 1), -1, 1));
  const n = [-Math.sin(ang), Math.cos(ang)];
  const pref = n[0] * side * 0.5 + n[1] * 1.0;
  const k = Math.tanh(pref * 5);
  const ea = ang + A * k;
  const E = [S[0] + Math.cos(ea) * a, S[1] + Math.sin(ea) * a];
  return { E, H: [S[0] + dx, S[1] + dy] };
}

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const M = { hip: 238, torso: 186, upper: 108, fore: 104, head: 90 };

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
function avgNum(got, k, now) {
  let a = 0;
  let w = 0;
  for (const g of got) {
    a += (g.r[k] ?? now) * g.w;
    w += g.w;
  }
  return a / w;
}

/** Resolve finger specification into [thumb, index, middle, ring, pinky] in 0..1. */
function resolveFingers(spec, fallbackCurl, isThumbUp) {
  if (isThumbUp) return [0.15, 0.95, 0.95, 0.95, 0.95];
  if (typeof spec === "string") {
    if (spec === "open") return [0.1, 0.1, 0.1, 0.1, 0.1];
    if (spec === "grip" || spec === "fist") return [0.85, 0.9, 0.9, 0.9, 0.9];
    if (spec === "point") return [0.75, 0.05, 0.9, 0.92, 0.95];
    if (spec === "thumbsUp") return [0.15, 0.95, 0.95, 0.95, 0.95];
  }
  if (Array.isArray(spec) && spec.length === 5 && spec.every((v) => typeof v === "number")) {
    return spec.map((v) => clamp(v, 0, 1));
  }
  if (typeof spec === "number") {
    const c = clamp(spec, 0, 1);
    return [c * 0.75, c, c, c, c];
  }
  const c = clamp(fallbackCurl, 0, 1);
  return [c * 0.75, c, c, c, c];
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
  const wa = got && walking ? Math.max(0.25, avgNum(got, "walk", 1)) : 1;

  const breathe = Math.sin(t * TAU * 0.22 + seed);
  const idleSway = walking ? 0 : 2.5 * Math.sin(t * TAU * 0.31 + seed * 1.3);

  const dir = o.walkDir ?? (Math.sign(o.face || 0) || 1);
  const STEP = 240;
  const legPhase = (sd) => (((o.walk || 0) + (sd > 0 ? 0.5 : 0)) % 1 + 1) % 1;
  const footWalk = (sd) => {
    const p = legPhase(sd);
    const half = STEP * 0.3;
    if (p < 0.6) return { x: wa * dir * (half - (p / 0.6) * 2 * half), lift: 0, swing: 0 };
    const u = (p - 0.6) / 0.4;
    const e = u * u * (3 - 2 * u);
    return {
      x: wa * dir * (-half + e * 2 * half),
      lift: wa * Math.sin(u * Math.PI) * 42,
      swing: wa * Math.sin(u * Math.PI),
    };
  };

  const bob = walking ? wa * (9 * Math.cos(o.walk * TAU * 2) - 1.5) : breathe * 1.8;
  const sway = walking ? wa * 9 * Math.sin(o.walk * TAU) : idleSway;

  const hipY = sit ? -44 : -M.hip + crouch * 150 + bob;
  const sh = hipY - M.torso - breathe * 4.2;
  const headC = [0, sh - 92];

  let leanIn = clamp(o.lean || 0, -1, 1);
  if (rec) rec.lean = leanIn;
  if (got) leanIn = avgNum(got, "lean", leanIn);
  const lean = leanIn * 0.14;

  const cosL = Math.cos(lean);
  const sinL = Math.sin(lean);
  const pivotY = hipY + 30;
  const rotLocal = (p) => {
    const dx = p[0];
    const dy = p[1] - pivotY;
    return [dx * cosL - dy * sinL, pivotY + dx * sinL + dy * cosL];
  };
  const localToWorld = (p) => [x + p[0] * s, y + p[1] * s];
  const leanedLocalToWorld = (p) => localToWorld(rotLocal(p));

  let face = o.face ?? 0;
  let eye = [0, 0];
  if (o.lookAt) {
    const L = [(o.lookAt[0] - x) / s, (o.lookAt[1] - y) / s];
    const dx = L[0] - headC[0];
    const dy = L[1] - headC[1];
    const d = Math.hypot(dx, dy) || 1;
    eye = [dx / d, dy / d];
    if (o.face == null) face = clamp(dx / 700, -0.55, 0.55);
  } else {
    eye = [face * 0.55, 0.04];
  }
  if (rec) rec.face = face;
  if (got) face = avgNum(got, "face", face);

  const tilt =
    (o.tilt || 0) +
    0.042 * Math.sin(t * TAU * 0.17 + seed) +
    (o.talk ? 0.03 * Math.sin(t * TAU * 1.05 + seed) : 0);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = "rgba(20,30,50,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 116, 16, 0, 0, TAU);
  ctx.fill();

  const trousers = look.trousers;
  for (const sd of [-1, 1]) {
    let lift = 0;
    let swing = 0;
    let kneeFwd = 0;
    if (walking) {
      const f = footWalk(sd);
      lift = f.lift;
      swing = f.x;
      kneeFwd = f.swing;
    }
    const Hp = [sd * 28 + sway, hipY + 20];
    let F = [sd * (38 + crouch * 26) + swing * 0.62, -lift];
    let K = [
      (Hp[0] + F[0]) / 2 + sd * crouch * 44 + dir * kneeFwd * 26,
      (Hp[1] + F[1]) / 2 - lift * 0.35 - crouch * 10 - kneeFwd * 8,
    ];
    if (sit) {
      const up = o.sit === "out" ? 0 : sd < 0 ? 1 : 0.25;
      F = [sd * (150 - up * 50), 2];
      K = [sd * (95 - up * 10), -26 - up * 70];
    }
    shoe(ctx, F[0] + sd * 4 + face * 10, F[1], look.shoes || "#2c313a", face, sd);
    limb(ctx, [Hp, K, [F[0], F[1] - 26]], 44, sd > 0 ? shade(trousers, -6) : trousers, "butt");
    if (o.injury && o.injury.ankle === (sd < 0 ? "L" : "R")) {
      paint(ctx, look.skin, () => ctx.ellipse(F[0], F[1] - 30, 30, 16, 0, 0, TAU), 2.8);
      ctx.fillStyle = "rgba(220,80,70,0.35)";
      ctx.beginPath();
      ctx.ellipse(F[0], F[1] - 30, 24, 11, 0, 0, TAU);
      ctx.fill();
      pain(ctx, F[0], F[1] - 30, 70, t, o.injury.amt ?? 1);
    }
  }

  ctx.save();
  ctx.translate(0, pivotY);
  ctx.rotate(lean);
  ctx.translate(0, -pivotY);

  const anchors = {
    earL: leanedLocalToWorld([headC[0] - M.head * 0.88 + face * 12, headC[1] + 10]),
    earR: leanedLocalToWorld([headC[0] + M.head * 0.88 + face * 12, headC[1] + 10]),
    mouth: leanedLocalToWorld([headC[0] + face * 18, headC[1] + 38]),
    chest: leanedLocalToWorld([0, sh + 92]),
    waist: leanedLocalToWorld([0, hipY + 10]),
    hipL: localToWorld([-88, hipY + 10]),
    hipR: localToWorld([88, hipY + 10]),
    head: leanedLocalToWorld(headC),
  };

  const idle = (k) => [
    4.5 * Math.sin(t * TAU * 0.29 + seed + k),
    5.5 * Math.sin(t * TAU * 0.37 + seed * 2 + k),
  ];
  const swingArm = (sd) =>
    walking ? -wa * Math.sin((o.walk + (sd > 0 ? 0.5 : 0)) * TAU + 0.6) * 1.25 : 0;

  const rest = (sd) => {
    const i = idle(sd);
    const sw = swingArm(sd);
    const fwd = Math.max(0, sw);
    return [
      sd * (88 + crouch * 26) + i[0] + sw * dir * 30 + sway * 0.45,
      hipY - 4 + i[1] - Math.abs(sw) * 10 - fwd * 18,
    ];
  };

  const handAtRest = {};
  const handVel = { hl: [0, 0], hr: [0, 0] };

  const target = (p, sd) => {
    if (typeof p === "function") p = p(anchors);
    if (typeof p === "string") p = anchors[p];
    const L = p ? rotLocal([(p[0] - x) / s, (p[1] - y) / s]) : null;
    const k = sd < 0 ? "hl" : "hr";
    if (rec) rec[k] = L;
    const i = idle(sd + 3);
    const here = L ? [L[0] + i[0] * 0.4, L[1] + i[1] * 0.4] : rest(sd);
    handAtRest[k] = !L;
    if (!got) return here;
    let ax = 0;
    let ay = 0;
    let w = 0;
    let vx = 0;
    let vy = 0;
    let vw = 0;
    for (const g of got) {
      const q =
        g.r[k] === undefined
          ? here
          : g.r[k]
            ? [g.r[k][0] + i[0] * 0.4, g.r[k][1] + i[1] * 0.4]
            : rest(sd);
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

  const tl = target(o.handL, -1);
  const tr = target(o.handR, 1);

  const shoulder = (sd, T) => {
    const S0 = [sd * 58, sh + 22];
    const up = clamp((S0[1] + 40 - T[1]) / 200, 0, 1);
    const across = clamp((sd * (S0[0] - T[0])) / 160, 0, 1);
    const far = clamp((Math.hypot(T[0] - S0[0], T[1] - S0[1]) - 170) / 60, 0, 1);
    const dVec = [T[0] - S0[0], T[1] - S0[1]];
    const dl = Math.hypot(dVec[0], dVec[1]) || 1;
    return [
      S0[0] - sd * across * 9 + (dVec[0] / dl) * far * 9,
      S0[1] - up * 11 + (dVec[1] / dl) * far * 6,
    ];
  };

  const SL = shoulder(-1, tl);
  const SR = shoulder(1, tr);
  const armL = ik(SL, tl, M.upper, M.fore, -1);
  const armR = ik(SR, tr, M.upper, M.fore, 1);

  const inj = o.injury || null;
  const bareL = (o.rolled === "L" || o.rolled === "both" || (inj && inj.arm === "L")) && look.skin;
  const bareR = (o.rolled === "R" || o.rolled === "both" || (inj && inj.arm === "R")) && look.skin;
  const top = look.top;

  arm(ctx, SL, armL, top, bareL);
  arm(ctx, SR, armR, shade(top, -5), bareR);

  const torsoPath = () => {
    ctx.moveTo(-66, sh + 24);
    ctx.bezierCurveTo(-68, sh - 2, -42, sh - 6, -16, sh - 4);
    ctx.lineTo(16, sh - 4);
    ctx.bezierCurveTo(42, sh - 6, 68, sh - 2, 66, sh + 24);
    ctx.bezierCurveTo(64, sh + 96, 58, hipY - 10, 62, hipY + 26);
    ctx.quadraticCurveTo(0, hipY + 38, -62, hipY + 26);
    ctx.bezierCurveTo(-58, hipY - 10, -64, sh + 96, -66, sh + 24);
    ctx.closePath();
  };
  paint(ctx, top, torsoPath);
  softTone(ctx, torsoPath, top, -10);

  paint(ctx, look.skin, () => ctx.roundRect(-16, sh - 36, 32, 38, 13), 2.8);
  ctx.fillStyle = "rgba(55,28,20,0.14)";
  ctx.fillRect(-15, sh - 16, 30, 12);

  if (o.tabard !== false) {
    const tab = look.tabard;
    const tabPath = () => {
      ctx.moveTo(-50, sh - 2);
      ctx.quadraticCurveTo(-24, sh + 2, -16, sh + 4);
      ctx.quadraticCurveTo(0, sh + 34, 16, sh + 4);
      ctx.quadraticCurveTo(24, sh + 2, 50, sh - 2);
      ctx.bezierCurveTo(56, sh + 64, 54, hipY + 22, 56, hipY + 54);
      ctx.quadraticCurveTo(0, hipY + 64, -56, hipY + 54);
      ctx.bezierCurveTo(-54, hipY + 22, -56, sh + 64, -50, sh - 2);
      ctx.closePath();
    };
    paint(ctx, tab, tabPath);
    softTone(ctx, tabPath, tab, -8);

    ctx.strokeStyle = shade(tab, 28);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-46, hipY + 48);
    ctx.quadraticCurveTo(0, hipY + 56, 46, hipY + 48);
    ctx.stroke();

    paint(ctx, shade(tab, -8), () => ctx.roundRect(-40, hipY - 26, 34, 30, 9), 2.4);
    paint(ctx, "#ffffff", () => ctx.roundRect(18, sh + 40, 26, 18, 5), 2);
    ctx.fillStyle = tab;
    ctx.fillRect(22, sh + 46, 18, 3.5);
  } else {
    ctx.fillStyle = shade(top, 26);
    ctx.beginPath();
    ctx.moveTo(-20, sh - 4);
    ctx.quadraticCurveTo(0, sh + 20, 20, sh - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(top, -26);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, sh + 46 + i * 38, 3.5, 0, TAU);
      ctx.fill();
    }
  }

  if (o.harness) {
    ctx.strokeStyle = "#e0601f";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-40, sh + 2);
    ctx.lineTo(28, hipY + 18);
    ctx.moveTo(40, sh + 2);
    ctx.lineTo(-28, hipY + 18);
    ctx.moveTo(-60, hipY + 10);
    ctx.lineTo(60, hipY + 10);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(headC[0], headC[1] + 36);
  ctx.rotate(tilt);
  ctx.translate(0, -36);
  drawHead(ctx, o, look, face, eye, t, seed);
  ctx.restore();

  for (const [Sx, A, c, bare, sd] of [
    [SL, armL, top, bareL, "L"],
    [SR, armR, shade(top, -5), bareR, "R"],
  ]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-3000, -3000, 6000, 6000);
    ctx.arc(Sx[0], Sx[1], 26, 0, TAU);
    ctx.clip("evenodd");
    arm(ctx, Sx, A, c, bare);
    ctx.restore();
    if (inj && inj.arm === sd) wound(ctx, A, inj.kind, inj.amt ?? 1, inj.dressed);
  }

  if (inj && inj.back) {
    pain(ctx, inj.back === "L" ? -76 : 76, hipY - 20, 120, t, inj.amt ?? 1);
    pain(ctx, inj.back === "L" ? -76 : 76, hipY - 20, 60, t + 0.3, inj.amt ?? 1);
  }

  ctx.restore();

  const hands = {
    L: leanedLocalToWorld(armL.H),
    R: leanedLocalToWorld(armR.H),
    head: anchors.head,
    ...anchors,
  };

  ctx.save();
  ctx.translate(0, pivotY);
  ctx.rotate(lean);
  ctx.translate(0, -pivotY);

  const gl = Array.isArray(o.gloves) ? o.gloves : [o.gloves, o.gloves];
  const grip = Array.isArray(o.grip) ? o.grip : [o.grip, o.grip];
  const fSpec =
    o.fingers && typeof o.fingers === "object" && !Array.isArray(o.fingers) && ("L" in o.fingers || "R" in o.fingers)
      ? [o.fingers.L, o.fingers.R]
      : Array.isArray(o.fingers) && o.fingers.length === 2 && !o.fingers.every((v) => typeof v === "number")
        ? [o.fingers[0], o.fingers[1]]
        : [o.fingers, o.fingers];

  const state = (sd, k, idx) => {
    const g = !!(o.fist || grip[idx]);
    const curlTarget = g ? 1 : 0;
    const relaxTarget = handAtRest[k] && !g ? 1 : 0;
    const isUp = o.thumbsUp === (sd < 0 ? "L" : "R");
    const rawF = resolveFingers(fSpec[idx], curlTarget, isUp);

    let curl = curlTarget;
    let relax = relaxTarget;
    let fArr = rawF;

    if (rec) {
      rec[k + "c"] = curlTarget;
      rec[k + "x"] = relaxTarget;
      for (let j = 0; j < 5; j++) rec[k + "f" + j] = rawF[j];
    }
    if (got) {
      curl = avgNum(got, k + "c", curlTarget);
      relax = avgNum(got, k + "x", relaxTarget);
      fArr = rawF.map((val, j) => avgNum(got, k + "f" + j, val));
    }
    const ha = o.handAng && (sd < 0 ? o.handAng.L : o.handAng.R);
    const flip = !!(o.palmUp && o.palmUp.includes(sd < 0 ? "L" : "R"));
    return { curl, relax, fingers: fArr, vel: handVel[k], ang: ha ?? null, flip };
  };

  // A hand listed in o.handBehind holds its prop from behind (a clipboard):
  // it is drawn before the prop, and only its thumb is drawn again in front.
  const behind = o.handBehind || "";
  const H = [
    [armL, -1, gl[0] || look.skin, o.thumbsUp === "L", state(-1, "hl", 0), behind.includes("L")],
    [armR, 1, gl[1] || look.skin, o.thumbsUp === "R", state(1, "hr", 1), behind.includes("R")],
  ];
  for (const h of H) if (h[5]) hand(ctx, ...h.slice(0, 5));
  if (o.hold) {
    ctx.restore();
    ctx.restore();
    ctx.save();
    o.hold(ctx, hands);
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.save();
    ctx.translate(0, pivotY);
    ctx.rotate(lean);
    ctx.translate(0, -pivotY);
  }
  for (const h of H) hand(ctx, ...h.slice(0, 5), h[5]);

  ctx.restore();
  ctx.restore();
  return hands;
}

/**
 * Hands for carrying a box (props cardboardBox(x, y, w, h), y = its bottom):
 * arms round the sides, hands cupped under the bottom corners with the
 * fingers showing on the front, as a person really carries one.
 */
// Height of a carried box's bottom edge: about the navel, so the elbows bend
// and the forearms come forward under it.
export const CARRY_Y = 1030;

export function boxGrip(bx, by, w, h) {
  // The box rests on the palms: hands under its two bottom corners with the
  // fingers pointing in beneath it, as a box is really carried.
  return {
    handL: [bx - w / 2 + 14, by + 9],
    handR: [bx + w / 2 - 14, by + 9],
    handAng: { L: -0.55, R: Math.PI + 0.55 },
    palmUp: "LR",
    grip: [true, true],
    fingers: [0.1, 0.2, 0.25, 0.3, 0.35],
  };
}

function arm(ctx, S, a, sleeve, bare) {
  const { E, H } = a;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const ua = Math.hypot(E[0] - S[0], E[1] - S[1]) || 1;
  const fa = Math.hypot(H[0] - E[0], H[1] - E[1]) || 1;
  const r = Math.min(24, ua * 0.35, fa * 0.35);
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
    ctx.lineWidth = pass ? 28 : 34;
    ctx.strokeStyle = pass ? sleeve : line(sleeve);
    whole();
    ctx.stroke();
    if (bare) {
      ctx.lineWidth = pass ? 25 : 31;
      ctx.strokeStyle = pass ? bare : line(bare);
      ctx.beginPath();
      ctx.moveTo(B1[0], B1[1]);
      ctx.lineTo(H[0], H[1]);
      ctx.stroke();
    }
  }
  if (bare) {
    const ang = Math.atan2(H[1] - E[1], H[0] - E[0]);
    ctx.save();
    ctx.translate(E[0] + Math.cos(ang) * 10, E[1] + Math.sin(ang) * 10);
    ctx.rotate(ang);
    paint(ctx, shade(sleeve, -6), () => ctx.roundRect(-10, -18, 20, 36, 9), 2.5);
    ctx.restore();
  }
}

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
      paint(ctx, "#e8c39a", () => ctx.roundRect(-24, -10, 48, 20, 8), 2);
      paint(ctx, "#f6efe6", () => ctx.roundRect(-9, -8, 18, 16, 3), 0);
      ctx.fillStyle = "rgba(120,80,40,0.35)";
      for (const dx of [-17, -13, 13, 17]) for (const dy of [-4, 4]) ctx.fillRect(dx, dy, 2, 2);
    } else {
      paint(ctx, "#f4f6f8", () => ctx.roundRect(-30, -16, 60, 32, 6), 2.5);
      ctx.strokeStyle = "#d6dde3";
      ctx.lineWidth = 2;
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(dx - 6, -15);
        ctx.lineTo(dx + 6, 15);
        ctx.stroke();
      }
    }
  } else if (kind === "burn") {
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
    for (const [bx, by, r] of [
      [-9, -3, 5.5],
      [6, 2, 4.5],
      [14, -4, 3.5],
    ]) {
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
    ctx.fillStyle = "#c22a25";
    ctx.beginPath();
    ctx.arc(4, 9 + 6 * amt, 3.5, 0, Math.PI * 2);
    ctx.moveTo(1, 8 + 6 * amt);
    ctx.lineTo(4, 1);
    ctx.lineTo(7, 8 + 6 * amt);
    ctx.fill();
  } else if (kind === "rash") {
    for (const [bx, by, r] of [
      [-16, -4, 7],
      [-4, 3, 9],
      [9, -5, 6],
      [18, 4, 7],
      [2, -8, 4],
      [-12, 7, 5],
    ]) {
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

/**
 * One finger (or thumb) as a path: it tapers from root to a rounded tip and
 * can bend along its length (bend: total turn in radians, root to tip). The
 * root end is left open, so stroking it outlines the sides and tip only and
 * the finger flows into the palm with no seam.
 */
function fingerPath(ctx, x, y, ang, len, w, bend = 0) {
  const N = 6;
  const tipW = w * 0.8;
  const Ls = [];
  const Rs = [];
  let px = x;
  let py = y;
  let a = ang;
  for (let i = 0; i <= N; i++) {
    const hw = (w + (tipW - w) * (i / N)) / 2;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    Ls.push([px + nx * hw, py + ny * hw]);
    Rs.push([px - nx * hw, py - ny * hw]);
    if (i < N) {
      px += (Math.cos(a) * len) / N;
      py += (Math.sin(a) * len) / N;
      a += bend / N;
    }
  }
  a -= bend / N;
  ctx.moveTo(Rs[0][0], Rs[0][1]);
  for (let i = 1; i <= N; i++) ctx.lineTo(Rs[i][0], Rs[i][1]);
  ctx.arc(px, py, tipW / 2, a - Math.PI / 2, a + Math.PI / 2);
  for (let i = N; i >= 0; i--) ctx.lineTo(Ls[i][0], Ls[i][1]);
}

/**
 * A hand at the end of the forearm, drawn as one shape: a soft palm with four
 * tapering fingers and a thumb, under a single outline, with fine creases
 * between the fingers (not separate outlined pieces).
 * st.fingers [thumb, index, middle, ring, little], each 0..1: how far that
 * finger is curled (a gripping finger folds away from us, so it shows short,
 * as a knuckle). st.relax 0..1: hanging loose at the side: the wrist lets it
 * drop, it turns side-on and the fingers fall together. st.vel: how fast it
 * moves; the fingertips trail a quick move a little. thumbUp: a fist held on
 * its side with the thumb to the sky.
 */
function hand(ctx, arm, side, colour, thumbUp, st = { curl: 0, relax: 0, fingers: [0, 0, 0, 0, 0], vel: [0, 0] }, thumbOnly = false) {
  const [hx, hy] = arm.H;
  const fore = Math.atan2(arm.H[1] - arm.E[1], arm.H[0] - arm.E[0]);
  const f = st.fingers || [0, 0, 0, 0, 0];
  const relax = st.relax ?? 0;
  const avgFinger = (f[1] + f[2] + f[3] + f[4]) * 0.25;
  let ang = fore + angDiff(fore, Math.PI / 2) * 0.55 * relax * (1 - avgFinger * 0.5); // a loose wrist lets the hand hang
  const v = st.vel || [0, 0];
  const vp = -v[0] * Math.sin(ang) + v[1] * Math.cos(ang);
  ang += clamp(-vp / 1400, -0.4, 0.4) * (1 - avgFinger * 0.5); // fingertips lag the move
  if (st.ang != null) ang = st.ang; // set by the scene, e.g. fingers round the side of a box
  if (thumbUp) ang = (side > 0 ? Math.PI : 0) + side * 0.15; // knuckles toward the body
  const edge = line(colour);
  const crease = shade(colour, -12);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.scale(0.88, st.flip ? -0.88 : 0.88); // palmUp: mirrored, so the thumb is on top
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const pw = thumbUp ? 30 : 30 - 6 * relax;
  const palm = () => ctx.ellipse(1, 0, thumbUp ? 15 : 14, pw / 2, 0, 0, TAU);
  const lens = [17, 20, 19, 15]; // index, middle, ring, little
  const gap = thumbUp ? 7.6 : 7.2 - 2.4 * relax;
  const fingers = [];
  for (let k = 0; k < 4; k++) {
    const yy = -side * (1.5 - k) * gap; // k = 0 is the index, on the thumb's side
    if (thumbUp) {
      fingers.push({ x: 3, y: yy, ang: side * 0.15, len: 15 - Math.abs(k - 1.2) * 1.6, w: 8.6, bend: side * 1.5 });
    } else {
      const fc = f[k + 1] ?? avgFinger;
      const len = lens[k] * (1 - 0.18 * relax - 0.62 * fc);
      const fan = (1.5 - k) * 0.075 * (1 - relax) * (1 - fc) * -side;
      fingers.push({ x: 9, y: yy, ang: fan - side * 0.12 * relax, len, w: 8.2, bend: side * (0.35 * relax + 0.35 * fc) });
    }
  }
  fingers.reverse(); // little finger first, so the index is drawn in front

  // 1) one outline round everything: stroke all parts wide, then fill them
  if (thumbOnly) fingers.length = 0;
  ctx.lineWidth = 4.6;
  ctx.strokeStyle = edge;
  ctx.fillStyle = colour;
  for (const pass of thumbOnly ? [] : ["stroke", "fill"]) {
    ctx.beginPath();
    palm();
    ctx[pass]();
    for (const g of fingers) {
      ctx.beginPath();
      fingerPath(ctx, g.x, g.y, g.ang, g.len, g.w, g.bend);
      ctx[pass]();
    }
  }
  // 2) creases: each finger over the one behind it, with a fine line along its
  // side and tip (the root end stays open, so it melts into the palm)
  for (let k = 1; k < fingers.length; k++) {
    const g = fingers[k];
    ctx.beginPath();
    fingerPath(ctx, g.x, g.y, g.ang, g.len, g.w, g.bend);
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = crease;
    ctx.stroke();
  }
  // 3) the thumb, in front of the palm, with its own outline (root not stroked)
  const tc = thumbOnly ? 0 : (f[0] ?? 0); // a thumb over the front of a board lies flat
  const thumb = () => {
    ctx.beginPath();
    if (thumbUp) {
      const up = -Math.PI / 2 - ang; // straight up, in the hand's own frame
      fingerPath(ctx, 2 + Math.cos(up) * 6, Math.sin(up) * 6, up, 20, 10.5, -side * 0.15);
    } else fingerPath(ctx, -3, -side * (10 - 3 * relax), -side * (0.8 - 0.6 * relax - 0.4 * tc), 15 - 2 * relax - 2 * tc, 9.5, side * (0.3 + 0.2 * relax + 0.2 * tc));
  };
  ctx.fillStyle = colour;
  thumb();
  ctx.fill();
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = edge;
  thumb();
  ctx.stroke();
  ctx.restore();
}

function angDiff(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function shoe(ctx, x, y, colour, face, sd) {
  const w = 60;
  const turn = face * 10;
  paint(ctx, shade(colour, 32), () => ctx.roundRect(x - w / 2 + turn, y - 9, w, 12, 6), 2.6);
  paint(ctx, colour, () => {
    ctx.moveTo(x - w / 2 + 2 + turn, y - 6);
    ctx.bezierCurveTo(x - w / 2 + turn, y - 32, x - 12 + turn * 1.3, y - 36, x + 2 + turn * 1.3, y - 36);
    ctx.bezierCurveTo(x + w / 2 + turn, y - 34, x + w / 2 - 2 + turn, y - 14, x + w / 2 - 2 + turn, y - 6);
    ctx.closePath();
  }, 2.6);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.ellipse(x - 10 + turn * 1.5, y - 24, 11, 5, -0.2, 0, TAU);
  ctx.fill();
}

function drawHead(ctx, o, look, face, eye, t, seed) {
  const R = M.head;
  const skin = look.skin;
  const hair = look.hair;
  const fx = face * 18;
  const style = look.hairStyle || "short";

  const headPath = () => {
    ctx.moveTo(0, -R);
    ctx.bezierCurveTo(R * 0.62, -R, R * 0.94, -R * 0.56, R * 0.9, -R * 0.05);
    ctx.bezierCurveTo(R * 0.88, R * 0.45, R * 0.58, R * 0.88, 0, R * 0.98);
    ctx.bezierCurveTo(-R * 0.58, R * 0.88, -R * 0.88, R * 0.45, -R * 0.9, -R * 0.05);
    ctx.bezierCurveTo(-R * 0.94, -R * 0.56, -R * 0.62, -R, 0, -R);
    ctx.closePath();
  };

  if (style === "bob" || style === "long") {
    const hLen = style === "long" ? R * 1.75 : R * 1.35;
    paint(ctx, hair, () => ctx.roundRect(-R * 0.95, -R * 0.95, R * 1.9, hLen, 42), 2.6);
  }
  if (style === "ponytail") {
    paint(ctx, hair, () => ctx.ellipse(-face * 26 - 58, 6, 24, 46, 0.35, 0, TAU), 2.6);
  }
  if (style === "bun") {
    paint(ctx, hair, () => ctx.ellipse(0, -R - 12, 28, 24, 0, 0, TAU), 2.6);
  }

  for (const sd of [-1, 1]) {
    if (sd * face < -0.35) continue;
    paint(ctx, skin, () => ctx.ellipse(sd * (R * 0.88) - face * 9, 8, 12, 18, 0, 0, TAU), 2.6);
  }

  paint(ctx, skin, headPath);
  softTone(ctx, headPath, skin, -8);

  // Full crown & side-temple coverage clipped cleanly to the head
  ctx.save();
  headPath();
  ctx.clip();
  ctx.fillStyle = hair;
  if (style === "buzz") {
    // close-cropped: follows the skull, with a rounded hairline that rises at
    // the temples (drawn inside the head, so it reads as very short hair)
    ctx.beginPath();
    ctx.moveTo(-R * 1.0, R * 0.05);
    ctx.lineTo(-R * 1.0, -R * 1.2);
    ctx.lineTo(R * 1.0, -R * 1.2);
    ctx.lineTo(R * 1.0, R * 0.05);
    ctx.quadraticCurveTo(R * 0.86, -R * 0.4, R * 0.55 + fx * 0.5, -R * 0.52);
    ctx.quadraticCurveTo(fx * 0.5, -R * 0.66, -R * 0.55 + fx * 0.5, -R * 0.52);
    ctx.quadraticCurveTo(-R * 0.86, -R * 0.4, -R * 1.0, R * 0.05);
    ctx.fill();
  }
  ctx.restore();
  if (style === "curly") {
    // a rounded mass of tight curls over the crown and down to the temples
    const curls = [];
    for (let i = 0; i <= 12; i++) {
      const a2 = Math.PI * (1.02 + (i / 12) * 0.96);
      curls.push([Math.cos(a2) * R * 0.86 + fx * 0.2, -R * 0.2 + Math.sin(a2) * R * 0.92, 17 + (i % 2) * 3]);
    }
    const blob = () => {
      for (const [cx, cy, r] of curls) {
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, TAU);
      }
      ctx.moveTo(R * 0.8, -R * 0.62);
      ctx.ellipse(fx * 0.2, -R * 0.66, R * 0.8, R * 0.34, 0, 0, TAU);
    };
    ctx.lineWidth = 5;
    ctx.strokeStyle = line(hair);
    ctx.beginPath();
    blob();
    ctx.stroke();
    ctx.fillStyle = hair;
    ctx.beginPath();
    blob();
    ctx.fill();
    // a few curl marks for texture
    ctx.strokeStyle = shade(hair, 25);
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 7; i++) {
      const cx = -R * 0.6 + i * R * 0.2 + fx * 0.2;
      const cy = -R * (0.72 + 0.12 * Math.sin(i * 2.1));
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0.9 * Math.PI, 1.9 * Math.PI);
      ctx.stroke();
    }
  }
  if (style !== "curly" && style !== "buzz") {
    // a full head of hair: a soft mass that sits over the crown (not clipped
    // inside the head, which left a strip of bare scalp on top), down to the
    // temples, with a side-swept fringe across the forehead
    const hairPath = () => {
      ctx.moveTo(-R * 0.93, R * 0.12);
      ctx.bezierCurveTo(-R * 1.06, -R * 0.7, -R * 0.62, -R * 1.13, fx * 0.3, -R * 1.12);
      ctx.bezierCurveTo(R * 0.66, -R * 1.13, R * 1.06, -R * 0.7, R * 0.93, R * 0.1);
      ctx.quadraticCurveTo(R * 0.84, -R * 0.36, R * 0.6 + fx * 0.6, -R * 0.5);
      ctx.bezierCurveTo(R * 0.3 + fx, -R * 0.62, -R * 0.05 + fx, -R * 0.46, -R * 0.3 + fx, -R * 0.54);
      ctx.quadraticCurveTo(-R * 0.72, -R * 0.62, -R * 0.84, -R * 0.2);
      ctx.closePath();
    };
    paint(ctx, hair, hairPath, 2.6);
    // a soft sheen and a parting strand, so it reads as hair, not a cap
    ctx.save();
    ctx.beginPath();
    hairPath();
    ctx.clip();
    ctx.strokeStyle = shade(hair, 22);
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-R * 0.5, -R * 0.88);
    ctx.quadraticCurveTo(-R * 0.1 + fx * 0.3, -R * 1.02, R * 0.32, -R * 0.92);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = shade(hair, -25);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-R * 0.25 + fx * 0.3, -R * 1.1);
    ctx.quadraticCurveTo(-R * 0.15 + fx * 0.6, -R * 0.8, -R * 0.3 + fx, -R * 0.56);
    ctx.stroke();
    ctx.restore();
  }

  if (style === "bob" || style === "long") {
    ctx.fillStyle = hair;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sd * (R * 0.84), 6, 15, R * 0.58, 0, 0, TAU);
      ctx.fill();
    }
  }

  const bt = (t + hash(seed) * 5) % 4.3;
  const blink =
    bt < 0.12 ||
    (bt > 2.1 && bt < 2.2 && hash(seed + Math.floor((t + hash(seed) * 5) / 4.3)) > 0.5);
  const ex = (sd) => fx + sd * 26 * (1 - Math.abs(face) * 0.25);
  const ey = -4;

  for (const sd of [-1, 1]) {
    const cx = ex(sd);
    if (blink) {
      ctx.strokeStyle = "#2a2230";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, ey, 9, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, ey, 11.5, 14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#2a2230";
    ctx.beginPath();
    ctx.ellipse(cx + eye[0] * 4.5, ey + eye[1] * 4.5 + 2, 7, 8.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx + eye[0] * 4.5 + 2.8, ey + eye[1] * 4.5 - 2, 2.4, 0, TAU);
    ctx.fill();
  }

  const mood = o.mood || "smile";
  const lift = mood === "worried" || mood === "o" ? 6 : 0;
  ctx.strokeStyle = shade(hair, -22);
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (const sd of [-1, 1]) {
    const cx = ex(sd);
    ctx.beginPath();
    if (mood === "worried") {
      ctx.moveTo(cx - sd * 11, ey - 22 - lift);
      ctx.lineTo(cx + sd * 11, ey - 18 - lift + 5);
    } else {
      ctx.moveTo(cx - 12, ey - 20 - lift);
      ctx.quadraticCurveTo(cx, ey - 25 - lift, cx + 12, ey - 20 - lift);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = shade(skin, -26);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(fx * 1.2 + 2, 8);
  ctx.quadraticCurveTo(fx * 1.2 + 8 * Math.sign(face || 1), 21, fx * 1.2 - 2, 23);
  ctx.stroke();

  ctx.fillStyle = "rgba(235,115,110,0.15)";
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(ex(sd) + sd * 7, 23, 11, 6, 0, 0, TAU);
    ctx.fill();
  }

  const mx = fx * 1.15;
  const my = 39;
  let open = 0;
  if (o.talk) {
    const syl = Math.sin(t * 13.1 + seed) * 0.55 + Math.sin(t * 7.7 + seed * 2) * 0.45;
    open = Math.max(0, syl) * (0.45 + 0.55 * Math.max(0, Math.sin(t * 1.9 + seed)));
  }
  if (mood === "o") open = Math.max(open, 0.55);
  if (open > 0.12) {
    paint(ctx, "#7a2b35", () => ctx.ellipse(mx, my + 2, 12 + open * 3.5, 4.5 + open * 10, 0, 0, TAU), 2.5);
    ctx.fillStyle = "#e46b7a";
    ctx.beginPath();
    ctx.ellipse(mx, my + 4 + open * 6, 7.5, 2.5 + open * 2.5, 0, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.strokeStyle = "#7a2b35";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    if (mood === "worried") {
      ctx.moveTo(mx - 13, my + 6);
      ctx.quadraticCurveTo(mx, my - 4, mx + 13, my + 6);
    } else if (mood === "flat") {
      ctx.moveTo(mx - 11, my + 2);
      ctx.lineTo(mx + 11, my + 2);
    } else {
      const w = mood === "happy" ? 18 : 14;
      ctx.moveTo(mx - w, my - 2);
      ctx.quadraticCurveTo(mx, my + (mood === "happy" ? 14 : 10), mx + w, my - 2);
    }
    ctx.stroke();
  }

  if (look.glasses && !o.goggles) {
    ctx.strokeStyle = "#2a2230";
    ctx.lineWidth = 3.5;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(ex(sd) - 18, ey - 15, 36, 30, 10);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(ex(-1) + 18, ey - 4);
    ctx.lineTo(ex(1) - 18, ey - 4);
    ctx.stroke();
  }
  if (o.goggles) {
    ctx.fillStyle = "#3a4250";
    ctx.fillRect(-R * 0.9, ey - 8, R * 1.8, 11);
    paint(ctx, "rgba(170,225,255,0.55)", () => ctx.roundRect(fx - 50, ey - 21, 100, 40, 17), 4);
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillRect(fx - 36, ey - 14, 20, 5.5);
  }
  if (o.earDefenders) {
    ctx.strokeStyle = "#e0a800";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(0, -6, R + 7, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    for (const sd of [-1, 1]) {
      paint(ctx, "#f2c230", () => ctx.roundRect(sd * (R - 2) - 17 - face * 9, -15, 34, 48, 13), 3.5);
    }
  }
}

export function walkAt(t, { x0, speed = 170, t0 = 0, stride = 240, s = 1 }) {
  const d = Math.max(0, t - t0) * speed;
  return { x: x0 + d, walk: d / (stride * s) };
}
