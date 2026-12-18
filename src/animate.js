// The animated look: cartoon scenes all the way through, no document pages.
// While the voice talks about something a person does (mopping, using
// chemicals, leaving by the fire exit...), a scene of a cleaner doing it fills
// the screen (see scenes.js). A line with no scene of its own keeps the scene
// before it running; the opening lines get a supervisor briefing a cleaner.
// A scene keeps playing across sentences about the same thing, and the next
// scene starts on a clean cut with a change of framing. No scene is shown
// twice: when the ready-made scenes for a sentence have all been used, or a
// scene has run long, a scene is generated from what the sentence says
// (compose.js). An animated title card opens the video,
// captions show what is being said, and a thin bar shows how far through it is.
import { pickScene, pickScenes, drawScene, sceneVariant, generatedVariant } from "./scenes.js";

const BRAND = "#1f7a4d";
const FONT = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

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
// How story.js opens each hazard.
const HAZARD_LEAD = /^(The biggest risk on this job is|Next up is|Then there's|Keep an eye on|You also need to watch for|And finally, watch out for)\b/;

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
  const MAX_SCENE = 9; // a scene that has played this long gives way to a fresh one
  // Each scene is shown once per video. A sentence that would bring a scene
  // back gets its next best unused scene, or else a scene generated from what
  // it says. A sentence with nothing to show keeps the current scene, unless
  // that has run long, when a scene is generated from the sentence instead.
  const used = new Set();
  const BGS = ["openoffice", "corridor", "office", "kitchen", "washroom", "cupboard"];
  let gen = 0;
  const generated = (text) => {
    // no two generated scenes alike: same room, same job and same kit get a new room
    const variant = generatedVariant(seed + 7 * ++gen, text);
    const sig = (pl) => `${pl.bg}/${pl.action}/${pl.main}`;
    for (let k = 0; used.has(sig(variant.plan)) && k < BGS.length; k++) variant.plan.bg = BGS[(gen + k) % BGS.length];
    used.add(sig(variant.plan));
    return variant;
  };

  // 1. Group the captions: a run about the same thing is one segment; a run
  //    that has gone on long is cut so a fresh scene can start.
  let segments = [];
  captions.forEach((c) => {
    const last = segments.at(-1);
    let cands = pickScenes(c.text);
    // on a MEWP job, "falls from height" is about the platform, not a ladder
    if (/\b(MEWP|scissor lift|cherry picker|boom lift)/i.test(title || "")) cands = cands.map((n) => (n === "ladder" ? "mewp" : n)).filter((n, k, a) => a.indexOf(n) === k);
    const long = last && c.to - last.from > MAX_SCENE;
    // A line that opens a hazard ("Next up is noise and vibration.") starts a
    // scene; the lines that explain it stay on that scene, whatever else they
    // mention, until the next hazard or until it has run long.
    const opens = HAZARD_LEAD.test(c.text);
    const explains = last && last.lead && !opens && !long;
    // same topic: keep going; nothing to show: keep going unless it has run long
    if (last && !(opens && cands.length) && (explains || cands[0] === last.cands[0] || (cands.length === 0 && !long))) {
      last.to = c.to;
      last.text += " " + c.text;
      return;
    }
    segments.push({ from: c.from, to: c.to, cands: last || cands.length ? cands : ["briefing"], text: c.text, lead: opens && cands.length > 0 });
  });
  if (!segments.length) segments.push({ from: 0, to: total, cands: ["briefing"], text: "" });
  // 2. Fold scenes too short to take in into the one before.
  const merged = [];
  for (const g of segments) {
    const last = merged.at(-1);
    if (last && g.to - g.from < MIN_SCENE) last.to = g.to;
    else merged.push({ ...g });
  }
  if (merged.length > 1 && merged[0].to - merged[0].from < MIN_SCENE) merged.splice(0, 2, { ...merged[1], from: merged[0].from });
  // 3. Cast each segment, never showing a scene twice: its best scene, or its
  //    second best when that is a close match, or else one generated from
  //    what is being said.
  const topic = pickScene(title || "");
  const FIRST_AID = new Set(["eyewash", "handwash", "phone"]);
  const repeats = {};
  const cast_ = [];
  segments = merged.map((g) => {
    // The job's own scene (the MEWP on a MEWP job) may come back, with
    // another cleaner and further into its action, so it never plays the same.
    const prev = merged.indexOf(g) > 0 ? cast_[cast_.length - 1] : null;
    // First aid goes back to the sink or the phone as often as the steps do.
    const again = (n) => (n === topic || FIRST_AID.has(n)) && prev !== n;
    const fresh = g.cands.slice(0, 2).find((n) => !used.has(n) || again(n));
    if (fresh) {
      const k = (repeats[fresh] = (repeats[fresh] ?? -1) + 1);
      used.add(fresh);
      cast_.push(fresh);
      return { ...g, name: fresh, offset: k * 2.7, variant: sceneVariant(seed + 13 * k, g.text) };
    }
    cast_.push("gen");
    return { ...g, name: "gen", variant: generated(g.text) };
  });
  // Back to back: each scene runs from where the last one ended; the first from the start.
  segments[0].from = 0;
  for (let k = 1; k < segments.length; k++) segments[k].from = segments[k - 1].to = (segments[k - 1].to + segments[k].from) / 2;
  segments.at(-1).to = total;

  // Cut, don't slide: each new scene starts on a cut, and the framing changes
  // from cut to cut (usual, closer, wider), as an editor would.
  segments.forEach((g, k) => (g.variant = { ...g.variant, shot: [0, 2, 1][k % 3] }));

  return {
    look: (t) => t, // every frame is different
    draw(ctx, t) {
      let k = segments.findIndex((g) => t < g.to);
      if (k < 0) k = segments.length - 1;
      const seg = segments[k];
      drawScene(ctx, seg.name, t - seg.from + (seg.offset || 0), seg.variant);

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
