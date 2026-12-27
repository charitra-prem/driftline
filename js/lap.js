// A recorded lap, for the game and for the score server: packing it small, and checking that it is a real one.
// `d` is a flat list, 7 numbers for each 1/20 second: position x y z in metres (2 decimals) and rotation x y z w (4 decimals), as `snap` in app/ghosts.js writes it.
export const RATE = 20, LONGEST = 20 * 60; // samples per second, seconds
const SCALE = [100, 100, 100, 1e4, 1e4, 1e4, 1e4], FORMAT = 1;

// Each number is stored as the difference from where a straight line through the two before it would be. That is nearly always one byte.
export function pack(d) {
  const n = d.length / 7, out = [FORMAT], put = v => { v = v < 0 ? -v * 2 - 1 : v * 2; while (v > 127) { out.push(v % 128 + 128); v = Math.floor(v / 128); } out.push(v); }; put(n);
  const a = new Array(7).fill(0), b = new Array(7).fill(0);
  for (let i = 0; i < d.length; i++) { const j = i % 7, v = Math.round(d[i] * SCALE[j]); put(v - (2 * a[j] - b[j])); b[j] = a[j]; a[j] = v; }
  return Uint8Array.from(out);
}
export function unpack(bytes) {
  let at = 1; if (bytes[0] !== FORMAT) throw new Error('unknown lap format');
  const get = () => { let v = 0, k = 1, c; do { if (at >= bytes.length || k > 2 ** 42) throw new Error('broken lap'); c = bytes[at++]; v += (c & 127) * k; k *= 128; } while (c > 127); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const n = get(); if (!(n > 1 && n <= LONGEST * RATE + 1)) throw new Error('broken lap'); const d = new Array(n * 7), a = new Array(7).fill(0), b = new Array(7).fill(0);
  for (let i = 0; i < d.length; i++) { const j = i % 7, v = get() + 2 * a[j] - b[j]; b[j] = a[j]; a[j] = v; d[i] = v / SCALE[j]; }
  if (at !== bytes.length) throw new Error('broken lap'); return d;
}

const FASTEST = 230; // m/s, above anything the car can do
// Why a lap can't count, or null when it is fine. `gates` comes from boards.js: start, checkpoints, finish. `t` and `s` (the time at each gate) are in seconds.
// It stops skipped checkpoints, teleports and made-up times. It is not proof against someone who writes a program to cheat.
export function wrong({ t, s, d }, gates) {
  if (!(t > 0 && t <= LONGEST)) return 'the time is out of range';
  if (!Array.isArray(s) || s.length !== gates.length - 1 || s.some((x, i) => !Number.isFinite(x) || x <= (i ? s[i - 1] : 0)) || Math.abs(s.at(-1) - t) > .001) return 'the checkpoint times do not add up';
  const n = d.length / 7; if (!Number.isInteger(n) || n < 2 || Math.abs(n - t * RATE) > 1.5) return 'the recording and the time do not match';
  const pos = i => [d[i * 7], d[i * 7 + 1], d[i * 7 + 2]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  if (far(pos(0), gates[0].p) > 6) return 'it does not begin at the start';
  let passed = 0; // the car may jump back to the last gate it passed, and nowhere else
  for (let i = 1; i < n; i++) { while (passed < s.length && s[passed] <= i / RATE) passed++; if (far(pos(i), pos(i - 1)) > FASTEST / RATE && far(pos(i), gates[passed].p) > gates[passed].half + 20) return `the car jumps at ${(i / RATE).toFixed(1)} s`; }
  for (let k = 0; k < s.length; k++) { // where was the car when it passed gate k?
    const f = s[k] * RATE, i = Math.min(n - 2, Math.floor(f)), g = gates[k + 1], a = pos(i), b = pos(i + 1), w = f - i, x = [0, 1, 2].map(q => a[q] + (b[q] - a[q]) * w - g.p[q]);
    const dot = v => x[0] * v[0] + x[1] * v[1] + x[2] * v[2], along = dot(g.f), side = dot(g.r); if (along < -4 || along > 10 || Math.abs(side) > g.half + 2 || x[1] < -6 || x[1] > g.top + 2) return k === s.length - 1 ? 'it does not end at the finish' : `checkpoint ${k + 1} is missed`;
  }
  return null;
}
