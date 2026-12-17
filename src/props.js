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
  // the slipping-figure symbol
  ctx.save();
  ctx.translate(0, -212);
  ctx.fillStyle = "#1d1f24";
  ctx.strokeStyle = "#1d1f24";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(-11, -22, 6, 0, TAU); // head
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-6, -13); // body leaning back
  ctx.lineTo(4, 6);
  ctx.moveTo(-4, -9); // arms flung out
  ctx.lineTo(-20, -2);
  ctx.moveTo(-3, -10);
  ctx.lineTo(12, -18);
  ctx.moveTo(4, 6); // a foot shooting forward
  ctx.lineTo(22, -4);
  ctx.moveTo(4, 6); // the other leg buckling
  ctx.lineTo(-4, 20);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, 26); // the wet floor
  ctx.lineTo(28, 26);
  ctx.stroke();
  ctx.restore();
  label(ctx, "CAUTION", 0, -146, 23);
  label(ctx, "WET FLOOR", 0, -114, 23);
  ctx.restore();
}

/** Mop bucket with wringer, on wheels. */
export function mopBucket(ctx, x, y) {
  // a mop bucket with a down-press wringer: a yellow tub on castors, the
  // wringer on one side with its tall lever, and a carry handle over the tub
  shadow(ctx, x, y, 250);
  const yellow = "#f2c230";
  for (const dx of [-80, 80]) {
    paint(ctx, "#2b2f3a", () => ctx.arc(x + dx, y - 12, 13, 0, TAU), 2.5);
    paint(ctx, "#7c8590", () => ctx.arc(x + dx, y - 12, 5, 0, TAU), 0);
  }
  // the tub, a little wider at the top, with a rolled rim
  const tub = () => {
    ctx.moveTo(x - 116, y - 150);
    ctx.lineTo(x + 116, y - 150);
    ctx.lineTo(x + 104, y - 26);
    ctx.quadraticCurveTo(x + 102, y - 16, x + 90, y - 16);
    ctx.lineTo(x - 90, y - 16);
    ctx.quadraticCurveTo(x - 102, y - 16, x - 104, y - 26);
    ctx.closePath();
  };
  paint(ctx, yellow, tub, 2.8);
  ctx.save();
  ctx.beginPath();
  tub();
  ctx.clip();
  const g = ctx.createLinearGradient(x - 116, 0, x + 116, 0);
  g.addColorStop(0, "rgba(255,255,255,0.18)");
  g.addColorStop(0.45, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.14)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 120, y - 160, 240, 150);
  ctx.fillStyle = shade(yellow, -14);
  ctx.fillRect(x - 120, y - 56, 240, 8); // a moulded band
  ctx.restore();
  paint(ctx, shade(yellow, 10), () => ctx.roundRect(x - 122, y - 160, 244, 16, 8), 2.6);
  // water in the open half
  paint(ctx, "#8fc6e8", () => ctx.roundRect(x - 106, y - 162, 110, 10, 5), 1.8);
  // the carry handle over the open half
  ctx.strokeStyle = "#5d6673";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 110, y - 150);
  ctx.bezierCurveTo(x - 104, y - 230, x - 6, y - 230, x - 2, y - 152);
  ctx.stroke();
  // the wringer: a funnel-shaped press on the right half
  paint(ctx, "#8a949f", () => {
    ctx.moveTo(x + 6, y - 232);
    ctx.lineTo(x + 116, y - 232);
    ctx.lineTo(x + 98, y - 150);
    ctx.lineTo(x + 24, y - 150);
    ctx.closePath();
  }, 2.6);
  paint(ctx, "#6b7480", () => ctx.roundRect(x + 30, y - 222, 62, 62, 6), 2);
  ctx.strokeStyle = "#555e69";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 38, y - 210 + i * 14);
    ctx.lineTo(x + 84, y - 210 + i * 14);
    ctx.stroke();
  }
  // the lever: hinged at the back of the wringer, standing up, black grip
  limb(ctx, [[x + 108, y - 226], [x + 118, y - 300], [x + 112, y - 372]], 10, "#8a949f");
  limb(ctx, [[x + 114, y - 340], [x + 111, y - 384]], 16, "#23262d");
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
  // an office waste bin: tapered grey plastic with a rolled rim, the black
  // liner folded down over the rim
  shadow(ctx, x, y, 136);
  const grey = "#5f6b78";
  paint(ctx, "#2f3540", () => ctx.ellipse(x, y - 150, 58, 12, 0, 0, TAU), 2.4);
  const shell = () => {
    ctx.moveTo(x - 58, y - 150);
    ctx.lineTo(x + 58, y - 150);
    ctx.lineTo(x + 46, y - 10);
    ctx.quadraticCurveTo(x + 44, y - 2, x + 36, y - 2);
    ctx.lineTo(x - 36, y - 2);
    ctx.quadraticCurveTo(x - 44, y - 2, x - 46, y - 10);
    ctx.closePath();
  };
  paint(ctx, grey, shell, 2.8);
  ctx.save();
  ctx.beginPath();
  shell();
  ctx.clip();
  const g = ctx.createLinearGradient(x - 58, 0, x + 58, 0);
  g.addColorStop(0, "rgba(255,255,255,0.16)");
  g.addColorStop(0.45, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.2)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 70, y - 160, 140, 170);
  ctx.restore();
  paint(ctx, shade(grey, 14), () => ctx.roundRect(x - 62, y - 158, 124, 12, 6), 2.4); // rolled rim
  if (liner) {
    // the liner turned down over the rim, in soft folds
    paint(ctx, "#2c313b", () => {
      ctx.moveTo(x - 64, y - 160);
      ctx.lineTo(x + 64, y - 160);
      ctx.lineTo(x + 62, y - 132);
      ctx.quadraticCurveTo(x + 40, y - 126, x + 24, y - 134);
      ctx.quadraticCurveTo(x + 4, y - 122, x - 18, y - 132);
      ctx.quadraticCurveTo(x - 40, y - 124, x - 61, y - 134);
      ctx.closePath();
    }, 2.4);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 156);
    ctx.lineTo(x - 26, y - 134);
    ctx.moveTo(x + 18, y - 156);
    ctx.lineTo(x + 22, y - 136);
    ctx.stroke();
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
  // a 240 L wheelie bin seen from the front: the body narrows to the bottom,
  // the two wheels sit at the back (only their outer edges show), the lid
  // overhangs with a lip, and there is a moulded grip under the lid
  shadow(ctx, x, y, 290);
  for (const wx of [-94, 94]) {
    paint(ctx, "#2b2f3a", () => ctx.arc(x + wx, y - 26, 26, 0, TAU), 2.8);
    paint(ctx, "#6f7a86", () => ctx.arc(x + wx, y - 26, 9, 0, TAU), 2);
  }
  const body = () => {
    ctx.moveTo(x - 118, y - 318);
    ctx.lineTo(x + 118, y - 318);
    ctx.lineTo(x + 100, y - 30);
    ctx.quadraticCurveTo(x + 98, y - 10, x + 78, y - 10);
    ctx.lineTo(x - 78, y - 10);
    ctx.quadraticCurveTo(x - 98, y - 10, x - 100, y - 30);
    ctx.closePath();
  };
  paint(ctx, colour, body, 2.8);
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  const g = ctx.createLinearGradient(x - 120, 0, x + 120, 0);
  g.addColorStop(0, "rgba(255,255,255,0.12)");
  g.addColorStop(0.4, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.2)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 130, y - 330, 260, 330);
  // moulded panels and the stacking ribs
  ctx.strokeStyle = shade(colour, -22);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 92, y - 250);
  ctx.lineTo(x - 80, y - 40);
  ctx.moveTo(x + 92, y - 250);
  ctx.lineTo(x + 80, y - 40);
  ctx.stroke();
  paint(ctx, shade(colour, -12), () => ctx.roundRect(x - 104, y - 300, 208, 30, 10), 2.2); // the grip under the lid
  ctx.fillStyle = shade(colour, -30);
  ctx.fillRect(x - 70, y - 286, 140, 6);
  ctx.restore();
  // the lid, with its front lip
  const h = 26 + lid * 145;
  paint(ctx, shade(colour, 8), () => {
    ctx.moveTo(x - 128, y - 318);
    ctx.lineTo(x + 128, y - 318);
    ctx.lineTo(x + 122 - lid * 8, y - 318 - h);
    ctx.lineTo(x - 122 + lid * 8, y - 318 - h);
    ctx.closePath();
  }, 2.8);
  paint(ctx, shade(colour, -6), () => ctx.roundRect(x - 60, y - 322, 120, 12, 5), 2);
  if (lid > 0.2) {
    ctx.fillStyle = "rgba(15,22,30,0.52)";
    ctx.fillRect(x - 108, y - 326, 216, 10);
  }
}

/** Trigger spray bottle; tilt in radians. Nozzle points to +x. */
export function sprayBottle(ctx, x, y, tilt = 0, colour = "#2f6fd6", s = 1) {
  // a trigger sprayer seen side-on: a shouldered bottle with a grip waist, a
  // screw collar, the trigger head with its nozzle pointing to +x, and the
  // trigger hanging under it. The nozzle tip stays at about (46, -33).
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  const body = () => {
    ctx.moveTo(-11, -4);
    ctx.lineTo(11, -4);
    ctx.bezierCurveTo(13, 6, 26, 8, 26, 24); // front shoulder
    ctx.lineTo(26, 76);
    ctx.quadraticCurveTo(26, 90, 12, 90);
    ctx.lineTo(-12, 90);
    ctx.quadraticCurveTo(-26, 90, -26, 76);
    ctx.lineTo(-26, 56);
    ctx.quadraticCurveTo(-20, 44, -26, 32); // the grip waist at the back
    ctx.lineTo(-26, 24);
    ctx.bezierCurveTo(-26, 8, -13, 6, -11, -4);
    ctx.closePath();
  };
  paint(ctx, "#eef4f8", body, 2.6);
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  ctx.fillStyle = shade(colour, 55);
  ctx.globalAlpha = 0.55;
  ctx.fillRect(-30, 40, 60, 60); // the liquid
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(14, 18, 5, 64); // a highlight down the front
  ctx.restore();
  // the label, and the dip tube inside
  paint(ctx, colour, () => ctx.roundRect(-22, 30, 44, 30, 4), 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-14, 38, 28, 4);
  ctx.fillRect(-14, 46, 20, 3);
  ctx.strokeStyle = "rgba(60,70,85,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -2);
  ctx.lineTo(-4, 86);
  ctx.stroke();
  // collar and trigger head
  paint(ctx, "#39414d", () => ctx.roundRect(-14, -16, 28, 14, 4), 2.2);
  ctx.fillStyle = "#4b5461";
  for (let i = -10; i <= 10; i += 5) ctx.fillRect(i - 1, -14, 2, 10); // grip ribs
  paint(ctx, colour, () => {
    ctx.moveTo(-14, -16);
    ctx.lineTo(-14, -36);
    ctx.quadraticCurveTo(-14, -46, -2, -46);
    ctx.lineTo(38, -42);
    ctx.lineTo(38, -26);
    ctx.lineTo(20, -26);
    ctx.quadraticCurveTo(12, -26, 10, -16);
    ctx.closePath();
  }, 2.4);
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.fillRect(-8, -42, 36, 3);
  // nozzle, with the open/closed tab
  paint(ctx, "#39414d", () => ctx.roundRect(36, -41, 11, 14, 3), 2);
  paint(ctx, shade(colour, -25), () => ctx.roundRect(40, -46, 5, 6, 1.5), 1.5);
  // the trigger
  paint(ctx, shade(colour, -14), () => {
    ctx.moveTo(14, -26);
    ctx.quadraticCurveTo(26, -18, 22, 0);
    ctx.lineTo(16, 0);
    ctx.quadraticCurveTo(18, -14, 8, -24);
    ctx.closePath();
  }, 2.2);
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
  // A tub vacuum like the red ones on every cleaning cupboard: a red drum on a
  // black castor base, a black lid with a brim and a carry handle, a friendly
  // face (the hose socket is its nose), and a ribbed hose looping round to the
  // chrome wand parked upright at the back. The mains cable goes in on the left.
  const black = "#23262d";
  const chrome = "#b9c2cc";
  shadow(ctx, x, y, 230);

  // the wand parked at the back, and its floor tool docked behind the base
  paint(ctx, black, () => ctx.roundRect(x + 18, y - 24, 104, 20, 8), 2.4);
  limb(ctx, [[x + 66, y - 22], [x + 60, y - 150], [x + 56, y - 262]], 11, chrome);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 62, y - 40);
  ctx.lineTo(x + 57, y - 250);
  ctx.stroke();
  paint(ctx, black, () => ctx.roundRect(x + 44, y - 284, 26, 30, 7), 2.4); // hose cuff on the wand

  // base: a black bumper skirt, a little wider than the drum, on castors
  for (const wx of [-64, 64]) paint(ctx, "#15171c", () => ctx.ellipse(x + wx, y - 6, 13, 9, 0, 0, TAU), 2);
  paint(ctx, black, () => ctx.roundRect(x - 94, y - 34, 188, 26, 12), 2.6);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(x - 84, y - 30, 168, 5);

  // the red drum, very slightly barrel-shaped
  const drum = () => {
    ctx.moveTo(x - 86, y - 30);
    ctx.bezierCurveTo(x - 92, y - 70, x - 88, y - 120, x - 80, y - 150);
    ctx.lineTo(x + 80, y - 150);
    ctx.bezierCurveTo(x + 88, y - 120, x + 92, y - 70, x + 86, y - 30);
    ctx.closePath();
  };
  paint(ctx, colour, drum, 2.8);
  ctx.save();
  ctx.beginPath();
  drum();
  ctx.clip();
  // rounded form: shade toward the right, a soft highlight down the left
  const g = ctx.createLinearGradient(x - 90, 0, x + 90, 0);
  g.addColorStop(0, "rgba(255,255,255,0.18)");
  g.addColorStop(0.35, "rgba(255,255,255,0)");
  g.addColorStop(0.75, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 100, y - 160, 200, 140);
  ctx.restore();

  // the cable grommet on the left, where the mains lead goes in
  paint(ctx, black, () => ctx.arc(x - 80, y - 92, 8, 0, TAU), 2);

  // the lid: a brim, a shallow dome, a carry handle and the on/off switch
  paint(ctx, black, () => {
    ctx.moveTo(x - 82, y - 160);
    ctx.quadraticCurveTo(x - 76, y - 198, x, y - 200);
    ctx.quadraticCurveTo(x + 76, y - 198, x + 82, y - 160);
    ctx.closePath();
  }, 2.6);
  paint(ctx, black, () => ctx.roundRect(x - 92, y - 164, 184, 18, 9), 2.6);
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 56, y - 184);
  ctx.quadraticCurveTo(x - 20, y - 196, x + 10, y - 196);
  ctx.stroke();
  ctx.lineCap = "round";
  for (const [w, c] of [[17, "#0f1115"], [11, "#2d313a"]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x - 36, y - 196);
    ctx.bezierCurveTo(x - 34, y - 232, x + 34, y - 232, x + 36, y - 196);
    ctx.stroke();
  }
  paint(ctx, "#8d96a1", () => ctx.roundRect(x + 46, y - 192, 20, 10, 3), 1.8);

  // the face
  for (const ex of [-30, 30]) {
    paint(ctx, "#ffffff", () => ctx.arc(x + ex, y - 118, 14, 0, TAU), 2.4);
    paint(ctx, black, () => ctx.arc(x + ex + 3, y - 115, 6.5, 0, TAU), 0);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x + ex + 5, y - 117, 2, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = black;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y - 92, 36, 0.24 * Math.PI, 0.76 * Math.PI);
  ctx.stroke();

  // the hose: out of the nose socket, down and round to the parked wand
  const nose = [x + 2, y - 88];
  const hose = () => {
    ctx.beginPath();
    ctx.moveTo(nose[0], nose[1]);
    ctx.bezierCurveTo(x + 2, y - 10, x + 150, y + 6, x + 156, y - 110);
    ctx.bezierCurveTo(x + 160, y - 200, x + 100, y - 290, x + 58, y - 282);
  };
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0d0f13";
  ctx.lineWidth = 24;
  hose();
  ctx.stroke();
  ctx.strokeStyle = "#2a2e36";
  ctx.lineWidth = 18;
  hose();
  ctx.stroke();
  // corrugations
  ctx.strokeStyle = "#454b56";
  ctx.lineWidth = 18;
  ctx.lineCap = "butt";
  ctx.setLineDash([2.5, 6]);
  hose();
  ctx.stroke();
  ctx.setLineDash([]);
  // the socket ring round the nose
  paint(ctx, "#15171c", () => ctx.arc(nose[0], nose[1], 15, 0, TAU), 2.4);
  paint(ctx, "#3a3f49", () => ctx.arc(nose[0], nose[1], 8, 0, TAU), 0);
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
  // a UK three-pin plug, pins pointing up (-y): the long earth pin in the
  // middle, brass live and neutral pins with insulated sleeves, a body with
  // grip ridges, and the cable coming out of the bottom
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const brass = "#c9a94e";
  paint(ctx, brass, () => ctx.roundRect(-4.5, -60, 9, 30, 2), 1.8); // earth
  for (const px of [-15, 15]) {
    paint(ctx, brass, () => ctx.roundRect(px - 4, -48, 8, 20, 2), 1.8);
    paint(ctx, "#2b2f3a", () => ctx.roundRect(px - 4.5, -36, 9, 8, 2), 0); // sleeve
  }
  const body = () => {
    ctx.moveTo(-25, -30);
    ctx.lineTo(25, -30);
    ctx.quadraticCurveTo(27, 0, 20, 22);
    ctx.quadraticCurveTo(14, 30, 0, 30);
    ctx.quadraticCurveTo(-14, 30, -20, 22);
    ctx.quadraticCurveTo(-27, 0, -25, -30);
    ctx.closePath();
  };
  paint(ctx, "#f4f4f2", body, 2.6);
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  ctx.fillStyle = "rgba(20,30,60,0.1)";
  ctx.fillRect(8, -32, 30, 70);
  ctx.restore();
  ctx.strokeStyle = "#c9ccd0";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-19, -4 + i * 6);
    ctx.lineTo(-13, -4 + i * 6);
    ctx.moveTo(13, -4 + i * 6);
    ctx.lineTo(19, -4 + i * 6);
    ctx.stroke();
  }
  paint(ctx, "#3a4250", () => ctx.roundRect(-8, 28, 16, 14, 4), 2); // cable grip
  ctx.restore();
}

/** Wall socket with an RCD adaptor (test/reset buttons). */
export function socket(ctx, x, y, rcd = true) {
  // a UK switched wall socket: a white plate with the earth slot above the
  // live and neutral slots, and a rocker switch (red flash when on). An RCD
  // socket adds a strip with its TEST and RESET buttons along the top.
  paint(ctx, "#f4f4f2", () => ctx.roundRect(x - 52, y - 42, 104, 84, 11), 2.8);
  ctx.fillStyle = "rgba(20,30,60,0.06)";
  ctx.fillRect(x - 46, y + 30, 92, 6);
  paint(ctx, "#ffffff", () => ctx.roundRect(x - 26, y - 18, 52, 52, 8), 1.6); // the outlet face
  ctx.fillStyle = "#3a4250";
  ctx.fillRect(x - 3, y - 12, 6, 14);
  ctx.fillRect(x - 18, y + 14, 12, 6);
  ctx.fillRect(x + 6, y + 14, 12, 6);
  // the rocker switch, on
  paint(ctx, "#e9eaec", () => ctx.roundRect(x + 32, y - 14, 14, 30, 4), 1.8);
  paint(ctx, "#d6332f", () => ctx.roundRect(x + 35, y - 11, 8, 6, 2), 0);
  if (rcd) {
    paint(ctx, "#e6e9ec", () => ctx.roundRect(x - 46, y - 38, 92, 16, 5), 1.6);
    label(ctx, "RCD", x - 18, y - 29, 11);
    paint(ctx, "#2f9e57", () => ctx.roundRect(x + 6, y - 35, 14, 10, 3), 1.4); // test
    paint(ctx, "#5d6673", () => ctx.roundRect(x + 24, y - 35, 14, 10, 3), 1.4); // reset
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
  // a UK plug lying on its side, pins toward -x, cable off to +x
  const brass = "#c9a94e";
  paint(ctx, brass, () => ctx.roundRect(x - 56, y - 7, 28, 8, 2), 1.8); // earth
  paint(ctx, brass, () => ctx.roundRect(x - 46, y - 19, 18, 7, 2), 1.8);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(x - 34, y - 19.5, 7, 8, 2), 0);
  paint(ctx, "#f4f4f2", () => {
    ctx.moveTo(x - 30, y - 26);
    ctx.lineTo(x + 14, y - 24);
    ctx.quadraticCurveTo(x + 26, y - 6, x + 14, y + 12);
    ctx.lineTo(x - 30, y + 12);
    ctx.closePath();
  }, 2.6);
  ctx.strokeStyle = "#c9ccd0";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 6 + i * 6, y - 20);
    ctx.lineTo(x - 6 + i * 6, y - 14);
    ctx.stroke();
  }
  paint(ctx, "#3a4250", () => ctx.roundRect(x + 18, y - 12, 14, 14, 4), 2);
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
  // the handrail: the front stiles carry on up past the top cap into a rail
  // at about hip height for someone on the top step (three points of contact)
  // (flaring out a little, so it stays clear of the person standing inside it)
  limb(ctx, [[x - 96, y - h - 200], [x + 96, y - h - 200]], 12, "#9aa4ae");
  for (const sd of [-1, 1]) limb(ctx, [[x + sd * 56, y - h - 60], [x + sd * 96, y - h - 200]], 13, "#9aa4ae");
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 66, y - h - 82, 132, 28, 8), 2.8);
  return steps;
}

/** Yellow sharps box with a lid. */
export function sharpsBox(ctx, x, y) {
  // a yellow sharps bin with a red lid (its narrow aperture and closing flap)
  // and a warning label
  shadow(ctx, x, y, 156);
  const body = () => {
    ctx.moveTo(x - 68, y - 128);
    ctx.lineTo(x + 68, y - 128);
    ctx.lineTo(x + 62, y - 4);
    ctx.lineTo(x - 62, y - 4);
    ctx.closePath();
  };
  paint(ctx, "#f2c230", body, 2.8);
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  ctx.fillStyle = "rgba(0,0,0,0.1)";
  ctx.fillRect(x + 30, y - 130, 40, 130);
  ctx.restore();
  paint(ctx, "#d6332f", () => ctx.roundRect(x - 78, y - 150, 156, 26, 8), 2.8);
  paint(ctx, "#a3231f", () => ctx.roundRect(x - 34, y - 144, 68, 10, 4), 0); // aperture
  paint(ctx, shade("#d6332f", 12), () => ctx.roundRect(x + 38, y - 158, 30, 10, 4), 2); // closing flap
  paint(ctx, "#ffffff", () => ctx.roundRect(x - 52, y - 108, 104, 70, 6), 2);
  // the hazard triangle and wording on the label
  paint(ctx, "#f2c230", () => {
    ctx.moveTo(x - 32, y - 64);
    ctx.lineTo(x - 18, y - 92);
    ctx.lineTo(x - 4, y - 64);
    ctx.closePath();
  }, 2);
  label(ctx, "!", x - 18, y - 72, 15);
  label(ctx, "SHARPS", x + 22, y - 84, 13);
  label(ctx, "ONLY", x + 22, y - 66, 13);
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
/**
 * A portable convector heater standing on the floor at (x, y): white case,
 * dark grille with the element glowing when on (0..1), a thermostat dial and
 * a power light, and warm air rising off the top. Its lead leaves the left
 * side at (x - 120, y - 40).
 */
export function heater(ctx, x, y, on = 1, t = 0) {
  // warm air rising
  if (on > 0.02) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.6 + k / 3) % 1;
      ctx.strokeStyle = `rgba(255,140,60,${0.45 * on * Math.sin(Math.PI * u)})`;
      const bx = x - 60 + k * 60;
      ctx.beginPath();
      for (let j = 0; j <= 12; j++) {
        const yy = y - 190 - u * 120 - j * 7;
        const xx = bx + Math.sin(j * 0.8 + t * 4 + k) * 9;
        j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // feet
  paint(ctx, "#3a4250", () => ctx.roundRect(x - 104, y - 16, 44, 16, 6), 2.4);
  paint(ctx, "#3a4250", () => ctx.roundRect(x + 60, y - 16, 44, 16, 6), 2.4);
  // case
  paint(ctx, "#eef1f4", () => ctx.roundRect(x - 120, y - 176, 240, 162, 20), 2.8);
  ctx.fillStyle = "rgba(20,30,60,0.07)";
  ctx.fillRect(x + 70, y - 170, 44, 150);
  // top vents
  ctx.fillStyle = "#9aa4ae";
  for (let k = 0; k < 6; k++) ctx.fillRect(x - 96 + k * 26, y - 164, 16, 6);
  // grille, with the element glowing through it
  paint(ctx, "#2f3540", () => ctx.roundRect(x - 100, y - 124, 160, 86, 10), 2.4);
  for (let k = 0; k < 6; k++) {
    const gx = x - 88 + k * 26;
    ctx.fillStyle = on > 0.02 ? `rgba(255,${120 + 40 * Math.sin(t * 6 + k)},40,${0.85 * on})` : "#454c58";
    ctx.fillRect(gx, y - 114, 12, 66);
  }
  if (on > 0.02) {
    const glow = ctx.createRadialGradient(x - 20, y - 80, 10, x - 20, y - 80, 140);
    glow.addColorStop(0, `rgba(255,150,60,${0.28 * on})`);
    glow.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 170, y - 230, 300, 240);
  }
  // thermostat dial and power light
  paint(ctx, "#d9dee4", () => ctx.arc(x + 92, y - 96, 18, 0, Math.PI * 2), 2.4);
  ctx.strokeStyle = "#3a4250";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 92, y - 96);
  ctx.lineTo(x + 92 + 12 * Math.cos(-2.2 + 1.6 * on), y - 96 + 12 * Math.sin(-2.2 + 1.6 * on));
  ctx.stroke();
  paint(ctx, on > 0.5 ? "#e24a3b" : "#6d747e", () => ctx.arc(x + 92, y - 56, 7, 0, Math.PI * 2), 2);
}

export function trolley(ctx, x, y, handleRight = false) {
  // a flatbed platform trolley seen side-on: a steel-edged deck with a ribbed
  // rubber mat, a swivel castor in its fork at one end and a fixed wheel at the
  // other, and a bent tube handle with a foam grip at the far end
  const h = handleRight ? -1 : 1; // the handle is at the -h*x end
  const steel = "#7e8894";
  shadow(ctx, x, y, 310);
  // wheels: fixed under the handle, swivel castor at the open end
  for (const [dx, sw] of [[-h * 108, false], [h * 108, true]]) {
    const wx = x + dx;
    paint(ctx, steel, () => {
      ctx.moveTo(wx - 14, y - 34);
      ctx.lineTo(wx + 14, y - 34);
      ctx.lineTo(wx + (sw ? 12 : 10), y - 18);
      ctx.lineTo(wx - (sw ? 4 : 10), y - 18);
      ctx.closePath();
    }, 2);
    if (sw) paint(ctx, shade(steel, -12), () => ctx.roundRect(wx - 10, y - 40, 20, 8, 3), 1.8); // the swivel plate
    paint(ctx, "#22252c", () => ctx.arc(wx + (sw ? 4 : 0), y - 17, 17, 0, TAU), 2.6);
    paint(ctx, "#a7b0ba", () => ctx.arc(wx + (sw ? 4 : 0), y - 17, 6.5, 0, TAU), 1.6);
  }
  // the deck: steel frame, blue platform, black ribbed mat on top
  paint(ctx, steel, () => ctx.roundRect(x - 144, y - 40, 288, 10, 3), 2.2);
  paint(ctx, "#2f6fd6", () => ctx.roundRect(x - 142, y - 56, 284, 18, 5), 2.6);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(x - 136, y - 53, 272, 3);
  paint(ctx, "#252932", () => ctx.roundRect(x - 132, y - 62, 264, 8, 3), 0);
  ctx.fillStyle = "#3a404b";
  for (let i = -124; i <= 120; i += 12) ctx.fillRect(x + i, y - 62, 5, 3);
  // the handle: a tube rising from the deck end, bending back at the top
  const hx = x - h * 136;
  limb(ctx, [[hx, y - 48], [hx - h * 4, y - 230], [hx - h * 22, y - 286]], 11, "#9aa4ae");
  limb(ctx, [[hx - h * 4, y - 140], [hx + h * 20, y - 56]], 7, "#9aa4ae"); // a brace
  limb(ctx, [[hx - h * 16, y - 280], [hx - h * 40, y - 292]], 16, "#23262d"); // foam grip
}

/** Mobile phone, held at (x, y). */
export function phone(ctx, x, y, ang = 0) {
  // Seen from behind: the screen faces the person holding it, so the viewer
  // sees the case and the camera bump, as when someone reads or takes a call.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-15, -32, 30, 64, 8), 2.6);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.beginPath(); ctx.roundRect(-11, -28, 8, 56, 4); ctx.fill();
  paint(ctx, "#3d4352", () => ctx.roundRect(-11, -28, 14, 18, 4), 1.6);
  ctx.fillStyle = "#11141a";
  for (const [cx, cy] of [[-4, -23], [-4, -15]]) { ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#e8e2c0"; ctx.beginPath(); ctx.arc(0, -19, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Clipboard held at (x, y) (its centre), with ticked lines appearing (ticks 0..n). */


/**
 * A clipboard held up to write on, seen from the front of the person: the
 * board faces them, so the viewer sees its brown back, tilted, with the clip
 * and the top edge of the paper showing. (x, y) is the middle of its bottom
 * edge, where the holding hand goes; dir 1 leans it to the right.
 */
export function clipboardBack(ctx, x, y, dir = 1, s = 0.9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir * 0.55);
  ctx.scale(s * 0.62, s);
  paint(ctx, "#f6f6f2", () => ctx.roundRect(-50, -140, 100, 10, 3), 2);
  paint(ctx, "#9c7a52", () => ctx.roundRect(-55, -136, 110, 136, 8), 2.8);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(-55 + 8, -128, 22, 120);
  paint(ctx, "#9aa4ae", () => ctx.roundRect(-22, -146, 44, 16, 5), 2.4);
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
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-15, -104);
  ctx.lineTo(-12, -120);
  ctx.lineTo(12, -120);
  ctx.lineTo(15, -104);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.beginPath();
  ctx.moveTo(4, -140);
  ctx.lineTo(10, -140);
  ctx.lineTo(38, -10);
  ctx.lineTo(14, -10);
  ctx.closePath();
  ctx.fill();
  paint(ctx, "#2b2f3a", () => ctx.roundRect(-56, -14, 112, 16, 5), 2.5);
  ctx.restore();
}

/** First aid kit, held by its handle at (x, y). */
export function firstAidKit(ctx, x, y) {
  // a green first aid case: carry handle on top, a lid seam with two clips,
  // the white cross, and a FIRST AID label. The body runs from y+10 to y+94.
  const green = "#2f9e57";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#23262d";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x - 24, y + 12);
  ctx.lineTo(x - 24, y + 2);
  ctx.quadraticCurveTo(x - 24, y - 6, x - 14, y - 6);
  ctx.lineTo(x + 14, y - 6);
  ctx.quadraticCurveTo(x + 24, y - 6, x + 24, y + 2);
  ctx.lineTo(x + 24, y + 12);
  ctx.stroke();
  const box = () => ctx.roundRect(x - 64, y + 10, 128, 84, 12);
  paint(ctx, green, box, 2.8);
  ctx.save();
  ctx.beginPath();
  box();
  ctx.clip();
  const g = ctx.createLinearGradient(x - 64, 0, x + 64, 0);
  g.addColorStop(0, "rgba(255,255,255,0.14)");
  g.addColorStop(0.5, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 70, y, 140, 100);
  ctx.fillStyle = shade(green, -18);
  ctx.fillRect(x - 70, y + 28, 140, 3); // lid seam
  ctx.restore();
  for (const cx of [-44, 44]) paint(ctx, "#d9dde2", () => ctx.roundRect(x + cx - 7, y + 22, 14, 14, 3), 1.6);
  paint(ctx, "#ffffff", () => {
    ctx.rect(x - 7, y + 36, 14, 38);
    ctx.rect(x - 19, y + 48, 38, 14);
  }, 0);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FIRST AID", x, y + 84);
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
