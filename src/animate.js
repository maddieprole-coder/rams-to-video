// The animated look: cartoon scenes all the way through, no document pages.
// While the voice talks about something a person does (mopping, using
// chemicals, leaving by the fire exit...), a scene of a cleaner doing it fills
// the screen (see scenes.js). A line with no scene of its own keeps the scene
// before it running; the opening lines get a supervisor briefing a cleaner.
// A scene keeps playing across sentences about the same thing, and the next
// scene pushes in from the side. An animated title card opens the video,
// captions show what is being said, and a thin bar shows how far through it is.
import { pickScene, drawScene, sceneVariant } from "./scenes.js";

const BRAND = "#1f7a4d";
const FONT = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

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
export function animatedScene({ W, H, total, fadeIn, fadeOut, captions, title, subtitle }) {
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

  // Scenes: one per run of captions about the same thing, back to back.
  let seed = 0;
  for (const ch of title || "") seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const MIN_SCENE = 2.6; // shorter scenes feel like flicker: fold them into the one before
  let segments = [];
  captions.forEach((c, i) => {
    const last = segments.at(-1);
    const name = pickScene(c.text) || (last ? last.name : "briefing");
    if (last && last.name === name) last.to = c.to;
    else segments.push({ name, from: c.from, to: c.to, variant: sceneVariant(seed, c.text) });
  });
  if (!segments.length) segments.push({ name: "briefing", from: 0, to: total, variant: sceneVariant(seed, "") });
  const merged = [];
  for (const g of segments) {
    const last = merged.at(-1);
    if (last && (g.to - g.from < MIN_SCENE || last.name === g.name)) last.to = g.to;
    else merged.push({ ...g });
  }
  if (merged.length > 1 && merged[0].to - merged[0].from < MIN_SCENE) merged.splice(0, 2, { ...merged[1], from: merged[0].from });
  segments = merged;
  // Back to back: each scene runs from where the last one ended; the first from the start.
  segments[0].from = 0;
  for (let k = 1; k < segments.length; k++) segments[k].from = segments[k - 1].to = (segments[k - 1].to + segments[k].from) / 2;
  segments.at(-1).to = total;

  const canvases = [0, 1].map(() => new OffscreenCanvas(W, H));
  const ctxs = canvases.map((c) => c.getContext("2d"));
  const SWITCH = 0.7; // seconds for one scene to push the next in

  return {
    look: (t) => t, // every frame is different
    draw(ctx, t) {
      let k = segments.findIndex((g) => t < g.to);
      if (k < 0) k = segments.length - 1;
      // Within SWITCH/2 of a boundary, the two scenes either side are pushing.
      let [from, to] = [segments[k], null];
      if (segments[k + 1] && t > from.to - SWITCH / 2) to = segments[k + 1];
      else if (segments[k - 1] && t < from.from + SWITCH / 2) [from, to] = [segments[k - 1], from];
      drawScene(ctxs[0], from.name, t - from.from, from.variant);
      if (!to) ctx.drawImage(canvases[0], 0, 0);
      else {
        // push: the old scene slides out to the left as the new one comes in
        const u = easeInOut(Math.min(1, Math.max(0, (t - (to.from - SWITCH / 2)) / SWITCH)));
        drawScene(ctxs[1], to.name, Math.max(0, t - to.from), to.variant);
        ctx.drawImage(canvases[0], -u * W, 0);
        ctx.drawImage(canvases[1], W - u * W, 0);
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
