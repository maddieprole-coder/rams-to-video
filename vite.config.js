import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";

// onnxruntime-web points at its .wasm with `new URL(..., import.meta.url)`, which
// makes Vite copy (or, in the single file, inline) a 21 MB file. The app never
// uses that copy: transformers.js loads the runtime from the jsDelivr CDN, as
// it does by default. So leave the URL as a plain string.
const skipOrtWasmAsset = () => ({
  name: "skip-ort-wasm-asset",
  transform(code, id) {
    if (!id.includes("onnxruntime-web")) return null;
    const out = code.replace(
      /new URL\((["'])(ort-wasm[\w.-]*\.wasm)\1,\s*import\.meta\.url\)/g,
      'new URL("$2", self.location.href)',
    );
    return out === code ? null : { code: out, map: null };
  },
});

// Two builds:
//   vite build                -> dist/        a normal site (fastest to load; host it anywhere)
//   vite build --mode single  -> dist-single/ one self-contained HTML file that also
//                                works when opened straight from disk (file://)
export default defineConfig(({ mode }) => {
  const single = mode === "single";
  const worker = fileURLToPath(new URL("./src/tts.worker.js", import.meta.url));
  const pdfWorker = fileURLToPath(new URL("./src/pdf.worker.js", import.meta.url));
  return {
    base: "./",
    resolve: {
      alias: [
        // In the single file, the voice worker is inlined; on a site it is its own file.
        { find: /^virtual:tts-worker$/, replacement: worker + (single ? "?worker&inline" : "?worker") },
        // The PDF reader's worker, the same way.
        { find: /^virtual:pdf-worker$/, replacement: pdfWorker + (single ? "?worker&inline" : "?worker") },
      ],
    },
    worker: { format: "iife", plugins: () => [skipOrtWasmAsset()] },
    build: {
      outDir: single ? "dist-single" : "dist",
      target: "es2022",
      chunkSizeWarningLimit: 4000,
    },
    plugins: [skipOrtWasmAsset(), ...(single ? [viteSingleFile()] : [])],
  };
});
