// Tempo change for speech that keeps the pitch (WSOLA: overlap-add of
// windowed pieces, each nudged to line up with the waveform before it).

/**
 * Change the tempo of speech without changing its pitch (WSOLA).
 * rate > 1 makes it shorter. Good for the small changes (a few per cent)
 * used to fit a time limit.
 */
export function timeStretch(input, rate, sr = 48000) {
  if (Math.abs(rate - 1) < 0.004 || input.length < sr * 0.1) return input;
  const win = Math.round(sr * 0.03) & ~1;
  const hs = win / 2; // output hop
  const ha = hs * rate; // input hop
  const tol = Math.round(sr * 0.008);
  const corrLen = hs;
  const outLen = Math.ceil(input.length / rate) + win;
  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);
  const w = new Float32Array(win);
  for (let i = 0; i < win; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win);

  const corr = (a, b, step) => {
    let s = 0;
    for (let i = 0; i < corrLen; i += step) s += input[a + i] * input[b + i];
    return s;
  };

  let prev = 0;
  let k = 0;
  for (let so = 0; so + win < outLen; so += hs, k++) {
    const nominal = Math.round(k * ha);
    if (nominal + win >= input.length) break;
    let best = nominal;
    if (k > 0) {
      const natural = prev + hs; // where the last frame would naturally continue
      const lo = Math.max(0, nominal - tol);
      const hi = Math.min(input.length - win - 1, nominal + tol);
      if (natural + corrLen < input.length && hi > lo) {
        let bestScore = -Infinity;
        for (let p = lo; p <= hi; p += 6) {
          const c = corr(natural, p, 4);
          if (c > bestScore) (bestScore = c), (best = p);
        }
        const c0 = best;
        for (let p = Math.max(lo, c0 - 6); p <= Math.min(hi, c0 + 6); p++) {
          const c = corr(natural, p, 2);
          if (c > bestScore) (bestScore = c), (best = p);
        }
      }
    }
    for (let i = 0; i < win; i++) {
      out[so + i] += input[best + i] * w[i];
      norm[so + i] += w[i];
    }
    prev = best;
  }
  const end = Math.min(outLen, Math.ceil(input.length / rate));
  for (let i = 0; i < end; i++) if (norm[i] > 1e-3) out[i] /= norm[i];
  return out.subarray(0, end);
}
