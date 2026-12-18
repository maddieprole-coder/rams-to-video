// Builds the video: slides with a push transition between them, a fade in and
// out, and the voiceover for each slide.
//
// Two looks: "animated" (see animate.js) and "plain" (still slides).
//
// Speed notes
// - With WebCodecs (Chrome, Edge, Safari 17+), the MP4 is encoded faster than
//   real time. Only frames that change are drawn and encoded: transitions and
//   fades get every frame, while a slide that is just being read out gets one
//   frame every half second. Most of a video is still slides, so this encodes
//   about 6 to 8 times fewer frames, and the file looks the same.
// - Without WebCodecs it falls back to MediaRecorder, which records in real time.
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { SLIDE_W as W, SLIDE_H as H } from "./slides.js";
import { SAMPLE_RATE, buildClip } from "./tts.js";
import { animatedScene, captionTimes } from "./animate.js";

export const FPS = 30;
export const PAUSE = { lead: 0.5, tail: 0.9, last: 1 }; // silence before, after, and after the last slide
export const PUSH = 0.8; // transition length (seconds)
const FADE_IN = 0.6;
const FADE_OUT = 0.5;
const STILL_STEP = 0.5; // seconds between repeated frames of a still slide
const KEY_EVERY = 5; // seconds between keyframes (for seeking)
// H.264 quantizer (lower = sharper, bigger). Still slides are cheap, so they
// get near-lossless text. Animation changes every frame, so it needs more
// compression to keep files a sensible size.
const QUALITY_STILL = 20;
const QUALITY_ANIMATED = 28;
const ANIMATED_BITRATE = Number(globalThis.__RAMS_BITRATE) || 3.5e6;

/** Where each slide starts, and the total length, given each clip's length in seconds. */
export function timeline(seconds, pause = PAUSE) {
  const dur = seconds.map((s, i) => pause.lead + s + (i === seconds.length - 1 ? pause.last : pause.tail));
  const starts = [0];
  for (const d of dur.slice(0, -1)) starts.push(starts.at(-1) + d - PUSH);
  return { dur, starts, total: starts.at(-1) + dur.at(-1) };
}

const sameStart = (a, b) => a.slice(0, 20).toLowerCase() === b.slice(0, 20).toLowerCase();

/**
 * Fit the clips to the time limits. Too short: lengthen the pauses.
 * Too long: shorten the pauses, then leave out the least important sentences
 * (never the closing line or anything about emergencies).
 */
export function fitToLength(clips, maxSeconds, closing, minSeconds = 0) {
  const dropped = [];
  let pause = { ...PAUSE };
  const total = () => timeline(clips.map((c) => c.seconds), pause).total;

  if (total() < minSeconds) {
    const extra = Math.min(1, (minSeconds - total()) / clips.length);
    pause = { lead: PAUSE.lead + extra * 0.3, tail: PAUSE.tail + extra * 0.7, last: PAUSE.last + 0.5 };
    return { clips, pause, dropped };
  }
  if (total() <= maxSeconds) return { clips, pause, dropped };

  clips = clips.map((c) => buildClip(c.parts, c.spoken, 0.5));
  pause = { lead: 0.3, tail: 0.6, last: 0.8 };
  const keep = (p) =>
    (closing && sameStart(p.t, closing)) ||
    /\b(999|nine nine nine|emergency|emergencies|evacuat|fire alarm|first aid|rated (high|medium|low))/i.test(p.t);

  while (total() > maxSeconds) {
    let longest = -1;
    clips.forEach((c, i) => {
      const onlyClosing = closing && c.parts.at(-1).t.includes(closing.slice(0, 30)) && c.parts.length <= 2;
      if (!c.locked && c.parts.length > 1 && !onlyClosing && (longest < 0 || c.seconds > clips[longest].seconds))
        longest = i;
    });
    if (longest < 0) break;
    const parts = [...clips[longest].parts];
    let i = parts.length - 1;
    while (i >= 1 && keep(parts[i])) i--;
    if (i < 1) {
      clips[longest] = { ...clips[longest], locked: true };
      continue;
    }
    dropped.push(parts[i].t);
    parts.splice(i, 1);
    clips[longest] = buildClip(parts, clips[longest].spoken, 0.5);
  }
  return { clips, pause, dropped };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** What is on screen at time t: which slide, how far through a push, and how dark. */
function frameState(starts, total, t) {
  let slide = 0;
  while (slide + 1 < starts.length && t >= starts[slide + 1]) slide++;
  const push = slide > 0 && t < starts[slide] + PUSH ? ease((t - starts[slide]) / PUSH) : null;
  let dark = 0;
  if (t < FADE_IN) dark = 1 - t / FADE_IN;
  if (t > total - FADE_OUT) dark = Math.max(dark, (t - (total - FADE_OUT)) / FADE_OUT);
  return { slide, push, dark: Math.min(1, dark) };
}

function draw(ctx, images, { slide, push, dark }) {
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  if (push !== null) {
    const y = push * H;
    ctx.drawImage(images[slide - 1], 0, -y);
    ctx.drawImage(images[slide], 0, H - y);
  } else ctx.drawImage(images[slide], 0, 0);
  if (dark > 0) {
    ctx.fillStyle = `rgba(0,0,0,${dark})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/** Lay the clips out on one soundtrack, with a fade at the end. */
function mixAudio(clips, starts, total, lead) {
  const out = new Float32Array(Math.ceil(total * SAMPLE_RATE));
  clips.forEach((c, i) => {
    const at = Math.round((starts[i] + lead) * SAMPLE_RATE);
    if (at < out.length) out.set(c.samples.subarray(0, out.length - at), at);
  });
  const fade = Math.min(out.length, Math.round(SAMPLE_RATE * FADE_OUT));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

async function pickCodecs() {
  if (!("VideoEncoder" in window) || !("AudioEncoder" in window)) return null;
  try {
    const v = await VideoEncoder.isConfigSupported({ codec: "avc1.640032", width: W, height: H, bitrate: 16e6, framerate: FPS });
    if (!v.supported) return null;
    for (const [codec, mux] of [
      ["mp4a.40.2", "aac"],
      ["opus", "opus"],
    ]) {
      const a = await AudioEncoder.isConfigSupported({ codec, sampleRate: SAMPLE_RATE, numberOfChannels: 1, bitrate: 128e3 });
      if (a.supported) return { audio: codec, mux };
    }
  } catch {}
  return null;
}

const yieldToPage = () => new Promise((r) => setTimeout(r, 0));

/** The plain look: still slides with a push between them. Unchanged frames are skipped. */
function plainScene(images, starts, total) {
  return {
    look: (t) => {
      const s = frameState(starts, total, t);
      return `${s.slide}|${s.push}|${s.dark}`;
    },
    draw: (ctx, t) => draw(ctx, images, frameState(starts, total, t)),
  };
}

/**
 * Make the video. slides: image Blobs. clips: from tts.speak.
 * animate: moving camera, title card, captions and illustrated workers.
 * Returns {blob, ext, seconds}.
 */
export async function makeVideo(slides, clips, onProgress, { pause = PAUSE, cap = 90, animate = false, title = "", subtitle = "" } = {}) {
  const images = await Promise.all(slides.map((s) => createImageBitmap(s)));
  try {
    const { starts, total: full } = timeline(
      clips.map((c) => c.seconds),
      pause,
    );
    const total = Math.min(full, cap);
    const audio = mixAudio(clips, starts, total, pause.lead);
    const scene = animate
      ? animatedScene({
          W,
          H,
          images,
          starts,
          total,
          push: PUSH,
          fadeIn: FADE_IN,
          fadeOut: FADE_OUT,
          captions: captionTimes(clips, starts, pause.lead, SAMPLE_RATE),
          title,
          subtitle,
        })
      : plainScene(images, starts, total);
    const codecs = await pickCodecs();
    return codecs
      ? await encodeFast(scene, starts, total, audio, codecs, onProgress, animate ? QUALITY_ANIMATED : QUALITY_STILL)
      : await recordRealTime(scene, total, audio, onProgress);
  } finally {
    images.forEach((i) => i.close());
  }
}

async function encodeFast(scene, starts, total, audio, codecs, onProgress, q = QUALITY_STILL) {
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    fastStart: "in-memory",
    video: { codec: "avc", width: W, height: H, frameRate: FPS },
    audio: { codec: codecs.mux, numberOfChannels: 1, sampleRate: SAMPLE_RATE },
  });
  let failure = null;
  const video = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (failure = e) });
  const base = { codec: "avc1.640032", width: W, height: H, framerate: FPS, latencyMode: "quality", avc: { format: "avc" } };
  // Still slides: near-lossless quantizer where supported (few frames, so files stay small).
  // Animation: a set bitrate, so an 85-second video is about 40 MB on every computer.
  let quantizer = false;
  if (q === QUALITY_STILL) {
    try {
      quantizer = (await VideoEncoder.isConfigSupported({ ...base, bitrateMode: "quantizer" })).supported;
    } catch {}
  }
  video.configure(
    quantizer
      ? { ...base, bitrateMode: "quantizer" }
      : q === QUALITY_STILL
        ? { ...base, bitrate: 2e7, bitrateMode: "constant" }
        : { ...base, bitrate: ANIMATED_BITRATE, bitrateMode: "variable" },
  );

  const sound = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (failure = e) });
  sound.configure({ codec: codecs.audio, sampleRate: SAMPLE_RATE, numberOfChannels: 1, bitrate: 128e3 });
  for (let i = 0; i < audio.length; i += 1024) {
    const data = audio.slice(i, i + 1024);
    sound.encode(
      new AudioData({
        format: "f32-planar",
        sampleRate: SAMPLE_RATE,
        numberOfFrames: data.length,
        numberOfChannels: 1,
        timestamp: Math.round((i / SAMPLE_RATE) * 1e6),
        data,
      }),
    );
  }

  // A full-quality keyframe right after each push, so the new slide is crisp at once.
  const settle = new Set(starts.slice(1).map((s) => Math.ceil((s + PUSH) * FPS)));
  const frames = Math.round(total * FPS);
  const stillEvery = Math.round(STILL_STEP * FPS);
  let lastSent = -Infinity;
  let lastKey = -Infinity;
  let lastLook = "";

  try {
  for (let f = 0; f < frames; f++) {
    if (failure) throw failure;
    const t = f / FPS;
    const look = scene.look(t); // same look = same picture, so the frame can be skipped
    const keyDue = f - lastKey >= KEY_EVERY * FPS || settle.has(f);
    const send = look !== lastLook || keyDue || f === frames - 1 || f - lastSent >= stillEvery;
    if (!send) continue;

    scene.draw(ctx, t);
    const frame = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    const keyFrame = f === 0 || keyDue;
    video.encode(frame, quantizer ? { keyFrame, avc: { quantizer: q } } : { keyFrame });
    frame.close();
    lastSent = f;
    lastLook = look;
    if (keyFrame) lastKey = f;

    if (video.encodeQueueSize > 8) await yieldToPage();
    if (f % 15 === 0) {
      onProgress?.(f / frames);
      await yieldToPage();
    }
  }
  await video.flush();
  await sound.flush();
  } finally {
    // Free the encoders if we stopped early (closing a flushed encoder is harmless).
    for (const enc of [video, sound]) if (enc.state !== "closed") try { enc.close(); } catch {}
  }
  if (failure) throw failure;
  muxer.finalize();
  onProgress?.(1);
  return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), ext: "mp4", seconds: total };
}

async function recordRealTime(scene, total, audio, onProgress) {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  const type = ["video/mp4;codecs=avc1.640032,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(
    (t) => MediaRecorder.isTypeSupported(t),
  );
  const ac = new AudioContext({ sampleRate: SAMPLE_RATE });
  const dest = ac.createMediaStreamDestination();
  const buf = ac.createBuffer(1, audio.length, SAMPLE_RATE);
  buf.copyToChannel(audio, 0);
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.connect(dest);
  const stream = new MediaStream([...canvas.captureStream(FPS).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 16e6 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((r) => (rec.onstop = r));
  scene.draw(ctx, 0);
  rec.start(500);
  const t0 = ac.currentTime + 0.05;
  src.start(t0);
  await new Promise((done) => {
    const tick = () => {
      const t = ac.currentTime - t0;
      scene.draw(ctx, Math.max(0, t));
      onProgress?.(Math.min(1, t / total));
      t >= total ? done() : requestAnimationFrame(tick);
    };
    tick();
  });
  rec.stop();
  await stopped;
  ac.close();
  return { blob: new Blob(chunks, { type }), ext: type.startsWith("video/mp4") ? "mp4" : "webm", seconds: total };
}
