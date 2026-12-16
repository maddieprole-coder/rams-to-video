// Props for the scenes, drawn in the same slick flat style as the people
// (thin tinted outlines, soft shading, soft shadows). Positions are world
// pixels in the 1920 x 1440 frame; most props stand on the floor at y.

import { paint, shade, limb } from "./rig.js";

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function shadow(ctx, x, y, w, a = 0.16) {
  ctx.fillStyle = `rgba(20,30,50,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, w / 2, w * 0.09, 0, 0, TAU);
  ctx.fill();
}

function label(ctx, text, x, y, size, colour = "#1d2433", weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px 'Segoe UI', Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

/** Yellow A-frame wet floor sign. open 0 (folded, carried) .. 1 (standing open). */
export function wetFloorSign(ctx, x, y, open = 1, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (open > 0.5) shadow(ctx, 0, 0, 200 * open);
  const spread = 20 + 70 * open;
  paint(ctx, "#e8b400", () => {
    ctx.moveTo(-spread - 6, 0);
    ctx.lineTo(-38, -300);
    ctx.lineTo(-30, -300);
    ctx.lineTo(-spread + 10, 0);
    ctx.closePath();
  }, 3); // back leg
  paint(ctx, "#f7c51e", () => {
    ctx.moveTo(-spread, 0);
    ctx.lineTo(-40, -300);
    ctx.quadraticCurveTo(0, -336, 40, -300);
    ctx.lineTo(spread, 0);
    ctx.closePath();
  });
  paint(ctx, "#ffffff", () => {
    ctx.moveTo(0, -262);
    ctx.lineTo(42, -186);
    ctx.lineTo(-42, -186);
    ctx.closePath();
  }, 3);
  label(ctx, "!", 0, -206, 40);
  label(ctx, "CAUTION", 0, -146, 24);
  label(ctx, "WET FLOOR", 0, -114, 24);
  ctx.restore();
}

/** Mop bucket with wringer, on wheels. */
export function mopBucket(ctx, x, y) {
  shadow(ctx, x, y, 240);
  paint(ctx, "#f2c230", () => ctx.roundRect(x - 110, y - 150, 220, 130, 18));
  paint(ctx, "#8fc6e8", () => ctx.roundRect(x - 96, y - 150, 120, 16, 6), 0);
  paint(ctx, "#8a96a3", () => ctx.roundRect(x + 10, y - 200, 90, 60, 10));
  for (const dx of [-80, 80]) paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 12, 14, 0, TAU), 3);
}

/** A flat mop: handle from top to head. Returns nothing; head is a flat pad on the floor. */
export function mop(ctx, top, head) {
  limb(ctx, [top, head], 13, "#b07a44");
  paint(ctx, "#5d6673", () => ctx.roundRect(head[0] - 18, head[1] - 22, 36, 22, 6), 3);
  paint(ctx, "#f1ede3", () => ctx.roundRect(head[0] - 80, head[1] - 10, 160, 22, 10), 3);
}

/** Water on the floor: a sheen that can grow (0..1). */
export function wetPatch(ctx, x, y, w, amount = 1) {
  if (amount <= 0) return;
  ctx.fillStyle = `rgba(120,185,235,${0.35 * amount})`;
  ctx.beginPath();
  ctx.ellipse(x, y, (w / 2) * amount, 34 * amount, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.5 * amount})`;
  ctx.beginPath();
  ctx.ellipse(x - w * 0.18 * amount, y - 8, 60 * amount, 6, 0, 0, TAU);
  ctx.fill();
}

/** Small under-desk office bin (open top). fill 0..1 of rubbish, liner = whether the bag is still in. */
export function deskBin(ctx, x, y, liner = true) {
  shadow(ctx, x, y, 130);
  paint(ctx, "#5f6b78", () => {
    ctx.moveTo(x - 58, y - 150);
    ctx.lineTo(x + 58, y - 150);
    ctx.lineTo(x + 46, y);
    ctx.lineTo(x - 46, y);
    ctx.closePath();
  });
  if (liner) {
    paint(ctx, "#2f3440", () => ctx.roundRect(x - 64, y - 158, 128, 18, 8), 3);
    ctx.fillStyle = "#e8e4da";
    ctx.fillRect(x - 30, y - 166, 26, 12);
  }
}

/**
 * A bin bag. state: "lifting" (open, held by both edges), "tied" (knotted, held by the knot).
 * grip: the point it hangs from. full: size.
 */
export function binBag(ctx, grip, state = "tied", colour = "#2f3440", s = 1) {
  const [x, y] = grip;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (state === "tied") {
    paint(ctx, colour, () => {
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(-70, 60, -66, 140);
      ctx.quadraticCurveTo(-60, 200, 0, 204);
      ctx.quadraticCurveTo(60, 200, 66, 140);
      ctx.quadraticCurveTo(70, 60, 8, 0);
      ctx.closePath();
    });
    paint(ctx, colour, () => ctx.ellipse(0, -6, 14, 12, 0, 0, TAU), 3); // knot
    paint(ctx, colour, () => ctx.ellipse(-12, -18, 10, 16, -0.6, 0, TAU), 3); // ears of the knot
    paint(ctx, colour, () => ctx.ellipse(12, -18, 10, 16, 0.6, 0, TAU), 3);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.ellipse(-30, 110, 14, 50, 0.1, 0, TAU);
    ctx.fill();
  } else {
    // open bag held by its rim with both hands: rim from (-w,0) to (w,0)
    const w = state.w || 60;
    paint(ctx, colour, () => {
      ctx.moveTo(-w, 0);
      ctx.quadraticCurveTo(-w - 10, 90, -40, 150);
      ctx.quadraticCurveTo(0, 170, 40, 150);
      ctx.quadraticCurveTo(w + 10, 90, w, 0);
      ctx.closePath();
    });
  }
  ctx.restore();
}

/** Open bag between two hands (lifting a liner out by its edges). */
export function openBag(ctx, L, R, colour = "#2f3440") {
  const cx = (L[0] + R[0]) / 2;
  const top = Math.max(L[1], R[1]);
  paint(ctx, colour, () => {
    ctx.moveTo(L[0], L[1]);
    ctx.quadraticCurveTo(L[0] - 12, top + 90, cx - 30, top + 160);
    ctx.quadraticCurveTo(cx, top + 176, cx + 30, top + 160);
    ctx.quadraticCurveTo(R[0] + 12, top + 90, R[0], R[1]);
    ctx.quadraticCurveTo(cx, Math.min(L[1], R[1]) + 14, L[0], L[1]);
    ctx.closePath();
  });
  ctx.fillStyle = "#e8e4da";
  ctx.fillRect(cx - 16, top - 6, 30, 14); // paper poking out
}

/** Large wheelie bin; lid 0 closed .. 1 open (hinged at the back). */
export function wheelieBin(ctx, x, y, lid = 0, colour = "#2f6f4f") {
  shadow(ctx, x, y, 280);
  paint(ctx, colour, () => {
    ctx.moveTo(x - 120, y - 330);
    ctx.lineTo(x + 120, y - 330);
    ctx.lineTo(x + 104, y - 10);
    ctx.lineTo(x - 104, y - 10);
    ctx.closePath();
  });
  ctx.fillStyle = shade(colour, -15);
  ctx.fillRect(x - 100, y - 250, 200, 10);
  paint(ctx, "#2b2f3a", () => ctx.arc(x + 80, y - 14, 20, 0, TAU), 3);
  // lid rotates up about the back hinge (drawn as a squashing panel)
  const h = 34 + lid * 150;
  paint(ctx, shade(colour, 10), () => {
    ctx.moveTo(x - 130, y - 330);
    ctx.lineTo(x + 130, y - 330);
    ctx.lineTo(x + 124 - lid * 10, y - 330 - h);
    ctx.lineTo(x - 124 + lid * 10, y - 330 - h);
    ctx.closePath();
  });
  if (lid > 0.2) {
    ctx.fillStyle = "rgba(10,15,20,0.55)";
    ctx.fillRect(x - 110, y - 336, 220, 10);
  }
}

/** Trigger spray bottle; tilt in radians. Nozzle points to +x. */
export function sprayBottle(ctx, x, y, tilt = 0, colour = "#2f6fd6", s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  paint(ctx, "#eef4f8", () => ctx.roundRect(-24, -6, 48, 92, 12));
  ctx.fillStyle = "rgba(47,111,214,0.25)";
  ctx.fillRect(-20, 30, 40, 52);
  paint(ctx, colour, () => ctx.roundRect(-16, -40, 32, 36, 6), 3);
  paint(ctx, colour, () => ctx.roundRect(8, -42, 40, 14, 4), 3);
  paint(ctx, colour, () => ctx.roundRect(4, -28, 10, 26, 4), 3); // trigger
  ctx.restore();
}

/** Spray mist from the nozzle at (x, y) toward dir (1 right, -1 left). amount 0..1. */
export function mist(ctx, x, y, dir, t, amount = 1) {
  if (amount <= 0) return;
  for (let i = 0; i < 16; i++) {
    const p = (t * 2.2 + i / 16) % 1;
    ctx.fillStyle = `rgba(170,215,245,${0.75 * (1 - p) * amount})`;
    ctx.beginPath();
    ctx.ellipse(x + dir * p * 220, y + Math.sin(i * 7.3) * p * 50, 6 + p * 22, 6 + p * 22, 0, 0, TAU);
    ctx.fill();
  }
}

/** A concentrate container with a hazard label (COSHH). */
export function concentrate(ctx, x, y, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  paint(ctx, "#f3f3f0", () => ctx.roundRect(-40, -60, 80, 120, 14));
  paint(ctx, "#d6332f", () => ctx.roundRect(-14, -82, 28, 24, 6), 3);
  ctx.save();
  ctx.translate(0, 2);
  ctx.rotate(Math.PI / 4);
  paint(ctx, "#ffffff", () => ctx.rect(-18, -18, 36, 36), 0);
  ctx.strokeStyle = "#d6332f";
  ctx.lineWidth = 5;
  ctx.strokeRect(-18, -18, 36, 36);
  ctx.restore();
  label(ctx, "!", 0, 2, 26);
  ctx.restore();
}

/** Folded cleaning cloth in a colour (colour-coded cleaning). */
export function cloth(ctx, x, y, colour = "#2f6fd6", ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, colour, () => ctx.roundRect(-34, -22, 68, 44, 8), 3);
  ctx.strokeStyle = shade(colour, 25);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.lineTo(28, 0);
  ctx.stroke();
  ctx.restore();
}

/** Sparkle of something now clean. */
export function sparkle(ctx, x, y, t, phase = 0, size = 1) {
  const a = Math.max(0, Math.sin(t * 4 + phase));
  if (a <= 0.05) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(a * size, a * size);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 8 : 30;
    const ang = (i * Math.PI) / 4;
    ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Upright vacuum cleaner (the office kind). */
export function vacuum(ctx, x, y, colour = "#d6332f") {
  shadow(ctx, x, y, 200);
  paint(ctx, colour, () => ctx.roundRect(x - 80, y - 190, 160, 180, 70));
  paint(ctx, "#2b2f3a", () => ctx.roundRect(x - 50, y - 150, 100, 40, 14), 3);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x - 24, y - 130, 9, 0, TAU);
  ctx.arc(x + 24, y - 130, 9, 0, TAU);
  ctx.fill();
  for (const dx of [-50, 50]) paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 10, 16, 0, TAU), 3);
  limb(ctx, [[x + 40, y - 170], [x + 90, y - 330]], 12, "#9aa4ae");
  paint(ctx, "#2b2f3a", () => ctx.roundRect(x + 74, y - 350, 40, 26, 8), 3);
}

/** A cable as a smooth curve through points. */
export function cable(ctx, pts, colour = "#2b2f3a", w = 9) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const l = pts.at(-1);
  ctx.lineTo(l[0], l[1]);
  ctx.stroke();
}

/** A UK 3-pin plug, held at (x, y). */
export function plug(ctx, x, y, ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, "#f4f4f2", () => ctx.roundRect(-22, -30, 44, 52, 8), 3);
  ctx.fillStyle = "#9aa4ae";
  ctx.fillRect(-12, -44, 7, 14);
  ctx.fillRect(5, -44, 7, 14);
  ctx.fillRect(-3, -52, 7, 20);
  ctx.restore();
}

/** Wall socket with an RCD adaptor (test/reset buttons). */
export function socket(ctx, x, y, rcd = true) {
  paint(ctx, "#f4f4f2", () => ctx.roundRect(x - 50, y - 40, 100, 80, 10), 3);
  ctx.fillStyle = "#3a4250";
  ctx.fillRect(x - 20, y - 18, 8, 16);
  ctx.fillRect(x + 12, y - 18, 8, 16);
  ctx.fillRect(x - 4, y + 6, 8, 14);
  if (rcd) {
    paint(ctx, "#ffffff", () => ctx.roundRect(x - 34, y - 26, 68, 70, 8), 3);
    paint(ctx, "#2f9e57", () => ctx.roundRect(x - 22, y - 14, 18, 12, 3), 0);
    paint(ctx, "#d6332f", () => ctx.roundRect(x + 4, y - 14, 18, 12, 3), 0);
    label(ctx, "RCD", x, y + 18, 16);
  }
}

/**
 * A mains lead plugged into a wall socket at (sx, sy): the socket, the plug
 * in it, and a cable that drops down the wall and runs along the floor
 * through `via` points to `to` (where it enters the machine). Nothing is ever
 * left with a loose end.
 */
export function mainsLead(ctx, sx, sy, via, to, { rcd = false, colour = "#2b2f3a", floorY } = {}) {
  socket(ctx, sx, sy, rcd);
  const fy = floorY ?? to[1];
  // plug face in the socket
  paint(ctx, "#f4f4f2", () => ctx.roundRect(sx - 24, sy - 10, 48, 50, 9), 3);
  ctx.fillStyle = "rgba(20,30,60,0.12)";
  ctx.fillRect(sx + 6, sy - 8, 16, 46);
  const pts = [[sx, sy + 40], [sx, sy + 70], [sx + 10, fy], ...via, to];
  cable(ctx, pts, colour, 9);
  // a cable grommet where it goes into the machine
  paint(ctx, "#3a4250", () => ctx.arc(to[0], to[1], 9, 0, TAU), 2);
}

/** A plug lying unplugged on the floor at (x, y), its cable leaving to the right. */
export function plugOnFloor(ctx, x, y) {
  paint(ctx, "#f4f4f2", () => ctx.roundRect(x - 30, y - 22, 52, 34, 8), 3);
  ctx.fillStyle = "#9aa4ae";
  ctx.fillRect(x - 46, y - 14, 16, 6);
  ctx.fillRect(x - 46, y - 2, 16, 6);
}

/** "DO NOT USE" tag hanging from a string at (x, y). */
export function doNotUseTag(ctx, x, y, s = 1, swing = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  ctx.scale(s, s);
  ctx.strokeStyle = "#3a4250";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 30);
  ctx.stroke();
  paint(ctx, "#d6332f", () => ctx.roundRect(-46, 30, 92, 64, 8), 3);
  label(ctx, "DO NOT", 0, 50, 17, "#fff");
  label(ctx, "USE", 0, 74, 20, "#fff");
  ctx.restore();
}

/** A step ladder standing at x with its top step at height h. Returns step heights. */
export function stepLadder(ctx, x, y, h = 430) {
  shadow(ctx, x, y, 300);
  const n = 4;
  for (const dx of [-90, 90]) limb(ctx, [[x + dx * 1.15, y], [x + dx * 0.62, y - h - 60]], 16, "#9aa4ae"); // front stiles
  limb(ctx, [[x - 80, y - h * 0.45], [x + 80, y - h * 0.45]], 6, "#d6332f"); // locking spreader
  const steps = [];
  for (let i = 1; i <= n; i++) {
    const sy = y - (h / n) * i;
    const k = 1.15 - (0.53 * i) / n;
    paint(ctx, "#c3cbd3", () => ctx.roundRect(x - 90 * k, sy - 10, 180 * k, 20, 4), 3);
    steps.push(sy - 10);
  }
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 64, y - h - 80, 128, 28, 8), 3); // top cap / handle
  return steps;
}

/** Yellow sharps box with a lid. */
export function sharpsBox(ctx, x, y) {
  shadow(ctx, x, y, 150);
  paint(ctx, "#f2c230", () => ctx.roundRect(x - 70, y - 130, 140, 130, 10));
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 78, y - 150, 156, 28, 8), 3);
  label(ctx, "SHARPS", x, y - 70, 24);
}

/** A used needle (syringe) at (x, y) at an angle. */
export function needle(ctx, x, y, ang = 0, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  paint(ctx, "rgba(235,245,250,0.95)", () => ctx.roundRect(-30, -8, 50, 16, 5), 3);
  paint(ctx, "#ff8a3d", () => ctx.roundRect(-40, -6, 12, 12, 3), 2);
  ctx.strokeStyle = "#9aa4ae";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(52, 0);
  ctx.stroke();
  ctx.restore();
}

/** Litter picker from the hand (x, y) to the jaws at (jx, jy). */
export function litterPicker(ctx, hand, jaws) {
  limb(ctx, [hand, jaws], 9, "#9aa4ae");
  paint(ctx, "#2f6fd6", () => ctx.roundRect(hand[0] - 14, hand[1] - 22, 28, 44, 8), 3);
  ctx.strokeStyle = "#3a4250";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(jaws[0] - 10, jaws[1] - 4);
  ctx.lineTo(jaws[0] - 14, jaws[1] + 14);
  ctx.moveTo(jaws[0] + 10, jaws[1] - 4);
  ctx.lineTo(jaws[0] + 14, jaws[1] + 14);
  ctx.stroke();
}

/** A cardboard box, held or standing, centred at x with its bottom at y. */
export function cardboardBox(ctx, x, y, w = 190, h = 140) {
  paint(ctx, "#c99a5b", () => ctx.roundRect(x - w / 2, y - h, w, h, 6));
  ctx.fillStyle = "#b5854a";
  ctx.fillRect(x - w * 0.08, y - h, w * 0.16, h * 0.4);
  paint(ctx, "#f5f1e8", () => ctx.roundRect(x + w * 0.12, y - h * 0.5, w * 0.28, h * 0.22, 3), 2);
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  ctx.fillRect(x + w * 0.25, y - h, w * 0.25, h);
}

/** Flat platform trolley (a mechanical aid). handle on the left. */
export function trolley(ctx, x, y, handleRight = false) {
  const h = handleRight ? -1 : 1; // the handle is at the far end from whoever loads it
  shadow(ctx, x, y, 300);
  paint(ctx, "#2f6fd6", () => ctx.roundRect(x - 140, y - 60, 280, 26, 6));
  limb(ctx, [[x - h * 134, y - 50], [x - h * 150, y - 290]], 12, "#5d6673");
  limb(ctx, [[x - h * 170, y - 290], [x - h * 130, y - 290]], 12, "#5d6673");
  for (const dx of [-110, 110]) paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 16, 18, 0, TAU), 3);
}

/** Mobile phone, held at (x, y). */
export function phone(ctx, x, y, ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-16, -32, 32, 64, 7), 3);
  ctx.fillStyle = "#7fc3f0";
  ctx.fillRect(-11, -25, 22, 46);
  ctx.restore();
}

/** Clipboard held at (x, y) (its centre), with ticked lines appearing (ticks 0..n). */
export function clipboard(ctx, x, y, ticks = 0, ang = 0, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  paint(ctx, "#a9865c", () => ctx.roundRect(-55, -72, 110, 144, 8), 3);
  paint(ctx, "#ffffff", () => ctx.roundRect(-46, -58, 92, 122, 4), 2);
  paint(ctx, "#9aa4ae", () => ctx.roundRect(-20, -80, 40, 18, 5), 2);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#c9d3da";
    ctx.fillRect(-14, -40 + i * 26, 48, 6);
    ctx.strokeStyle = "#7a8590";
    ctx.lineWidth = 2;
    ctx.strokeRect(-36, -45 + i * 26, 14, 14);
    if (i < ticks) {
      ctx.strokeStyle = "#2f9e57";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-34, -38 + i * 26);
      ctx.lineTo(-29, -33 + i * 26);
      ctx.lineTo(-20, -46 + i * 26);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function pen(ctx, x, y) {
  limb(ctx, [[x, y], [x + 18, y - 44]], 6, "#2f6fd6");
}

/** Traffic cone. */
export function cone(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shadow(ctx, 0, 0, 110);
  paint(ctx, "#f26a1b", () => {
    ctx.moveTo(-40, -6);
    ctx.lineTo(-10, -140);
    ctx.lineTo(10, -140);
    ctx.lineTo(40, -6);
    ctx.closePath();
  });
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-28, -50);
  ctx.lineTo(-20, -86);
  ctx.lineTo(20, -86);
  ctx.lineTo(28, -50);
  ctx.fill();
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-52, -10, 104, 14, 4), 2);
  ctx.restore();
}

/** First aid kit, held by its handle at (x, y). */
export function firstAidKit(ctx, x, y) {
  paint(ctx, "#2f9e57", () => ctx.roundRect(x - 60, y + 10, 120, 84, 10));
  ctx.strokeStyle = "#2b2f3a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 12);
  ctx.lineTo(x - 20, y);
  ctx.lineTo(x + 20, y);
  ctx.lineTo(x + 20, y + 12);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.fillRect(x - 8, y + 26, 16, 52);
  ctx.fillRect(x - 26, y + 44, 52, 16);
}

/** Speech bubble with text. */
export function bubble(ctx, x, y, text, s = 1, w = 230, tail = -1) {
  if (s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  paint(ctx, "#ffffff", () => {
    ctx.roundRect(-w / 2, -100, w, 100, 30);
  }, 3);
  paint(ctx, "#ffffff", () => {
    ctx.moveTo(tail * 20, -4);
    ctx.lineTo(tail * 60, 46);
    ctx.lineTo(tail * -20, -4);
  }, 0);
  label(ctx, text, 0, -50, 56);
  ctx.restore();
}

/** Green tick badge that pops in (s 0..1). */
export function tick(ctx, x, y, s) {
  if (s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "rgba(20,30,50,0.15)";
  ctx.beginPath();
  ctx.arc(4, 8, 54, 0, TAU);
  ctx.fill();
  paint(ctx, "#2f9e57", () => ctx.arc(0, 0, 52, 0, TAU), 3);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-22, 2);
  ctx.lineTo(-6, 20);
  ctx.lineTo(26, -18);
  ctx.stroke();
  ctx.restore();
}

/** Red cross badge (the wrong way). */
export function cross(ctx, x, y, s) {
  if (s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  paint(ctx, "#d6332f", () => ctx.arc(0, 0, 52, 0, TAU), 3);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-20, -20);
  ctx.lineTo(20, 20);
  ctx.moveTo(20, -20);
  ctx.lineTo(-20, 20);
  ctx.stroke();
  ctx.restore();
}

/** Warning triangle with "!" (a hazard spotted). */
export function hazardBadge(ctx, x, y, s) {
  if (s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  paint(ctx, "#f7c51e", () => {
    ctx.moveTo(0, -56);
    ctx.lineTo(56, 44);
    ctx.lineTo(-56, 44);
    ctx.closePath();
  }, 5);
  label(ctx, "!", 0, 10, 56);
  ctx.restore();
}

/** Sound or noise waves from (x, y). */
export function noiseLines(ctx, x, y, t, dir = 1, colour = "#d6332f") {
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.5 + i / 3) % 1;
    ctx.globalAlpha = 1 - p;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(x, y, 30 + p * 90, dir > 0 ? -0.6 : Math.PI - 0.6, dir > 0 ? 0.6 : Math.PI + 0.6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Pop-in scale: 0 before at, springs to 1. */
export function pop(t, at, dur = 0.4) {
  const x = clamp01((t - at) / dur);
  if (x === 0) return 0;
  return 1 + Math.sin(x * Math.PI) * 0.22 * (1 - x) - Math.pow(1 - x, 3);
}
