// What the tyres sound like in a slide, one voice per kind of road. The skid on hard roads is a recording (assets/sound, cut with tools/tyreloop.py), the rest is computed: see `loops`.
// Each loop repeats without a seam because every wave in it fits a whole number of times.
const TAU = Math.PI * 2, LEN = 3, RATE = 24000, STEP = 16; // seconds in a loop, samples a second, samples between two readings of a slow wobble

// one function for each voice, which returns its left and right side
export function loops() {
  const sr = RATE, n = sr * LEN; let seed = 90210; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const TAB = 4096, sinT = new Float32Array(TAB + 1); for (let i = 0; i <= TAB; i++) sinT[i] = Math.sin(i / TAB * TAU); const sin = turns => sinT[((turns - Math.floor(turns)) * TAB) | 0];
  const scale = (d, rms) => { let e = 0; for (const x of d) e += x * x; const k = rms / Math.sqrt(e / d.length); for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * k)); return d; };
  // slow and fast wobble that comes round again at the end of the loop: [times per loop, depth, phase]
  const wobble = list => list.map(([lo, hi, a]) => [Math.round((lo + (hi - lo) * rnd()) * LEN), a, rnd()]);
  const sum = (list, k, slow) => { let a = 0; for (const [f, d, h] of list) a += (slow ? d / (TAU * f) : d) * sin(f * k * STEP / n + h); return a; };
  // one tyre gripping and letting go hundreds of times a second: a buzzing note that never quite holds its pitch
  const tyre = (out, hz, level) => {
    const turns = Math.round(hz * LEN), fm = wobble([[.4, .9, .030], [1.2, 2.6, .022], [6, 10, .009], [17, 29, .006], [43, 71, .005]]), am = wobble([[.4, 1.1, .34], [2, 5, .2], [27, 39, .16], [61, 83, .14]]);
    for (let k = 0, p0 = sum(fm, 0, true), a0 = 1 + sum(am, 0); k * STEP < n; k++) {
      const p1 = sum(fm, k + 1, true), a1 = 1 + sum(am, k + 1);
      for (let j = 0; j < STEP; j++) { const i = k * STEP + j, f = j / STEP, p = turns * (i / n + p0 + (p1 - p0) * f), a = Math.max(.1, a0 + (a1 - a0) * f); out[i] += level * a * (sin(p) + .52 * sin(2 * p + .13) + .34 * sin(3 * p + .31) + .15 * sin(4 * p + .52) + .09 * sin(5 * p + .7)); }
      p0 = p1; a0 = a1;
    }
  };
  // noise between two pitches; it runs in for a moment first and that tail is folded over the start, so the loop has no click
  const hiss = (lo, hi) => {
    const x = Math.round(sr * .05), d = new Float32Array(n + x), a = 1 - Math.exp(-TAU * hi / sr), b = 1 - Math.exp(-TAU * lo / sr); let l = 0, l2 = 0, h = 0;
    for (let i = 0; i < d.length; i++) { l += a * (rnd() * 2 - 1 - l); l2 += a * (l - l2); h += b * (l2 - h); d[i] = l2 - h; } const o = d.slice(0, n); for (let i = 0; i < x; i++) { const f = i / x; o[i] = d[i] * Math.sqrt(f) + d[n + i] * Math.sqrt(1 - f); } return o;
  };
  // short knocks and stones: each one rings for a moment, and one that starts near the end rings on at the start
  const ring = (out, at, hz, secs, v) => { const m = Math.min(n, sr * secs * 5 | 0), k = Math.exp(-1 / (sr * secs)); let e = v; for (let i = 0; i < m; i++, e *= k) out[(at + i) % n] += e * Math.min(1, i / 12) * sin(hz * i / sr); };
  const two = f => [f(0), f(1)]; // left and right differ, which makes the sound wide
  return {
    scrub: () => two(() => { const d = hiss(160, 1500), am = wobble([[1, 3, .2], [9, 15, .22], [23, 37, .22]]); for (let i = 0, a = 1; i < n; i++) { if (i % STEP === 0) a = 1 + sum(am, i / STEP); d[i] *= a; } return scale(d, .2); }),
    gravel: () => two(() => { const d = scale(hiss(250, 2400), .09); for (let k = 0; k < 170 * LEN; k++) { const big = rnd() ** 3; ring(d, rnd() * n | 0, 3600 - 2900 * big + 900 * rnd(), .0012 + .005 * big, .12 + .5 * big); } return scale(d, .2); }),
    ice: () => two(s => { const d = scale(hiss(2600, 8000), .13); for (const f of s ? [2310, 3470] : [2190, 3620]) { const e = new Float32Array(n); tyre(e, f, 1); scale(e, .035); for (let i = 0; i < n; i++) d[i] += e[i]; } for (let k = 0; k < 40 * LEN; k++) ring(d, rnd() * n | 0, 3000 + 3500 * rnd(), .004, .22 * rnd()); return scale(d, .17); }),
    planks: () => two(() => { const d = new Float32Array(n), N = 16 * LEN; for (let k = 0; k < N; k++) { const at = ((k + .14 * rnd()) / N * n) | 0, v = .6 + .4 * rnd(); ring(d, at, 150 + 45 * rnd(), .022, v); ring(d, at, 410 + 130 * rnd(), .009, .5 * v); } return scale(d, .2); }),
  };
}

// How loud each voice is on each road (numbers as in SURF in track.js, 6 is the ground beside it), and how high the skid is.
const ROAD = [
  { skid: 1, pitch: 1 }, // tarmac
  { gravel: 1, scrub: .6, pitch: 1 }, // dirt
  { ice: 1, scrub: .12, pitch: 1 }, // ice
  { gravel: .3, scrub: .95, pitch: 1 }, // grass
  { skid: .9, pitch: 1.06 }, // neon
  { skid: .6, scrub: .3, planks: .7, pitch: .86 }, // wood
  { gravel: .7, scrub: .8, pitch: 1 }, // beside the road
];
const LOOP = { skid: 7 }; // seconds in each recording before it repeats
const LOUD = { skid: .85, scrub: .5, gravel: .62, ice: .62, planks: .5 };

export class Tyres {
  constructor(c, dest) {
    this.c = c; this.v = {}; this.was = false; this.at = -9; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 3000; this.lp.Q.value = .4; this.lp.connect(dest);
    this.ready = Promise.all([this.load('skid', this.lp), (async () => { const made = loops(); for (const k in made) { await new Promise(f => setTimeout(f, 30)); this.add(k, made[k](), dest); } })()]); // one at a time, so that no picture has to wait for all of them
  }
  async load(k, dest) {
    try { const b = await this.c.decodeAudioData(await (await fetch(new URL(`../assets/sound/${k}.mp3`, import.meta.url))).arrayBuffer()); this.start(k, b, dest, .2, window.skidSeconds || LOOP[k]); } catch (e) { console.warn('no sound for', k, e); }
  }
  add(k, sides, dest) { const b = this.c.createBuffer(2, sides[0].length, RATE); sides.forEach((d, i) => b.copyToChannel(d, i)); this.start(k, b, dest); }
  start(k, b, dest, from = 0, secs = 0) {
    const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.loop = true; if (secs) { s.loopStart = from; s.loopEnd = from + secs; } g.gain.value = 0; s.connect(g); g.connect(dest); s.start(0, from); this.v[k] = { s, g };
  }
  // once per picture. q: 1 while driving, 0 when silent; wet: 0..1, water on the road
  play(car, q, wet) {
    const t = this.c.currentTime, sp = car.speed, ab = Math.abs(car.slip), sliding = !!car.grounded && !car.flipped && (car.drift || ab > .15) && sp > 5, R = ROAD[car.surf] || ROAD[0];
    if (sliding && !this.was && t - this.at > .35) this.at = t; this.was = sliding; // the bite when a slide starts: a touch higher and louder, then it settles
    const bite = sliding ? Math.exp(-(t - this.at) / .13) : 0, s = q * (car.grounded ? car.slipPow : 0) * Math.min(1, sp / 14), much = s * (sliding ? 1 + .3 * bite : .55); // braking in a straight line, or leaning on the tyres, is quieter
    const rate = { skid: R.pitch * (.92 + Math.min(.08, sp * .001) + .09 * Math.min(1, ab / .9) + .04 * bite), scrub: .7 + Math.min(.7, sp / 110), gravel: .75 + Math.min(.6, sp / 120), ice: .85 + Math.min(.3, sp / 250) + .1 * Math.min(1, ab), planks: Math.max(.35, Math.min(1.7, sp / 38)) };
    for (const k in this.v) { const v = this.v[k]; let g = (R[k] || 0) * LOUD[k] * much; if (k === 'skid') g *= (1 - .6 * wet) * (car.flipped ? 0 : 1); v.g.gain.setTargetAtTime(g, t, g > v.last ? .025 : .07); v.last = g; v.s.playbackRate.setTargetAtTime(rate[k], t, .04); }
    this.lp.frequency.setTargetAtTime(2200 + 5000 * Math.min(1, much), t, .05); // a harder slide is brighter
  }
}
