// Background voice: runs the Kokoro text-to-speech model off the main thread.
//
// Messages in:  {id, type: "load", noGpu}  |  {id, type: "gen", text, voice, speed}
// Messages out: {id, type: "ok", ...}      |  {id, type: "err", message}
//               {type: "progress", p}       (model download progress)
//               {type: "cache", op, url, key[, buf]}  (model file cache, see below)
import { KokoroTTS } from "kokoro-js";
import { env } from "@huggingface/transformers";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

// Model files are stored by the page in IndexedDB. A worker started from a
// file:// page cannot use the Cache API, and IndexedDB in the page works
// everywhere, so the worker asks the page for each file.
let nextKey = 0;
const replies = new Map();
const askPage = (msg, transfer = []) =>
  new Promise((resolve) => {
    const key = ++nextKey;
    replies.set(key, resolve);
    self.postMessage({ ...msg, type: "cache", key }, transfer);
  });

env.useBrowserCache = false;
env.useCustomCache = true;
env.customCache = {
  async match(url) {
    const buf = await askPage({ op: "get", url: String(url) });
    return buf ? new Response(buf) : undefined;
  },
  async put(url, response, onProgress) {
    let buf;
    if (onProgress && response.body) {
      const total = +response.headers.get("content-length") || 0;
      const reader = response.body.getReader();
      const chunks = [];
      let loaded = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.length;
        onProgress({ progress: total ? (loaded / total) * 100 : 0, loaded, total });
      }
      const all = new Uint8Array(loaded);
      let at = 0;
      for (const c of chunks) all.set(c, at), (at += c.length);
      buf = all.buffer;
    } else {
      buf = await response.arrayBuffer();
    }
    await askPage({ op: "put", url: String(url), buf }, [buf]);
  },
};

let loading = null;
let tts = null;

async function load(noGpu, quality) {
  const progress_callback = (p) =>
    self.postMessage({ type: "progress", p: { status: p.status, file: p.file, loaded: p.loaded, total: p.total } });

  let gpu = false;
  try {
    gpu = !noGpu && !!(self.navigator.gpu && (await self.navigator.gpu.requestAdapter()));
  } catch {}
  if (gpu) {
    try {
      const t = await KokoroTTS.from_pretrained(MODEL, { dtype: "fp32", device: "webgpu", progress_callback });
      await t.generate("Ready.", { voice: "bf_emma" }); // compile the shaders now, not on the first real sentence
      return { t, device: "webgpu" };
    } catch (err) {
      console.warn("Graphics card voice failed, using the processor", err);
    }
  }
  // "natural" uses the full-precision model: clearly less robotic than the
  // 8-bit one, at the cost of a bigger download and slower speech on a CPU.
  const dtype = quality === "fast" ? "q8" : "fp32";
  const t = await KokoroTTS.from_pretrained(MODEL, { dtype, device: "wasm", progress_callback });
  return { t, device: "wasm" };
}

self.onmessage = async ({ data: msg }) => {
  if (msg.type === "cache-reply") {
    const resolve = replies.get(msg.key);
    replies.delete(msg.key);
    resolve?.(msg.buf);
    return;
  }
  const { id, type } = msg;
  try {
    if (type === "load") {
      loading ||= load(msg.noGpu, msg.quality);
      const loaded = await loading;
      tts = loaded.t;
      self.postMessage({ id, type: "ok", device: loaded.device });
    } else if (type === "gen") {
      const out = await tts.generate(msg.text, { voice: msg.voice, speed: msg.speed });
      const audio = new Float32Array(out.audio);
      self.postMessage({ id, type: "ok", audio, rate: out.sampling_rate }, [audio.buffer]);
    }
  } catch (err) {
    loading = null;
    self.postMessage({ id, type: "err", message: String(err?.message || err) });
  }
};
