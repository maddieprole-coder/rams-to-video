// Props for the scenes, drawn in a clean educational 2D style with layered
// parts, subtle tonal depth, and grounded contact. Positions are world pixels
// in the 1920 x 1440 frame; most props stand on the floor at y.

import { paint, shade, limb } from "./rig.js";

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function shadow(ctx, x, y, w, a = 0.16) {
  ctx.fillStyle = `rgba(20,30,50,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, w / 2, Math.max(8, w * 0.085), 0, 0, TAU);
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
  if (open > 0.35) shadow(ctx, 0, 0, 220 * open, 0.16 * open);

  const spread = 16 + 76 * open;
  const topY = -312;

  // Back leg and cross-brace
  paint(ctx, shade("#e8b400", -14), () => {
    ctx.moveTo(-spread - 6, -4);
    ctx.lineTo(-34, topY + 12);
    ctx.lineTo(-24, topY + 12);
    ctx.lineTo(-spread + 10, -4);
    ctx.closePath();
  }, 2.6);
  ctx.strokeStyle = shade("#e8b400", -22);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-spread * 0.65, -90);
  ctx.lineTo(spread * 0.55, -90);
  ctx.stroke();

  // Front A-frame panel
  paint(ctx, "#f7c51e", () => {
    ctx.moveTo(-spread, -4);
    ctx.lineTo(-38, topY + 8);
    ctx.quadraticCurveTo(0, topY - 34, 38, topY + 8);
    ctx.lineTo(spread, -4);
    ctx.lineTo(spread - 16, -4);
    ctx.lineTo(24, topY + 16);
    ctx.lineTo(-24, topY + 16);
    ctx.lineTo(-spread + 16, -4);
    ctx.closePath();
  }, 2.8);

  // Inner face plate
  paint(ctx, shade("#f7c51e", 6), () => {
    ctx.moveTo(-spread + 14, -10);
    ctx.lineTo(-24, topY + 14);
    ctx.lineTo(24, topY + 14);
    ctx.lineTo(spread - 14, -10);
    ctx.closePath();
  }, 2.2);

  // Rubber foot pads
  for (const fx of [-spread + 4, spread - 12]) {
    paint(ctx, "#2b2f3a", () => ctx.roundRect(fx - 4, -8, 16, 8, 3), 2);
  }

  // Hazard triangle & lettering
  paint(ctx, "#ffffff", () => {
    ctx.moveTo(0, -264);
    ctx.lineTo(44, -186);
    ctx.lineTo(-44, -186);
    ctx.closePath();
  }, 2.6);
  label(ctx, "!", 0, -206, 40);
  label(ctx, "CAUTION", 0, -146, 23);
  label(ctx, "WET FLOOR", 0, -114, 23);
  ctx.restore();
}

/** Mop bucket with wringer, on wheels. */
export function mopBucket(ctx, x, y) {
  shadow(ctx, x, y, 250);

  // Rear castors
  for (const dx of [-76, 76]) {
    paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 12, 13, 0, TAU), 2.5);
    paint(ctx, "#7c8590", () => ctx.arc(x + dx, y - 12, 5, 0, TAU), 0);
  }

  // Main bucket body with upper rim lip
  paint(ctx, "#f2c230", () => ctx.roundRect(x - 112, y - 146, 224, 128, 18), 2.8);
  paint(ctx, shade("#f2c230", -12), () => ctx.roundRect(x - 104, y - 46, 208, 26, 8), 0);
  paint(ctx, shade("#f2c230", 12), () => ctx.roundRect(x - 116, y - 154, 232, 18, 8), 2.6);

  // Water surface inside
  paint(ctx, "#8fc6e8", () => ctx.roundRect(x - 98, y - 148, 124, 14, 6), 2);

  // Side wringer press & lever arm
  paint(ctx, "#7d8793", () => ctx.roundRect(x + 14, y - 196, 88, 52, 9), 2.6);
  paint(ctx, "#525b66", () => ctx.roundRect(x + 24, y - 184, 68, 14, 4), 2);
  limb(ctx, [[x + 88, y - 188], [x + 114, y - 236], [x + 132, y - 236]], 9, "#d6332f");

  // Front castors
  for (const dx of [-84, 84]) {
    paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 11, 13, 0, TAU), 2.5);
    paint(ctx, "#7c8590", () => ctx.arc(x + dx, y - 11, 5, 0, TAU), 0);
  }
}

/** A flat mop: handle from top to head. */
export function mop(ctx, top, head) {
  const dx = head[0] - top[0];
  const dy = head[1] - top[1];
  const ang = Math.atan2(dy, dx);

  // Metal pole with grip sleeve at top
  limb(ctx, [top, head], 12, "#9aa4ae");
  ctx.save();
  ctx.translate(top[0], top[1]);
  ctx.rotate(ang);
  paint(ctx, "#2f6fd6", () => ctx.roundRect(-18, -8, 44, 16, 6), 2.2);
  ctx.restore();

  // Swivel bracket & microfibre pad on floor
  paint(ctx, "#4a535e", () => ctx.roundRect(head[0] - 22, head[1] - 24, 44, 14, 5), 2.4);
  paint(ctx, "#687380", () => ctx.roundRect(head[0] - 76, head[1] - 14, 152, 10, 4), 2.2);
  paint(ctx, "#f4f0e6", () => ctx.roundRect(head[0] - 84, head[1] - 6, 168, 14, 6), 2.4);
  ctx.strokeStyle = "#d5cfc2";
  ctx.lineWidth = 2;
  for (const ox of [-52, -18, 18, 52]) {
    ctx.beginPath();
    ctx.moveTo(head[0] + ox, head[1] - 5);
    ctx.lineTo(head[0] + ox, head[1] + 7);
    ctx.stroke();
  }
}

/** Water on the floor: a sheen that can grow (0..1). */
export function wetPatch(ctx, x, y, w, amount = 1) {
  if (amount <= 0) return;
  const rx = Math.max(12, (w / 2) * amount);
  const ry = Math.max(6, 32 * amount);
  ctx.fillStyle = `rgba(110,180,235,${0.32 * amount})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgba(140,200,245,${0.45 * amount})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${0.55 * amount})`;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.28, y - ry * 0.22, rx * 0.26, Math.max(3, ry * 0.16), -0.08, 0, TAU);
  ctx.fill();
}

/** Small under-desk office bin (open top). */
export function deskBin(ctx, x, y, liner = true) {
  shadow(ctx, x, y, 136);
  // Dark interior rim
  paint(ctx, "#3d4652", () => ctx.ellipse(x, y - 150, 58, 12, 0, 0, TAU), 2.4);

  // Tapered bin shell with vertical rib detail
  paint(ctx, "#5f6b78", () => {
    ctx.moveTo(x - 58, y - 150);
    ctx.lineTo(x + 58, y - 150);
    ctx.lineTo(x + 44, y - 4);
    ctx.lineTo(x - 44, y - 4);
    ctx.closePath();
  }, 2.8);
  ctx.strokeStyle = shade("#5f6b78", -16);
  ctx.lineWidth = 2.5;
  for (const rx of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.moveTo(x + rx, y - 134);
    ctx.lineTo(x + rx * 0.8, y - 16);
    ctx.stroke();
  }

  // Top collar & folded liner edge
  paint(ctx, shade("#5f6b78", 12), () => ctx.roundRect(x - 62, y - 156, 124, 12, 5), 2.4);
  if (liner) {
    paint(ctx, "#2c313b", () => ctx.roundRect(x - 64, y - 164, 128, 14, 6), 2.4);
    ctx.fillStyle = "#ece7dc";
    ctx.beginPath();
    ctx.moveTo(x - 26, y - 164);
    ctx.lineTo(x - 18, y - 182);
    ctx.lineTo(x - 4, y - 164);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * A bin bag. state: "lifting" (open, held by both edges), "tied" (knotted, held by the knot).
 * grip: the point it hangs from.
 */
export function binBag(ctx, grip, state = "tied", colour = "#2f3440", s = 1) {
  const [x, y] = grip;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (state === "tied") {
    paint(ctx, colour, () => {
      ctx.moveTo(-6, 4);
      ctx.bezierCurveTo(-68, 48, -72, 138, -58, 186);
      ctx.quadraticCurveTo(-48, 206, 0, 206);
      ctx.quadraticCurveTo(48, 206, 58, 186);
      ctx.bezierCurveTo(72, 138, 68, 48, 6, 4);
      ctx.closePath();
    }, 2.8);
    // Soft highlight & bottom gusset crease
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.ellipse(-28, 106, 12, 48, 0.12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = shade(colour, -22);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-36, 192);
    ctx.lineTo(36, 192);
    ctx.stroke();

    // Knot & tie-off ears
    paint(ctx, shade(colour, 8), () => ctx.ellipse(0, -4, 15, 11, 0, 0, TAU), 2.6);
    paint(ctx, colour, () => ctx.ellipse(-13, -16, 9, 15, -0.55, 0, TAU), 2.4);
    paint(ctx, colour, () => ctx.ellipse(13, -16, 9, 15, 0.55, 0, TAU), 2.4);
  } else {
    const w = state.w || 60;
    paint(ctx, colour, () => {
      ctx.moveTo(-w, 0);
      ctx.bezierCurveTo(-w - 14, 76, -54, 148, -36, 166);
      ctx.quadraticCurveTo(0, 178, 36, 166);
      ctx.bezierCurveTo(54, 148, w + 14, 76, w, 0);
      ctx.closePath();
    }, 2.6);
  }
  ctx.restore();
}

/** Open bag between two hands (lifting a liner out by its edges). */
export function openBag(ctx, L, R, colour = "#2f3440") {
  const cx = (L[0] + R[0]) / 2;
  const top = Math.max(L[1], R[1]);
  paint(ctx, colour, () => {
    ctx.moveTo(L[0], L[1]);
    ctx.bezierCurveTo(L[0] - 16, top + 74, cx - 44, top + 148, cx - 26, top + 166);
    ctx.quadraticCurveTo(cx, top + 180, cx + 26, top + 166);
    ctx.bezierCurveTo(cx + 44, top + 148, R[0] + 16, top + 74, R[0], R[1]);
    ctx.quadraticCurveTo(cx, Math.min(L[1], R[1]) + 16, L[0], L[1]);
    ctx.closePath();
  }, 2.8);
  paint(ctx, "#ece7dc", () => ctx.roundRect(cx - 18, top - 10, 26, 18, 3), 2);
}

/** Large wheelie bin; lid 0 closed .. 1 open (hinged at the back). */
export function wheelieBin(ctx, x, y, lid = 0, colour = "#2f6f4f") {
  shadow(ctx, x, y, 290);
  // Axle & rear wheels
  limb(ctx, [[x - 112, y - 24], [x + 112, y - 24]], 10, "#3a4250");
  for (const wx of [-114, 114]) {
    paint(ctx, "#2b2f3a", () => ctx.arc(x + wx, y - 22, 22, 0, TAU), 2.8);
    paint(ctx, "#8d98a4", () => ctx.arc(x + wx, y - 22, 8, 0, TAU), 2);
  }

  // Bin body with front grip lip
  paint(ctx, colour, () => {
    ctx.moveTo(x - 120, y - 328);
    ctx.lineTo(x + 120, y - 328);
    ctx.lineTo(x + 102, y - 12);
    ctx.lineTo(x - 102, y - 12);
    ctx.closePath();
  }, 2.8);
  paint(ctx, shade(colour, -14), () => ctx.roundRect(x - 114, y - 268, 228, 12, 5), 0);

  // Lid
  const h = 30 + lid * 145;
  paint(ctx, shade(colour, 10), () => {
    ctx.moveTo(x - 128, y - 328);
    ctx.lineTo(x + 128, y - 328);
    ctx.lineTo(x + 122 - lid * 8, y - 328 - h);
    ctx.lineTo(x - 122 + lid * 8, y - 328 - h);
    ctx.closePath();
  }, 2.8);
  if (lid > 0.2) {
    ctx.fillStyle = "rgba(15,22,30,0.52)";
    ctx.fillRect(x - 108, y - 334, 216, 10);
  }
}

/** Trigger spray bottle; tilt in radians. Nozzle points to +x. */
export function sprayBottle(ctx, x, y, tilt = 0, colour = "#2f6fd6", s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);

  // Bottle body, liquid level & front label band
  paint(ctx, "#f0f5f9", () => ctx.roundRect(-24, -4, 48, 92, 13), 2.6);
  ctx.fillStyle = shade(colour, 35);
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.roundRect(-21, 32, 42, 53, 10);
  ctx.fill();
  ctx.globalAlpha = 1;
  paint(ctx, colour, () => ctx.roundRect(-22, 18, 44, 28, 4), 2);

  // Neck collar, trigger head, nozzle & trigger lever
  paint(ctx, "#3a4250", () => ctx.roundRect(-12, -14, 24, 12, 4), 2.2);
  paint(ctx, colour, () => ctx.roundRect(-16, -42, 34, 30, 7), 2.5);
  paint(ctx, shade(colour, -12), () => ctx.roundRect(14, -40, 32, 13, 5), 2.4);
  paint(ctx, "#3a4250", () => ctx.roundRect(4, -26, 9, 24, 4), 2.2);
  ctx.restore();
}

/** Spray mist from the nozzle at (x, y) toward dir (1 right, -1 left). amount 0..1. */
export function mist(ctx, x, y, dir, t, amount = 1) {
  if (amount <= 0) return;
  for (let i = 0; i < 16; i++) {
    const p = (t * 2.2 + i / 16) % 1;
    ctx.fillStyle = `rgba(170,215,245,${0.75 * (1 - p) * amount})`;
    ctx.beginPath();
    ctx.ellipse(x + dir * p * 220, y + Math.sin(i * 7.3) * p * 50, 6 + p * 20, 6 + p * 20, 0, 0, TAU);
    ctx.fill();
  }
}

/** A concentrate container with a hazard label (COSHH). */
export function concentrate(ctx, x, y, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Jerrycan body, side grip & cap
  paint(ctx, "#f2f3ef", () => ctx.roundRect(-42, -58, 84, 118, 14), 2.8);
  paint(ctx, shade("#f2f3ef", -12), () => ctx.roundRect(-30, -44, 44, 14, 6), 2);
  paint(ctx, "#d6332f", () => ctx.roundRect(-15, -80, 30, 24, 6), 2.5);

  // Hazard diamond
  ctx.save();
  ctx.translate(4, 10);
  ctx.rotate(Math.PI / 4);
  paint(ctx, "#ffffff", () => ctx.rect(-17, -17, 34, 34), 0);
  ctx.strokeStyle = "#d6332f";
  ctx.lineWidth = 4.5;
  ctx.strokeRect(-17, -17, 34, 34);
  ctx.restore();
  label(ctx, "!", 4, 11, 24);
  ctx.restore();
}

/** Folded cleaning cloth in a colour (colour-coded cleaning). */
export function cloth(ctx, x, y, colour = "#2f6fd6", ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, colour, () => ctx.roundRect(-36, -22, 72, 44, 9), 2.6);
  paint(ctx, shade(colour, -10), () => ctx.roundRect(-30, -14, 60, 28, 6), 0);
  ctx.strokeStyle = shade(colour, 28);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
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

/** Numatic Henry-style canister vacuum standing on the floor at (x, y). */
export function vacuum(ctx, x, y, colour = "#d6332f") {
  const black = "#252932";
  const hoseDir = -1;

  shadow(ctx, x, y, 224);

  // Flared base bumper & castors
  paint(ctx, shade(colour, -14), () => ctx.roundRect(x - 88, y - 28, 176, 22, 10), 2.8);
  for (const wx of [-58, 0, 58]) {
    paint(ctx, black, () => ctx.arc(x + wx, y - 8, 11, 0, TAU), 2.4);
    paint(ctx, "#7b8490", () => ctx.arc(x + wx, y - 8, 4, 0, TAU), 0);
  }

  // Red drum body
  paint(ctx, colour, () => ctx.roundRect(x - 78, y - 138, 156, 114, 22), 2.8);

  // Henry eyes & smile on the drum front
  const faceX = x + hoseDir * 6;
  for (const ex of [-30, 30]) {
    paint(ctx, "#ffffff", () => ctx.arc(faceX + ex, y - 88, 14, 0, TAU), 2.2);
    paint(ctx, black, () => ctx.arc(faceX + ex + hoseDir * 3, y - 86, 6.5, 0, TAU), 0);
  }
  ctx.strokeStyle = black;
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(faceX, y - 74, 24, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // Black motor dome & top carry handle
  paint(ctx, black, () => {
    ctx.moveTo(x - 82, y - 134);
    ctx.quadraticCurveTo(x - 82, y - 196, x, y - 196);
    ctx.quadraticCurveTo(x + 82, y - 196, x + 82, y - 134);
    ctx.closePath();
  }, 2.8);
  paint(ctx, shade(black, 14), () => ctx.roundRect(x - 32, y - 210, 64, 18, 8), 2.5);

  // Corrugated black hose curving out from the front port
  const portX = faceX;
  const portY = y - 56;
  const endX = x + hoseDir * 155;
  const endY = y - 18;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = shade(black, -18);
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(portX, portY);
  ctx.bezierCurveTo(portX + hoseDir * 55, portY - 18, endX - hoseDir * 40, endY + 28, endX, endY);
  ctx.stroke();
  ctx.strokeStyle = black;
  ctx.lineWidth = 16;
  ctx.stroke();
  ctx.restore();

  // Hose swivel collar
  paint(ctx, black, () => ctx.arc(portX, portY, 14, 0, TAU), 2.5);

  // Metal wand & floor head
  const wandTopX = x - hoseDir * 62;
  const nozzleX = x - hoseDir * 112;
  limb(ctx, [[wandTopX, y - 156], [nozzleX, y - 10]], 10, "#9aa4ae");
  paint(ctx, black, () => ctx.roundRect(nozzleX - 40, y - 16, 80, 16, 6), 2.5);
}
/** A cable as a smooth curve through points. */
export function cable(ctx, pts, colour = "#2b2f3a", w = 9) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = shade(colour, -18);
  ctx.lineWidth = w + 3;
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

  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.stroke();
}

/** A UK 3-pin plug, held at (x, y). */
export function plug(ctx, x, y, ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // Metal pins
  paint(ctx, "#9aa4ae", () => ctx.roundRect(-15, -48, 8, 20, 2), 2);
  paint(ctx, "#9aa4ae", () => ctx.roundRect(7, -48, 8, 20, 2), 2);
  paint(ctx, "#9aa4ae", () => ctx.roundRect(-4, -56, 8, 24, 2), 2);
  // Plug body & cord grip
  paint(ctx, "#f4f4f2", () => ctx.roundRect(-24, -30, 48, 56, 9), 2.8);
  paint(ctx, "#3a4250", () => ctx.roundRect(-10, 24, 20, 14, 4), 2);
  ctx.restore();
}

/** Wall socket with an RCD adaptor (test/reset buttons). */
export function socket(ctx, x, y, rcd = true) {
  paint(ctx, "#f4f4f2", () => ctx.roundRect(x - 52, y - 42, 104, 84, 11), 2.8);
  ctx.fillStyle = "#3a4250";
  ctx.fillRect(x - 20, y - 18, 8, 16);
  ctx.fillRect(x + 12, y - 18, 8, 16);
  ctx.fillRect(x - 4, y + 6, 8, 14);
  if (rcd) {
    paint(ctx, "#ffffff", () => ctx.roundRect(x - 36, y - 28, 72, 72, 9), 2.8);
    paint(ctx, "#2f9e57", () => ctx.roundRect(x - 24, y - 15, 19, 13, 3), 2);
    paint(ctx, "#d6332f", () => ctx.roundRect(x + 5, y - 15, 19, 13, 3), 2);
    label(ctx, "RCD", x, y + 18, 16);
  }
}

/**
 * A mains lead plugged into a wall socket at (sx, sy): the socket, the plug
 * in it, and a cable that drops down the wall and runs along the floor
 * through `via` points to `to` (where it enters the machine).
 */
export function mainsLead(ctx, sx, sy, via, to, { rcd = false, colour = "#2b2f3a", floorY } = {}) {
  socket(ctx, sx, sy, rcd);
  const fy = floorY ?? to[1];
  paint(ctx, "#f4f4f2", () => ctx.roundRect(sx - 24, sy - 10, 48, 50, 9), 2.6);
  ctx.fillStyle = "rgba(20,30,60,0.12)";
  ctx.fillRect(sx + 6, sy - 8, 16, 46);
  const pts = [[sx, sy + 40], [sx, sy + 70], [sx + 10, fy], ...via, to];
  cable(ctx, pts, colour, 9);
  paint(ctx, "#3a4250", () => ctx.arc(to[0], to[1], 9, 0, TAU), 2.2);
}

/** A plug lying unplugged on the floor at (x, y), its cable leaving to the right. */
export function plugOnFloor(ctx, x, y) {
  paint(ctx, "#9aa4ae", () => ctx.roundRect(x - 48, y - 16, 20, 7, 2), 2);
  paint(ctx, "#9aa4ae", () => ctx.roundRect(x - 48, y - 3, 20, 7, 2), 2);
  paint(ctx, "#f4f4f2", () => ctx.roundRect(x - 30, y - 24, 54, 36, 9), 2.8);
  paint(ctx, "#3a4250", () => ctx.roundRect(x + 22, y - 12, 12, 12, 3), 2);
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
  paint(ctx, "#d6332f", () => ctx.roundRect(-46, 30, 92, 64, 8), 2.6);
  paint(ctx, "#ffffff", () => ctx.roundRect(-40, 36, 80, 52, 5), 0);
  label(ctx, "DO NOT", 0, 51, 16, "#b9221f");
  label(ctx, "USE", 0, 74, 20, "#b9221f");
  ctx.restore();
}

/** A step ladder standing at x with its top step at height h. Returns step heights. */
export function stepLadder(ctx, x, y, h = 430) {
  shadow(ctx, x, y, 310);
  const n = 4;
  // Rear legs
  for (const dx of [-76, 76]) {
    limb(ctx, [[x + dx * 1.1, y - 2], [x + dx * 0.58, y - h - 54]], 12, "#7e8894");
  }
  // Front stiles
  for (const dx of [-90, 90]) {
    limb(ctx, [[x + dx * 1.15, y - 2], [x + dx * 0.62, y - h - 60]], 16, "#9aa4ae");
  }
  // Locking spreader bars
  limb(ctx, [[x - 82, y - h * 0.45], [x + 82, y - h * 0.45]], 6, "#d6332f");
  limb(ctx, [[x - 88, y - h * 0.25], [x + 88, y - h * 0.25]], 5, "#5d6673");

  const steps = [];
  for (let i = 1; i <= n; i++) {
    const sy = y - (h / n) * i;
    const k = 1.15 - (0.53 * i) / n;
    paint(ctx, "#c3cbd3", () => ctx.roundRect(x - 90 * k, sy - 10, 180 * k, 20, 4), 2.6);
    ctx.strokeStyle = "#5d6673";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 76 * k, sy);
    ctx.lineTo(x + 76 * k, sy);
    ctx.stroke();
    steps.push(sy - 10);
  }
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 66, y - h - 82, 132, 28, 8), 2.8);
  return steps;
}

/** Yellow sharps box with a lid. */
export function sharpsBox(ctx, x, y) {
  shadow(ctx, x, y, 156);
  paint(ctx, "#f2c230", () => ctx.roundRect(x - 70, y - 130, 140, 128, 10), 2.8);
  paint(ctx, shade("#f2c230", -12), () => ctx.roundRect(x - 62, y - 42, 124, 38, 6), 0);
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 78, y - 150, 156, 28, 8), 2.8);
  paint(ctx, "#3a4250", () => ctx.roundRect(x - 28, y - 144, 56, 10, 4), 0);
  label(ctx, "SHARPS", x, y - 72, 23);
}

/** A used needle (syringe) at (x, y) at an angle. */
export function needle(ctx, x, y, ang = 0, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  paint(ctx, "rgba(235,245,250,0.95)", () => ctx.roundRect(-30, -8, 50, 16, 5), 2.5);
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
  paint(ctx, "#2f6fd6", () => ctx.roundRect(hand[0] - 14, hand[1] - 22, 28, 44, 8), 2.6);
  paint(ctx, "#3a4250", () => ctx.roundRect(hand[0] - 8, hand[1] - 10, 16, 20, 4), 0);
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
  paint(ctx, "#c99a5b", () => ctx.roundRect(x - w / 2, y - h, w, h, 7), 2.8);
  // Top flap seam & packing tape
  ctx.strokeStyle = shade("#c99a5b", -22);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 4, y - h + 22);
  ctx.lineTo(x + w / 2 - 4, y - h + 22);
  ctx.stroke();
  paint(ctx, "#dfc08d", () => ctx.roundRect(x - w * 0.09, y - h, w * 0.18, h, 3), 0);

  // Shipping label
  paint(ctx, "#f6f2e9", () => ctx.roundRect(x + w * 0.12, y - h * 0.52, w * 0.28, h * 0.24, 3), 2);
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  ctx.fillRect(x + w * 0.25, y - h, w * 0.25, h);
}

/** Flat platform trolley (a mechanical aid). */
export function trolley(ctx, x, y, handleRight = false) {
  const h = handleRight ? -1 : 1;
  shadow(ctx, x, y, 310);
  // Wheels
  for (const dx of [-112, 112]) {
    paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 16, 17, 0, TAU), 2.6);
    paint(ctx, "#8d98a4", () => ctx.arc(x + dx, y - 16, 6.5, 0, TAU), 0);
  }
  // Deck & non-slip mat
  paint(ctx, "#2f6fd6", () => ctx.roundRect(x - 142, y - 58, 284, 26, 6), 2.8);
  paint(ctx, "#252932", () => ctx.roundRect(x - 128, y - 64, 256, 8, 3), 0);
  // Push handle
  limb(ctx, [[x - h * 134, y - 52], [x - h * 150, y - 290]], 12, "#5d6673");
  limb(ctx, [[x - h * 172, y - 290], [x - h * 128, y - 290]], 12, "#2b2f3a");
}

/** Mobile phone, held at (x, y). */
export function phone(ctx, x, y, ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-16, -32, 32, 64, 7), 2.6);
  ctx.fillStyle = "#7fc3f0";
  ctx.fillRect(-12, -25, 24, 46);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.moveTo(-12, -25);
  ctx.lineTo(4, -25);
  ctx.lineTo(-12, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Clipboard held at (x, y) (its centre), with ticked lines appearing (ticks 0..n). */
export function clipboard(ctx, x, y, ticks = 0, ang = 0, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  paint(ctx, "#a9865c", () => ctx.roundRect(-55, -72, 110, 144, 8), 2.8);
  paint(ctx, "#ffffff", () => ctx.roundRect(-46, -58, 92, 122, 4), 2);
  paint(ctx, "#9aa4ae", () => ctx.roundRect(-22, -80, 44, 18, 5), 2.4);
  paint(ctx, "#5d6673", () => ctx.roundRect(-10, -76, 20, 8, 3), 0);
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
  ctx.fillStyle = "#d9e2ec";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 4, y - 9);
  ctx.lineTo(x + 7, y - 6);
  ctx.closePath();
  ctx.fill();
}

/** Traffic cone. */
export function cone(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shadow(ctx, 0, 0, 120);
  paint(ctx, "#f26a1b", () => {
    ctx.moveTo(-38, -10);
    ctx.lineTo(-10, -140);
    ctx.lineTo(10, -140);
    ctx.lineTo(38, -10);
    ctx.closePath();
  }, 2.8);
  // Reflective white band
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-27, -50);
  ctx.lineTo(-20, -86);
  ctx.lineTo(20, -86);
  ctx.lineTo(27, -50);
  ctx.closePath();
  ctx.fill();
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-54, -12, 108, 14, 5), 2.5);
  ctx.restore();
}

/** First aid kit, held by its handle at (x, y). */
export function firstAidKit(ctx, x, y) {
  paint(ctx, "#2f9e57", () => ctx.roundRect(x - 62, y + 10, 124, 84, 11), 2.8);
  paint(ctx, shade("#2f9e57", -12), () => ctx.roundRect(x - 62, y + 52, 124, 42, 10), 0);
  ctx.strokeStyle = "#2b2f3a";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 12);
  ctx.lineTo(x - 20, y);
  ctx.lineTo(x + 20, y);
  ctx.lineTo(x + 20, y + 12);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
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
  }, 2.8);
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
  }, 4.5);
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
