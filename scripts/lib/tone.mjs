// Fits a per-channel tone curve that maps HDR values onto a reference 8-bit image of the same view
// (Poly Haven's own tonemapped JPG), so a sharper crop from the HDR keeps today's look.

const BINS = 256;

/**
 * @param {Float32Array} hdr linear RGB, interleaved
 * @param {Uint8Array} ref 8-bit RGB of the same pixels, interleaved
 * @returns {(x: number, c: number) => number} a monotonic curve, 0..255
 */
export function fitToneCurve(hdr, ref, channels = 3) {
  const curves = [];
  for (let c = 0; c < channels; c++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = c; i < hdr.length; i += channels) {
      const x = hdr[i];
      if (x > 0) {
        const l = Math.log2(x);
        if (l < lo) lo = l;
        if (l > hi) hi = l;
      }
    }
    if (!(hi > lo)) hi = lo + 1;
    const hist = new Uint32Array(BINS * 256);
    const count = new Uint32Array(BINS);
    for (let i = c; i < hdr.length; i += channels) {
      const x = hdr[i];
      if (!(x > 0)) continue;
      const b = Math.min(BINS - 1, Math.floor(((Math.log2(x) - lo) / (hi - lo)) * BINS));
      hist[b * 256 + ref[i]]++;
      count[b]++;
    }
    // The median of the reference in each bin; empty bins borrow from their neighbours.
    const med = new Float64Array(BINS).fill(NaN);
    for (let b = 0; b < BINS; b++) {
      if (!count[b]) continue;
      let acc = 0;
      for (let v = 0; v < 256; v++) {
        acc += hist[b * 256 + v];
        if (acc * 2 >= count[b]) {
          med[b] = v;
          break;
        }
      }
    }
    const known = [...med.keys()].filter((b) => !Number.isNaN(med[b]));
    for (let b = 0; b < BINS; b++) {
      if (!Number.isNaN(med[b])) continue;
      const after = known.find((k) => k > b);
      const before = known.filter((k) => k < b).pop();
      if (before === undefined) med[b] = med[after];
      else if (after === undefined) med[b] = med[before];
      else med[b] = med[before] + ((med[after] - med[before]) * (b - before)) / (after - before);
    }
    // Pool adjacent violators so the curve never goes down.
    const blocks = [];
    for (let b = 0; b < BINS; b++) {
      blocks.push({ sum: med[b], n: 1 });
      while (blocks.length > 1 && blocks[blocks.length - 2].sum / blocks[blocks.length - 2].n > blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n) {
        const t = blocks.pop();
        blocks[blocks.length - 1].sum += t.sum;
        blocks[blocks.length - 1].n += t.n;
      }
    }
    const mono = [];
    for (const bl of blocks) for (let k = 0; k < bl.n; k++) mono.push(bl.sum / bl.n);
    curves.push({ lo, hi, mono });
  }
  return (x, c) => {
    const { lo, hi, mono } = curves[c];
    if (!(x > 0)) return mono[0];
    const t = ((Math.log2(x) - lo) / (hi - lo)) * BINS - 0.5; // bin centres
    if (t <= 0) return mono[0];
    if (t >= BINS - 1) return mono[BINS - 1];
    const i = Math.floor(t);
    return mono[i] + (mono[i + 1] - mono[i]) * (t - i);
  };
}
