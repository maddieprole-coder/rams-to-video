// Voice pool: a small set of background workers that each run the Kokoro
// voice, a queue of sentences to say, and a cache of everything already said.
//
// Speed notes
// - All sentences of all slides are queued at once, so every worker stays busy
//   (the old version waited for each slide to finish before starting the next).
// - Each spoken part is cached by voice, speed and text. "Listen", "Make video"
//   and re-recording after an edit only say the sentences that changed.
// - When a recording runs a little long, the audio is time-stretched
//   (pitch kept) instead of recording everything again.
import TtsWorker from "virtual:tts-worker";
import { prepareSpeech } from "./pronounce.js";
import { timeStretch } from "./stretch.js";
import { splitSentences } from "./check.js";
import { clean } from "./text.js";

export const SAMPLE_RATE = 48000;
const MODEL_DB = "rams2video-voice";

// ---------- model file store (IndexedDB) ----------

let dbPromise = null;
function openDb() {
  return (dbPromise ||= new Promise((resolve) => {
    try {
      const req = indexedDB.open(MODEL_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("files");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  }));
}

function idb(mode, fn) {
  return openDb().then(
    (db) =>
      db &&
      new Promise((resolve) => {
        try {
          const req = fn(db.transaction("files", mode).objectStore("files"));
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      }),
  );
}
const getFile = (url) => idb("readonly", (s) => s.get(url));
const putFile = (url, buf) => idb("readwrite", (s) => s.put(buf, url));

/** True when the voice was downloaded on an earlier visit. */
export async function isVoiceDownloaded() {
  const n = await idb("readonly", (s) => s.count());
  return n > 0;
}

// ---------- download progress ----------

const progressListeners = new Set();
const fileProgress = {};
export function onDownloadProgress(fn) {
  progressListeners.add(fn);
  return () => progressListeners.delete(fn);
}
function reportProgress(p) {
  if (p.status === "progress" && p.total) fileProgress[p.file] = [p.loaded, p.total];
  if (p.status === "done" && fileProgress[p.file]) fileProgress[p.file][0] = fileProgress[p.file][1];
  const all = Object.values(fileProgress);
  const loaded = all.reduce((a, f) => a + f[0], 0);
  const total = all.reduce((a, f) => a + f[1], 0);
  progressListeners.forEach((fn) => fn({ loaded, total }));
}

// ---------- workers ----------

class Voice {
  constructor() {
    this.w = new TtsWorker();
    this.pending = new Map();
    this.n = 0;
    this.busy = false;
    this.ready = false;
    this.dead = false;
    this.w.onmessage = async ({ data: m }) => {
      if (m.type === "progress") return reportProgress(m.p);
      if (m.type === "cache") {
        if (m.op === "get") {
          const buf = await getFile(m.url);
          const copy = buf ? buf.slice(0) : undefined;
          this.w.postMessage({ type: "cache-reply", key: m.key, buf: copy }, copy ? [copy] : []);
        } else {
          await putFile(m.url, m.buf);
          this.w.postMessage({ type: "cache-reply", key: m.key });
        }
        return;
      }
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id);
      m.type === "ok" ? p.resolve(m) : p.reject(new Error(m.message));
    };
    this.w.onerror = (e) => {
      e.preventDefault?.();
      this.kill(new Error(e.message || "background voice stopped"));
    };
  }
  call(msg) {
    return new Promise((resolve, reject) => {
      const id = ++this.n;
      this.pending.set(id, { resolve, reject });
      this.w.postMessage({ ...msg, id });
    });
  }
  kill(err) {
    this.dead = true;
    try {
      this.w.terminate();
    } catch {}
    this.pending.forEach((p) => p.reject(err || new Error("background voice stopped")));
    this.pending.clear();
    setTimeout(pump, 0);
  }
}

const pool = { voices: [], queue: [], want: 1, device: null, quality: "natural" };
const alive = () => pool.voices.filter((v) => !v.dead);

function pump() {
  if (pool.queue.length && !alive().length) {
    // Every voice has died: fail what is waiting so the user can retry.
    const err = new Error("The voice stopped working. Reload the page and try again.");
    pool.queue.splice(0).forEach((job) => job.reject(err));
    ready = null;
    return;
  }
  for (const v of pool.voices) {
    if (v.busy || v.dead || !v.ready || !pool.queue.length) continue;
    const job = pool.queue.shift();
    v.busy = true;
    job.onStart?.();
    v.call({ type: "gen", text: job.text, voice: job.voice, speed: job.speed })
      .then(
        (m) => job.resolve({ audio: m.audio, rate: m.rate }),
        (err) => {
          console.warn("A background voice failed; retrying elsewhere", err);
          v.kill(err);
          job.tries = (job.tries || 0) + 1;
          if (job.tries > 3) job.reject(err);
          else pool.queue.unshift(job);
          if (alive().length < pool.want) addVoice().catch(() => {});
        },
      )
      .finally(() => {
        v.busy = false;
        v.retire ? v.kill() : pump();
      });
  }
}

async function addVoice() {
  const v = new Voice();
  pool.voices.push(v);
  try {
    const m = await v.call({ type: "load", noGpu: pool.device === "wasm", quality: pool.quality });
    v.ready = true;
    v.device = m.device;
    pool.device ||= m.device;
    if (m.device === "webgpu") pool.want = 1; // one GPU voice is faster than several CPU ones
    pump();
  } catch (err) {
    v.kill(err);
    throw err;
  }
}

/**
 * How many voices to run at once. On a CPU each voice uses one core and its own
 * copy of the model, so this is capped by the number of cores and the memory.
 * One graphics-card voice is faster than several CPU ones.
 */
export function setParallel(n) {
  if (pool.device === "webgpu") return;
  const cores = navigator.hardwareConcurrency || 4;
  const memGb = navigator.deviceMemory || 8;
  const perVoiceGb = pool.quality === "fast" ? 0.4 : 1;
  pool.want = Math.max(1, Math.min(n, cores - 1, Math.floor(memGb / perVoiceGb), 6));
  if (ready) growPool();
}

/** "natural" (full model, default) or "fast" (8-bit model). Restarts the voices if it changes. */
export function setVoiceQuality(q) {
  if (q === pool.quality) return;
  pool.quality = q;
  pool.device = null;
  for (const v of pool.voices) if (!v.dead) v.busy ? (v.retire = true) : v.kill();
  ready = null;
}
export const voiceDevice = () => pool.device;

let growing = false;
async function growPool() {
  if (growing) return;
  growing = true;
  try {
    while (alive().length < pool.want) await addVoice();
  } catch {
    // Keep going with the voices we have.
  } finally {
    growing = false;
  }
}

let ready = null;
/** Start the voice (downloads it the first time). Resolves when one voice can speak. */
export function startVoice() {
  if (window.__TTS_STUB) return Promise.resolve();
  if (!ready) {
    ready = addVoice().then(() => {
      growPool();
    });
    ready.catch(() => (ready = null));
  }
  return ready;
}

/** Drop every queued (not yet started) part belonging to `tag`. */
export function cancelQueued(tag) {
  const err = new Error("Stopped");
  for (let i = pool.queue.length - 1; i >= 0; i--)
    if (pool.queue[i].tag === tag) pool.queue.splice(i, 1)[0].reject(err);
}

function say(text, voice, speed, { onStart, urgent, tag } = {}) {
  if (window.__TTS_STUB) {
    onStart?.();
    return window.__TTS_STUB.generate(text, { voice, speed }).then((r) => ({ audio: r.audio, rate: r.sampling_rate }));
  }
  return new Promise((resolve, reject) => {
    const job = { text, voice, speed, onStart, resolve, reject, tag };
    urgent ? pool.queue.unshift(job) : pool.queue.push(job);
    pump();
  });
}

// ---------- audio helpers ----------

async function resample(samples, rate) {
  if (rate === SAMPLE_RATE) return samples;
  const ctx = new OfflineAudioContext(1, Math.ceil((samples.length * SAMPLE_RATE) / rate), SAMPLE_RATE);
  const buf = ctx.createBuffer(1, samples.length, rate);
  buf.copyToChannel(samples, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start();
  return (await ctx.startRendering()).getChannelData(0);
}

/** Cut leading and trailing silence, keeping 40 ms either side. */
function trimSilence(s, rate) {
  const pad = Math.round(rate * 0.04);
  let a = 0;
  let b = s.length - 1;
  while (a < s.length && Math.abs(s[a]) < 0.012) a++;
  while (b > a && Math.abs(s[b]) < 0.012) b--;
  return s.subarray(Math.max(0, a - pad), Math.min(s.length, b + pad + 1));
}

// ---------- clips ----------

/** Join spoken parts with short pauses into one clip. gapScale shortens the pauses. */
export function buildClip(parts, spoken = "", gapScale = 1) {
  const pieces = [];
  parts.forEach((p, i) => {
    pieces.push(p.a);
    if (i < parts.length - 1) pieces.push(new Float32Array(Math.round(SAMPLE_RATE * p.gap * gapScale)));
  });
  const samples = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) samples.set(p, at), (at += p.length);
  return { samples, seconds: samples.length / SAMPLE_RATE, spoken, parts, gapScale };
}

/** Speed a clip up (or down) by `rate` without re-recording it. */
export function stretchClip(clip, rate) {
  const parts = clip.parts.map((p) => ({ ...p, a: timeStretch(p.a, rate) }));
  return buildClip(parts, clip.spoken, clip.gapScale);
}

// Spoken parts already made, keyed by voice, speed and text.
const partCache = new Map();
let cachedSamples = 0;
const CACHE_LIMIT = 40e6; // about 160 MB of audio

function cachePart(key, promise) {
  partCache.set(key, promise);
  promise.then(
    (a) => {
      cachedSamples += a.length;
      while (cachedSamples > CACHE_LIMIT && partCache.size > 1) {
        const [oldKey, old] = partCache.entries().next().value;
        partCache.delete(oldKey);
        old.then((x) => (cachedSamples -= x.length));
      }
    },
    () => partCache.delete(key),
  );
  return promise;
}

/**
 * Split text into parts of at most about 28 words, at sentence ends, then
 * commas. Each part keeps both the words to show (d, for captions) and the
 * words to say (t, after pronunciation fixes).
 */
function splitParts(text, opts) {
  const parts = [];
  const say = (d) => prepareSpeech(d, opts);
  for (const sentence of splitSentences(clean(text))) {
    let cur = "";
    for (const bit of sentence.split(/(?<=[,;:])\s+/)) {
      const next = cur ? cur + " " + bit : bit;
      if (cur && say(next).split(" ").length > 28) {
        parts.push({ d: cur, t: say(cur), gap: 0.15 });
        cur = bit;
      } else cur = next;
    }
    // A person pauses a little longer after a long sentence than a short one.
    const n = sentence.split(" ").length;
    if (cur) parts.push({ d: cur, t: say(cur), gap: Math.min(0.45, 0.26 + n * 0.006) });
  }
  return parts.filter((p) => p.t);
}

/**
 * Record one slide's text. onProgress(done, total, started) is called as parts
 * finish. Pass urgent for previews so they jump the queue, and a tag to be
 * able to cancel with cancelQueued(tag).
 */
export async function speak(text, { voice = "bf_emma", speed = 1, fixes, sayAsWords, onProgress, urgent, tag } = {}) {
  await startVoice();
  const spoken = prepareSpeech(text, { fixes, sayAsWords });
  const parts = splitParts(text, { fixes, sayAsWords });
  let started = 0;
  let done = 0;
  const tick = () => onProgress?.(done, parts.length, started);
  tick();
  const audio = await Promise.all(
    parts.map((p) => {
      const key = `${pool.quality}|${voice}|${speed.toFixed(3)}|${p.t}`;
      const hit = partCache.get(key);
      const made =
        hit ||
        cachePart(
          key,
          say(p.t, voice, speed, { urgent, tag, onStart: () => (started++, tick()) }).then(({ audio, rate }) =>
            resample(trimSilence(audio, rate), rate),
          ),
        );
      if (hit) started++;
      return made.then((a) => (done++, tick(), a));
    }),
  );
  return buildClip(
    parts.map((p, i) => ({ t: p.t, d: p.d, a: audio[i], gap: p.gap })),
    spoken,
  );
}

// ---------- playback ----------

let playCtx = null;
let playing = null;
export function play(samples) {
  playCtx ||= new AudioContext({ sampleRate: SAMPLE_RATE });
  playing?.stop();
  const buf = playCtx.createBuffer(1, samples.length, SAMPLE_RATE);
  buf.copyToChannel(samples, 0);
  const src = playCtx.createBufferSource();
  src.buffer = buf;
  src.connect(playCtx.destination);
  src.start();
  playing = src;
}
