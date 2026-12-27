// LZO1X decompression, written for Driftline from the public description of the format (Linux kernel, Documentation/staging/lzo.rst).
export function decompress(src, size) {
  const out = new Uint8Array(size); let ip = 0, op = 0, state = 0, t;
  const more = base => { let n = 0; while (src[ip] === 0) { n += 255; ip++; if (ip >= src.length) throw new Error('compressed data ends early'); } return n + base + src[ip++]; };
  const lit = n => { if (op + n > size || ip + n > src.length) throw new Error('compressed data is damaged'); out.set(src.subarray(ip, ip + n), op); ip += n; op += n; };
  const copy = (dist, n) => { let m = op - dist; if (m < 0 || op + n > size) throw new Error('compressed data is damaged'); while (n--) out[op++] = out[m++]; };
  if (src[0] > 17) { t = src[ip++] - 17; lit(t); state = t < 4 ? t : 4; }
  for (;;) {
    if (ip >= src.length) throw new Error('compressed data ends early'); t = src[ip++]; let n, dist, tail;
    if (t < 16) {
      if (state === 0) { n = t === 0 ? more(15) + 3 : t + 3; lit(n); state = 4; continue; }
      if (state === 4) { dist = 2049 + (t >> 2) + (src[ip++] << 2); n = 3; } else { dist = 1 + (t >> 2) + (src[ip++] << 2); n = 2; }
      tail = t & 3;
    } else if (t < 32) {
      n = (t & 7) === 0 ? more(7) + 2 : (t & 7) + 2; const w = src[ip] | src[ip + 1] << 8; ip += 2; dist = 16384 + ((t & 8) << 11) + (w >> 2); if (dist === 16384) break; tail = w & 3;
    } else if (t < 64) {
      n = (t & 31) === 0 ? more(31) + 2 : (t & 31) + 2; const w = src[ip] | src[ip + 1] << 8; ip += 2; dist = 1 + (w >> 2); tail = w & 3;
    } else { dist = 1 + ((t >> 2) & 7) + (src[ip++] << 3); n = (t >> 5) + 1; tail = t & 3; }
    copy(dist, n); lit(tail); state = tail;
  }
  if (op !== size) throw new Error('compressed data has the wrong length'); return out;
}
