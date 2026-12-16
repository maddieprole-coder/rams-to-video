// The animated look. While the voice talks about something a person does
// (mopping, using chemicals, leaving by the fire exit...), a cartoon scene of
// a cleaner doing it fills the screen (see scenes.js). Otherwise the document
// page is shown, with the "camera" slowly moving in and down it. An animated
// title card opens the video, captions show what is being said, and a thin bar
// shows how far through the video you are.
import { pickScene, drawScene, sceneVariant } from "./scenes.js";

const BRAND = "#1f7a4d";
const FONT = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * When each caption is on screen. A caption is one spoken part (a sentence,
 * or part of a long one) and stays up through the pause after it.
 */
export function captionTimes(clips, starts, lead, sampleRate) {
  const out = [];
  clips.forEach((clip, i) => {
    let t = starts[i] + lead;
    clip.parts.forEach((p, k) => {
      const len = p.a.length / sampleRate;
      const gap = k < clip.parts.length - 1 ? p.gap * (clip.gapScale ?? 1) : 0.35;
      if (p.d) out.push({ text: p.d, from: t, to: t + len + gap * 0.8 });
      t += len + (k < clip.parts.length - 1 ? p.gap * (clip.gapScale ?? 1) : 0);
    });
  });
  return out;
}

/** Make the animated scene. Returns {look, draw} like the plain one. */
export function animatedScene({ W, H, images, starts, total, push, fadeIn, fadeOut, captions, title, subtitle }) {
  const ends = starts.slice(1).map((s) => s + push).concat(total);
  const ZOOM = 0.08; // gentle: enough to feel alive, little of the page edge is lost

  // Lay out every caption once.
  const measure = new OffscreenCanvas(1, 1).getContext("2d");
  measure.font = `600 46px ${FONT}`;
  const capW = W - 260;
  for (const c of captions) {
    c.lines = wrap(measure, c.text, capW - 80).slice(0, 4);
    c.width = Math.min(capW, Math.max(...c.lines.map((l) => measure.measureText(l).width)) + 88);
  }
  measure.font = `700 72px ${FONT}`;
  const titleLines = wrap(measure, title || "", W - 520).slice(0, 2);

  function slideAt(ctx, i, yOffset) {
    // Camera: whole page at first, then in and down the page as it is read.
    const span = Math.max(1, ends[i] - starts[i]);
    const u = smooth((tNow - starts[i]) / span);
    const z = 1 + ZOOM * u;
    const vw = W / z;
    const vh = H / z;
    const sx = (W - vw) / 2;
    const sy = (H - vh) * u;
    ctx.drawImage(images[i], sx, sy, vw, vh, 0, yOffset, W, H);
  }

  // Scenes: one per run of captions about the same thing.
  let seed = 0;
  for (const ch of title || "") seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const segments = [];
  captions.forEach((c, i) => {
    const name = pickScene(c.text);
    if (!name) return;
    const last = segments.at(-1);
    if (last && last.name === name && c.from - last.to < 0.8) last.to = c.to;
    else segments.push({ name, from: c.from, to: c.to, variant: sceneVariant(seed + i, c.text) });
  });
  const sceneCanvas = new OffscreenCanvas(W, H);
  const sceneCtx = sceneCanvas.getContext("2d");

  let tNow = 0;
  return {
    look: (t) => t, // every frame is different
    draw(ctx, t) {
      tNow = t;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, W, H);

      let i = 0;
      while (i + 1 < starts.length && t >= starts[i + 1]) i++;
      if (i > 0 && t < starts[i] + push) {
        const y = easeInOut((t - starts[i]) / push) * H;
        slideAt(ctx, i - 1, -y);
        slideAt(ctx, i, H - y);
      } else slideAt(ctx, i, 0);

      const seg = segments.find((g) => t >= g.from - 0.3 && t < g.to + 0.2);
      if (seg) {
        const a = Math.min(1, (t - (seg.from - 0.3)) / 0.35, (seg.to + 0.2 - t) / 0.35);
        drawScene(sceneCtx, seg.name, t - seg.from, seg.variant);
        ctx.globalAlpha = Math.max(0, a);
        ctx.drawImage(sceneCanvas, 0, 0);
        ctx.globalAlpha = 1;
      }

      // Title card at the start.
      const tIn = 0.35;
      const tOut = 3.9;
      if (title && t < tOut + 0.6) {
        const show = easeOut((t - tIn) / 0.7) * (1 - easeOut((t - tOut) / 0.5));
        if (show > 0) {
          ctx.fillStyle = `rgba(10,20,30,${0.35 * show})`;
          ctx.fillRect(0, 0, W, H);
          const cardW = W - 360;
          const cardH = 150 + titleLines.length * 86;
          const x = 180 - (1 - show) * 120;
          const y = H / 2 - cardH / 2;
          ctx.globalAlpha = show;
          ctx.fillStyle = BRAND;
          roundRect(ctx, x, y, cardW, cardH, 28);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x + 56, y + 56, 120 * easeOut((t - tIn - 0.3) / 0.6), 8);
          ctx.textBaseline = "top";
          ctx.font = `600 36px ${FONT}`;
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.fillText(subtitle || "Risk assessment briefing", x + 56, y + 84);
          ctx.font = `700 72px ${FONT}`;
          ctx.fillStyle = "#fff";
          titleLines.forEach((line, k) => ctx.fillText(line, x + 56, y + 140 + k * 86));
          ctx.globalAlpha = 1;
        }
      }

      // Caption for what is being said now.
      const cap = captions.find((c) => t >= c.from && t < c.to);
      if (cap && t > tOut) {
        const a = Math.min(easeOut((t - cap.from) / 0.25), 1 - easeOut((t - (cap.to - 0.2)) / 0.2));
        if (a > 0) {
          const lh = 60;
          const boxH = cap.lines.length * lh + 48;
          const x = (W - cap.width) / 2;
          const y = H - 70 - boxH + (1 - a) * 14;
          ctx.globalAlpha = a;
          ctx.fillStyle = "rgba(16,24,40,0.84)";
          roundRect(ctx, x, y, cap.width, boxH, 20);
          ctx.fill();
          ctx.fillStyle = BRAND;
          roundRect(ctx, x, y, 10, boxH, 5);
          ctx.fill();
          ctx.font = `600 46px ${FONT}`;
          ctx.fillStyle = "#fff";
          ctx.textBaseline = "top";
          cap.lines.forEach((line, k) => ctx.fillText(line, x + 44, y + 26 + k * lh));
          ctx.globalAlpha = 1;
        }
      }

      // Progress bar.
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(0, H - 12, W, 12);
      ctx.fillStyle = BRAND;
      ctx.fillRect(0, H - 12, (W * t) / total, 12);

      // Fade in and out.
      let dark = 0;
      if (t < fadeIn) dark = 1 - t / fadeIn;
      if (t > total - fadeOut) dark = Math.max(dark, (t - (total - fadeOut)) / fadeOut);
      if (dark > 0) {
        ctx.fillStyle = `rgba(0,0,0,${Math.min(1, dark)})`;
        ctx.fillRect(0, 0, W, H);
      }
    },
  };
}
