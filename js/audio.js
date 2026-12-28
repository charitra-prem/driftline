// All sound is synthesised: engine loops built from harmonics, noise beds for tyres and wind, a small sequenced soundtrack.
import { U } from './gfx.js';
import { waterUnder } from './world/water.js';
export class Sound {
  constructor() { this.on = false; this.vol = { sfx: .8, music: .35 }; }
  async start() {
    if (this.c) { this.c.resume(); return; } const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); await c.resume(); const sr = c.sampleRate;
    this.master = c.createDynamicsCompressor(); this.master.threshold.value = -14; this.master.ratio.value = 5; this.master.connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.gain.value = this.vol.music * .5; this.mus.connect(this.master);
    const loop = (buf, g0, dest) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = true; g.gain.value = g0; s.connect(g); g.connect(dest); s.start(); return { s, g }; };
    // engine: a cycle holds two crank turns; half-orders give it growl. 55 Hz crank at rate 1
    const eng = (tilt, half, seed) => { const cyc = 16, f0 = 27.5, n = Math.round(sr * cyc / f0), b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const T = []; for (let k = 1; k <= 60; k++) { const o = k / 2, main = k % 6 === 0 ? 1 : k % 3 === 0 ? .5 : k % 2 === 0 ? .22 : half; T.push([k, main * Math.pow(o, -tilt) * (.7 + .6 * rnd()), rnd() * 6.28, .012 * rnd()]); } let mx = 0; for (let i = 0; i < n; i++) { const p = i / n * cyc * 6.28318; let s = 0; for (const [k, a, h, w] of T) s += a * Math.sin(k * p + h + w * 9 * Math.sin(p / cyc * 3)); s = Math.tanh(s * 1.3); d[i] = s; mx = Math.max(mx, Math.abs(s)); } for (let i = 0; i < n; i++) d[i] /= mx; return b; };
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = .8; this.lp.connect(this.sfx); this.e1 = loop(eng(.55, .3, 7), 0, this.lp); this.e2 = loop(eng(1.1, .12, 31), 0, this.lp);
    const nb = c.createBuffer(1, sr * 3, sr), nd = nb.getChannelData(0); let b0 = 0; for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; b0 = .97 * b0 + .03 * w; nd[i] = w * .6 + b0 * 2.2; } this.nb = nb;
    const bed = (type, f, q) => { const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; fl.connect(this.sfx); const l = loop(nb, 0, fl); l.f = fl; return l; }; this.wind = bed('bandpass', 500, .5); this.skid = bed('bandpass', 1100, 3.2); this.skid2 = bed('bandpass', 1650, 9); this.dirt = bed('lowpass', 420, .7); this.rain = bed('highpass', 2600, .4); this.hiss = bed('bandpass', 4200, .6); this.on = true;
    // music kit
    this.next = c.currentTime + .1; this.step = 0; this.mlp = c.createBiquadFilter(); this.mlp.type = 'lowpass'; this.mlp.frequency.value = 3200; this.mlp.connect(this.mus);
  }
  setVol(k, v) { this.vol[k] = v; if (!this.c) return; (k === 'sfx' ? this.sfx : this.mus).gain.setTargetAtTime(k === 'sfx' ? v : v * .5, this.c.currentTime, .05); }
  car(car, live) {
    if (!this.on) return; const t = this.c.currentTime, set = (p, v, k = .04) => p.setTargetAtTime(v, t, k), r = car.rpm, g = car.throttle, q = live ? 1 : 0; const rate = .55 + r * 2.35 + (car.boost > 0 ? .1 : 0); set(this.e1.s.playbackRate, rate, .02); set(this.e2.s.playbackRate, rate * .5, .02); set(this.e1.g.gain, q * (.05 + .17 * g) * (.6 + .4 * r)); set(this.e2.g.gain, q * (.16 + .08 * (1 - g))); set(this.lp.frequency, 380 + 2600 * r * (.35 + .65 * g));
    set(this.rain.g.gain, U.uRain.value * (live ? .10 : .05), .3); set(this.hiss.g.gain, q * Math.max(U.uWet.value, waterUnder(car)) * (car.grounded && [0, 4, 5].includes(car.surf) ? Math.min(.11, car.speed * .0016) : 0)); // rain, and tyres on a wet road
    const sp = car.speed, s = q * car.slipPow * Math.min(1, sp / 20), sf = car.surf, hard = sf === 0 || sf === 4 || sf === 5; set(this.wind.g.gain, q * Math.min(.32, sp * sp * .000028)); set(this.wind.f.frequency, 300 + sp * 9); set(this.skid.g.gain, hard ? s * .16 : sf === 2 ? s * .1 : 0); set(this.skid.f.frequency, sf === 2 ? 3200 : 900 + 300 * s + sp * 3); set(this.skid2.g.gain, hard && sf !== 5 ? s * .3 : 0); set(this.skid2.f.frequency, 1300 + sp * 5 + 180 * Math.abs(car.slip)); const rough = car.grounded && !hard && sf !== 2 ? Math.min(1, sp / 45) : car.grounded && sf === 5 ? .35 * Math.min(1, sp / 45) : 0; set(this.dirt.g.gain, q * (rough * .3 + (hard ? 0 : s * .3))); set(this.dirt.f.frequency, 220 + sp * 6 + s * 700);
  }
  tone(f, d, v = .2, type = 'triangle', at = 0, dest) { if (!this.on) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + d + .02); return o; }
  noise(d, f0, f1, v, type = 'bandpass', at = 0, dest) { if (!this.on) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; fl.type = type; fl.Q.value = .9; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(fl); fl.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random() * 2, d + .05); }
  special(k) { const [a, b, t] = [[220, 880, .8], [300, 70, .7], [260, 1040, .22], [420, 420, .3]][k - 3], o = this.tone(a, t + .1, .2, k === 5 ? 'square' : 'triangle'); o?.frequency.exponentialRampToValueAtTime(b, this.c.currentTime + t); if (k === 3) this.noise(.8, 300, 2600, .3); }
  boost(k) { if (k > 2) return this.special(k); this.noise(.9, 500, k > 1 ? 5200 : 3400, .5); const o = this.tone(k > 1 ? 130 : 160, .7, .22, 'sawtooth'); o?.frequency.exponentialRampToValueAtTime(k > 1 ? 620 : 480, this.c.currentTime + .6); }
  hit(k) { this.noise(.22, 900, 120, .7 * k + .1, 'lowpass'); this.tone(70, .25, .5 * k, 'sine'); }
  land(k) { this.noise(.18, 420, 90, .55 * k, 'lowpass'); this.tone(52, .22, .45 * k, 'sine'); }
  checkpoint(good) { [0, 1, 2].forEach(i => this.tone((good ? [659, 880, 1319] : [587, 740, 880])[i], .45, .16, 'triangle', i * .07)); }
  beep(hi) { this.tone(hi ? 1175 : 587, hi ? .7 : .22, .22, 'square'); this.tone(hi ? 1760 : 880, hi ? .7 : .2, .08, 'sine'); }
  ui(k) { this.tone(k ? 740 : 520, .08, .1, 'triangle'); }
  finish(m) { const n = [523, 659, 784, 1047, 1319, 1568]; for (let i = 0; i < 3 + Math.min(3, m); i++) this.tone(n[i], .7, .16, 'triangle', i * .11); }
  music(level) { // call often; schedules a little ahead. level 0..1 opens the filter with speed
    if (!this.on || this.vol.music <= 0) { if (this.on) this.next = Math.max(this.next, this.c.currentTime); return; } const c = this.c, S = 60 / 126 / 4; this.mlp.frequency.setTargetAtTime(900 + 5200 * level, c.currentTime, .4); if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    const CH = [[45, [57, 60, 64, 71]], [41, [57, 60, 65, 72]], [48, [55, 60, 64, 71]], [43, [55, 59, 62, 69]]], hz = n => 440 * 2 ** ((n - 69) / 12);
    while (this.next < c.currentTime + .25) {
      const at = this.next - c.currentTime, i = this.step % 16, bar = (this.step >> 4) % 4, sec = (this.step >> 7) % 4, [root, ch] = CH[bar];
      if (sec > 0 && i % 4 === 0) { const o = this.tone(120, .2, .8, 'sine', at, this.mus); o.frequency.setValueAtTime(140, this.next); o.frequency.exponentialRampToValueAtTime(42, this.next + .13); }
      if (sec > 1 && i % 8 === 4) this.noise(.16, 2400, 1300, .38, 'bandpass', at, this.mus); if (i % 4 === 2) this.noise(.05, 9000, 8000, sec ? .16 : .07, 'highpass', at, this.mus); else if (sec > 1) this.noise(.025, 9000, 9000, .05, 'highpass', at, this.mus);
      if (i % 2 === 0) this.tone(hz(root + (i === 14 ? 12 : i % 8 === 6 ? 7 : 0) - 12), .2, .3, 'sawtooth', at, this.mlp); if (i === 0) for (const n of ch) this.tone(hz(n), S * 17, .055, 'sawtooth', at, this.mlp);
      if (sec !== 1 || i % 4 < 3) this.tone(hz(ch[[0, 2, 1, 3, 2, 1, 3, 2][(i + bar) % 8]] + 12 + (i % 8 === 7 ? 12 : 0)), .16, sec ? .07 : .05, 'square', at, this.mlp);
      this.step++; this.next += S;
    }
  }
}
