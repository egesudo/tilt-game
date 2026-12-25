// Radiance .hdr (RGBE) decoder for the asset build: header, flat and run-length scanlines.
// Values follow three's RGBELoader: channel = mantissa · 2^(exponent − 136).

/** @param {Uint8Array} buf @returns {{ width: number, height: number, data: Float32Array }} */
export function decodeRGBE(buf) {
  let pos = 0;
  const line = () => {
    let s = '';
    while (pos < buf.length && buf[pos] !== 10) s += String.fromCharCode(buf[pos++]);
    pos++;
    return s;
  };
  if (!line().startsWith('#?')) throw new Error('not a Radiance file');
  let l;
  while ((l = line()) !== '') if (l.startsWith('FORMAT=') && l !== 'FORMAT=32-bit_rle_rgbe') throw new Error(l);
  const m = /^-Y (\d+) \+X (\d+)$/.exec(line());
  if (!m) throw new Error('unsupported orientation');
  const height = +m[1];
  const width = +m[2];
  const data = new Float32Array(width * height * 3);
  const row = new Uint8Array(width * 4);
  for (let y = 0; y < height; y++) {
    const rle = width >= 8 && width < 32768 && buf[pos] === 2 && buf[pos + 1] === 2 && ((buf[pos + 2] << 8) | buf[pos + 3]) === width;
    if (!rle) {
      row.set(buf.subarray(pos, pos + width * 4));
      pos += width * 4;
    } else {
      pos += 4;
      for (let c = 0; c < 4; c++) {
        for (let x = 0; x < width; ) {
          let n = buf[pos++];
          if (n > 128) {
            n -= 128;
            const v = buf[pos++];
            for (let k = 0; k < n; k++) row[(x++) * 4 + c] = v;
          } else {
            for (let k = 0; k < n; k++) row[(x++) * 4 + c] = buf[pos++];
          }
        }
      }
    }
    for (let x = 0, o = y * width * 3; x < width; x++, o += 3) {
      const e = row[x * 4 + 3];
      const f = e === 0 ? 0 : 2 ** (e - 136);
      data[o] = row[x * 4] * f;
      data[o + 1] = row[x * 4 + 1] * f;
      data[o + 2] = row[x * 4 + 2] * f;
    }
  }
  return { width, height, data };
}
