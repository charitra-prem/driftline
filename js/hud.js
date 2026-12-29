// Everything drawn on top of the picture: one glyph atlas, one draw call, a 1920x1080 page.
import { THREE } from './gfx.js';
import { PAINTS } from './paints.js';
const seg = globalThis.Intl?.Segmenter && new Intl.Segmenter(), split = new Map(), parts = t => { if (/^[\x20-\x7e]*$/.test(t)) return t; let p = split.get(t); if (!p) { if (split.size > 200) split.clear(); split.set(t, p = seg ? [...seg.segment(t)].map(s => s.segment) : [...t]); } return p; }; // whole letters, also where one is made of several characters
const CW = 1920, CH = 1080, SZ = 104;
export class Hud {
  constructor(w = 1920) {
    const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d', { willReadFrequently: false }); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; this.gl = [{}, {}]; let px = 8, py = 8; const chars = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
    const draw = this.glyph = (k, ch) => { x.font = fonts[k]; const adv = x.measureText(ch).width, pad = 14, wd = Math.ceil(adv + pad * 2), ht = 132; if (px + wd > 2040) { px = 8; py += ht + 6; } if (py + ht > 2040) return this.gl[k][ch] = this.gl[k]['?']; x.fillText(ch, px + pad, py + 100); const g = this.gl[k][ch] = { u0: px / 2048, v0: 1 - (py + ht) / 2048, u1: (px + wd) / 2048, v1: 1 - py / 2048, w: wd, h: ht, pad, adv }; px += wd + 6; if (this.tex) this.tex.needsUpdate = true; return g; };
    const fonts = [`italic 800 ${SZ}px "Barlow Condensed", "Arial Narrow", sans-serif`, `600 ${SZ}px "Barlow Condensed", "Arial Narrow", sans-serif`]; fonts.forEach((_, k) => { for (const ch of chars) draw(k, ch); }); // letters outside ASCII, in players' names, are added when they are first drawn
    const t = this.tex = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const M = 2200; this.M = M;
    this.p = new Float32Array(M * 8); this.uv = new Float32Array(M * 16); this.col = new Float32Array(M * 16); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aU', new THREE.BufferAttribute(this.uv, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); const ix = new Uint16Array(M * 6); for (let i = 0; i < M; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    // pictures (track cards and the controller sheet) live in a second sheet: 16 places of 480x270 and one of 1600x900
    const pc = this.pc = document.createElement('canvas'); pc.width = pc.height = 2048; this.px = pc.getContext('2d'); this.px.imageSmoothingQuality = 'high'; this.pt = new THREE.CanvasTexture(pc); this.pt.generateMipmaps = true; this.pt.minFilter = THREE.LinearMipmapLinearFilter; this.pt.anisotropy = 4; this.pics = new Map(); this.clock = 0; this.dirty = false; this.ox = 0; this.k = 1; this.wide = 1; this.tall = 1; // wide, tall: how much wider or taller than 16:9 the picture ends up on the screen
    // aU: glyph -> (u,v,-1,0). box -> (local px x,y, radius+1, halfW packed) with half size recovered from varyings
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, pics: { value: this.pt }, wide: { value: 1 }, tall: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'uniform float wide,tall;attribute vec4 aU,aC;varying vec4 vU,vC;void main(){vU=aU;vC=aC;gl_Position=vec4(position.xy/vec2(960.,-540.)+vec2(-1.,1.),0.,1.);gl_Position.x/=wide;gl_Position.y/=tall;}', fragmentShader: 'precision highp float;varying vec4 vU,vC;uniform sampler2D t,pics;void main(){float a;vec3 k=vC.rgb;if(vU.z<-1.5){vec2 h=vec2(floor(vU.w),fract(vU.w)*4096.);float r=-vU.z-2.;vec2 q=abs(vU.xy)-h+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;a=clamp(.5-d/max(fwidth(d),.001),0.,1.);k=texture2D(pics,vec2(vC.r,vC.g)+(vU.xy/h*.5+.5)*vec2(vC.b,vC.b*.5625)).rgb;}else if(vU.z<0.){a=texture2D(t,vU.xy,-.6).a;a=smoothstep(.06,.94,a);}else{vec2 h=vec2(floor(vU.w),fract(vU.w)*4096.);float r=vU.z;vec2 q=abs(vU.xy)-h+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;a=clamp(.5-d/max(fwidth(d),.001),0.,1.);}gl_FragColor=vec4(k,vC.a*a);}' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.n = 0; void w;
  }
  begin() { this.n = 0; this.ox = 0; this.k = 1; }
  q(P, UV, c, a) { const n = this.n++; if (n >= this.M) { this.n = this.M; return; } const E = CW / 2 * (this.wide - 1), F = CH / 2 * (this.tall - 1); for (let i = 0; i < 4; i++) { const x = P[i][0]; this.p[n * 8 + i * 2] = (x === 0 ? -E : x === CW ? CW + E : x) + this.ox; const y = P[i][1]; this.p[n * 8 + i * 2 + 1] = y === 0 ? -F : y === CH ? CH + F : y; for (let k = 0; k < 4; k++) this.uv[n * 16 + i * 4 + k] = UV[i][k]; this.col.set([c[0], c[1], c[2], (a.length ? a[i] : a) * this.k], n * 16 + i * 4); } }
  // skew leans the right side forward, like the lettering
  rect(x, y, w, h, c, a = 1, r = 0, skew = 0) { const hw = w / 2, hh = h / 2, W = Math.floor(hw) + Math.min(.9998, hh / 4096), s = skew * h; const f = Math.floor(hw); this.q([[x + s, y], [x + w + s, y], [x + w, y + h], [x, y + h]], [[-f, hh, r, W], [f, hh, r, W], [f, -hh, r, W], [-f, -hh, r, W]], c, a); }
  fade(x, y, w, h, c, a0, a1, down) { const f = Math.floor(w / 2), hh = h / 2, W = f + hh / 4096; this.q([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], [[-f, hh, 0, W], [f, hh, 0, W], [f, -hh, 0, W], [-f, -hh, 0, W]], c, down ? [a0, a0, a1, a1] : [a0, a1, a1, a0]); }
  // a picture by name; `find` (set by the game) says where it is kept. Returns false while it is still on its way.
  picture(key, x, y, w, h, { r = 14, a = 1 } = {}) {
    let p = this.pics.get(key); if (!p) { const src = this.find?.(key); if (!src) return false; p = this.pics.get(key) || {}; this.pics.set(key, p); this.fetch(key, p, src); } p.used = ++this.clock; if (!p.on) return false;
    const f = Math.floor(w / 2), hh = h / 2, W = f + Math.min(.9998, hh / 4096), z = -2 - r; this.q([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], [[-f, hh, z, W], [f, hh, z, W], [f, -hh, z, W], [-f, -hh, z, W]], [p.x / 2048, 1 - (p.y + p.h) / 2048, p.w / 2048], a); return true;
  }
  fetch(key, p, src) {
    const im = new Image(); im.onload = () => {
      if (this.pics.get(key) !== p) return;
      if (key === 'controls') Object.assign(p, { x: 0, y: 1100, w: 1600, h: 900 }); else {
        const taken = new Set([...this.pics.values()].filter(q => q.n != null).map(q => q.n)); let n = 0; while (taken.has(n)) n++; if (n > 15) { const [k, old] = [...this.pics].filter(([, q]) => q.n != null).sort((a, b) => a[1].used - b[1].used)[0]; n = old.n; this.pics.delete(k); }
        Object.assign(p, { n, x: (n % 4) * 490 + 2, y: (n >> 2) * 274 + 2, w: 480, h: 270 });
      } this.px.drawImage(im, p.x, p.y, p.w, p.h); p.on = true; this.dirty = true;
    }; im.onerror = () => { p.gone = true; }; im.src = src;
  }
  forget(key) { this.pics.delete(key); }
  width(t, s, f = 1, track = 0) { let w = 0; for (const ch of parts(t)) w += (this.gl[f][ch] || this.glyph(f, ch)).adv * s / SZ + track; return w; }
  text(t, x, y, s, { f = 1, c = [1, 1, 1], a = 1, al = 'l', mono = 0, track = 0, sh = .45 } = {}) { // y = baseline
    const k = s / SZ, G = this.gl[f], cell = mono ? G['0'].adv * k : 0, wd = ch => mono && ch >= '0' && ch <= '9' ? cell : (G[ch] || this.glyph(f, ch)).adv * k + track; let W = 0; t = parts(t); for (const ch of t) W += wd(ch); if (al === 'r') x -= W; else if (al === 'c') x -= W / 2;
    for (const pass of sh ? [1, 0] : [0]) { let cx = x + pass * Math.max(1.5, s * .035), cy = y + pass * Math.max(1.5, s * .035); for (const ch of t) { const g = G[ch], w = wd(ch), o = mono && ch >= '0' && ch <= '9' ? (cell - g.adv * k) / 2 : 0; if (ch !== ' ') { const x0 = cx + o - g.pad * k, y0 = cy - 100 * k, x1 = x0 + g.w * k, y1 = y0 + g.h * k; this.q([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [[g.u0, g.v1, -1, 0], [g.u1, g.v1, -1, 0], [g.u1, g.v0, -1, 0], [g.u0, g.v0, -1, 0]], pass ? [0, .01, .03] : c, pass ? a * sh : a); } cx += w; } } return W;
  }
  draw(r, target) { this.mesh.material.uniforms.wide.value = this.wide; this.mesh.material.uniforms.tall.value = this.tall; if (this.dirty) { this.dirty = false; this.pt.needsUpdate = true; } const g = this.geo, n = this.n; g.setDrawRange(0, n * 6); for (const [k, s] of [['position', 8], ['aU', 16], ['aC', 16]]) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } r.setRenderTarget(target); r.render(this.scene, this.cam); }
}
export const fmt = (t, sign) => { const s = t < 0 ? '-' : sign ? '+' : ''; t = Math.round(Math.abs(t) * 1000); const m = (t / 60000) | 0, a = ((t / 1000) | 0) % 60, ms = t % 1000; return s + (m || !sign ? m + ':' + String(a).padStart(2, '0') : a) + '.' + String(ms).padStart(3, '0'); };
export const gap = t => fmt(Math.abs(t), 1).slice(1); // a difference without a sign: 0.312
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); // display colours, no conversion
export const PAL = { ink: hx('#070b14'), white: [1, 1, 1], dim: hx('#b6c3d6'), hot: hx('#ff5a2b'), cool: hx('#2fd0ff'), good: hx('#39e08a'), bad: hx('#ff4a5a'), yel: hx('#ffc928') };
export const MEDAL = [['Author', hx('#35e08c')], ['Gold', hx('#ffc928')], ['Silver', hx('#d3dde8')], ['Bronze', hx('#e08a4a')], ['', hx('#5b6678')]];

export function raceHud(h, g, touch) { // touch: the pedals sit in the corner, so the speed moves to the middle
  const { car } = g, P = PAL, kmh = Math.round(car.speed * 3.6), a = g.hudA ?? 1;
  // speed block
  if (touch) h.ox = -726;
  h.rect(1500, 888, 372, 128, P.ink, .62 * a, 4, .0); h.text(String(kmh), 1752, 988, 124, { f: 0, al: 'r', mono: 1, a }); h.text('km/h', 1772, 988, 38, { c: P.dim, a }); h.text(car.vf < -1 ? 'R' : String(car.gear), 1772, 946, 46, { f: 0, c: P.yel, a });
  const seg = 24, rp = Math.min(1, Math.max(0, (car.rpm - .15) / .85)); for (let i = 0; i < seg; i++) { const on = i / seg < rp, c = i > 20 ? P.bad : i > 16 ? P.yel : P.cool; h.rect(1516 + i * 14.4, 1000, 10.5, 9, on ? c : P.white, (on ? 1 : .16) * a, 2); }
  if (car.boost > 0) h.text(car.boostK > 1 ? 'SUPER TURBO' : 'TURBO', 1868, 872, 44, { f: 0, al: 'r', c: car.boostK > 1 ? P.hot : P.yel, a: Math.min(1, car.boost * 3) * a });
  if (car.fx) { const [name, c] = [['REACTOR', '#c48bff'], ['ENGINE OFF', '#c9d3de'], ['SPRINGBOARD', '#4de08a'], ['CRUISE', '#5fb8ff']][car.fx - 3]; h.text(name, 1868, 872, 44, { f: 0, al: 'r', c: hx(c), a: Math.min(1, car.fxT * 4) * a }); }
  h.ox = 0;
  // clock
  h.rect(792, 34, 336, 84, P.ink, .62 * a, 4); h.text(fmt(Math.max(0, g.time)), 960, 99, 74, { f: 0, al: 'c', mono: 1, a });
  if (g.split && g.splitT > 0) { const k = Math.min(1, g.splitT * 2) * a, d = g.split.d, has = d !== null; const c = !has ? P.cool : d <= 0 ? P.good : P.bad; h.rect(824, 128, 272, 58, c, .92 * k, 3); h.text(has ? fmt(d, 1) : fmt(g.split.t), 960, 172, 46, { f: 0, al: 'c', c: P.ink, sh: 0, a: k, mono: 1 }); h.text(g.split.n, 960, 216, 32, { al: 'c', a: k }); if (g.split.f) { const { n, d } = g.split.f, w1 = h.width(n + '  ', 34), w2 = h.width(fmt(d, 1), 34), x = 960 - (w1 + w2) / 2; h.text(n, x, 254, 34, { a: k }); h.text(fmt(d, 1), x + w1, 254, 34, { c: d <= 0 ? P.good : P.bad, a: k }); } }
  // best and target when racing alone, else the list of friends takes its place
  if (!g.standing) { h.rect(44, 34, 330, g.best ? 104 : 62, P.ink, .5 * a, 4); const nm = g.target; h.rect(62, 53, 24, 24, MEDAL[nm][1], a, 12); h.text(nm < 4 ? MEDAL[nm][0] : 'Track beaten', 98, 78, 36, { c: P.dim, a }); if (nm < 4) h.text(fmt(g.def.medals[nm]), 356, 78, 38, { al: 'r', mono: 1, a }); if (g.best) { h.text('Best', 98, 122, 36, { c: P.dim, a }); h.text(fmt(g.best), 356, 122, 38, { al: 'r', mono: 1, a }); } }
  if (g.standing) standing(h, g.standing, 44, 34, touch ? 6 : 8, a, touch ? 1.32 : 1); // larger on a phone
  // progress
  const x0 = 560, w = 800, pr = g.progress; h.rect(x0, 1036, w, 8, P.white, .22 * a, 4); h.rect(x0, 1036, Math.max(8, w * pr), 8, P.hot, a, 4); g.cpFrac.forEach((f, i) => h.rect(x0 + w * f - 5, 1031, 10, 18, i < g.cpDone ? P.good : P.white, (i < g.cpDone ? 1 : .55) * a, 4)); if (g.ghostProg != null) h.rect(x0 + w * g.ghostProg - 5, 1030, 10, 20, P.cool, .9 * a, 5); for (const m of g.marks || []) h.rect(x0 + w * m.at - 6, 1028, 12, 24, paintOf(m.car), a, 4); h.rect(x0 + w * pr - 9, 1031, 18, 18, P.white, a, 9);
  if (g.hint) { const t = g.hint, wd = h.width(t, 42) + 64; h.rect(960 - wd / 2, 262, wd, 66, P.ink, .72 * a, 4); h.text(t, 960, 309, 42, { al: 'c', a }); }
  if (g.count != null) { const n = Math.ceil(g.count), f = 1 - (g.count - Math.floor(g.count)), s = 300 * (1 + .25 * (1 - Math.min(1, f * 4))); if (n > 0) h.text(String(n), 960, 560, s, { f: 0, al: 'c', c: P.white, a: Math.min(1, 3 - f * 3) }); }
  if (g.goT > 0) h.text('GO!', 960, 560, 320, { f: 0, al: 'c', c: P.good, a: Math.min(1, g.goT * 2) });
}
const AHEAD = hx('#ff9b90'), rgb = {}, paintOf = c => rgb[c] ??= hx(PAINTS[c]?.[2] || '#b6c3d6');
// a text that is too long for its place ends in dots
export const cut = (h, t, s, w) => { if (h.width(t, s) <= w) return t; let u = parts(t); u = [...u]; while (u.length > 1 && h.width(u.join('') + '...', s) > w) u.pop(); return u.join('') + '...'; };
// Where everyone stands, on the left during a race: place, colour, name and the gap to you. With many friends: the lines around yours
function standing(h, L, x, y, most, a, k) {
  const P = PAL, W = 440 * k, H = 50 * k, s = 36 * k, sv = 32 * k, me = L.findIndex(r => r.me), first = Math.max(0, Math.min(L.length - most, me - (most >> 1)));
  L.slice(first, first + most).forEach((r, i) => {
    const Y = y + i * H, b = Y + 35 * k; h.rect(x, Y, W, H - 4, r.me ? P.hot : P.ink, (r.me ? .85 : .5) * a, 3); if (r.n) h.text(String(r.n), x + 28 * k, b, s, { f: 0, al: 'c', a, sh: 0 }); h.rect(x + 51 * k, Y + 6, 20 * k, H - 16, P.ink, .7 * a, 4); h.rect(x + 54 * k, Y + 9, 14 * k, H - 22, paintOf(r.car), a, 3);
    const g = r.gap, v = r.me ? r.t != null ? 'Best ' + fmt(r.t) : '' : g != null ? `${gap(g).slice(0, -2)} ${g >= 0 ? 'ahead' : 'behind'}` : r.t != null ? fmt(r.t) : 'No time yet', w = v ? h.width(v, sv) : 0; h.text(cut(h, r.name, s, W - 82 * k - w - 28), x + 80 * k, b, s, { a, sh: 0 });
    if (v) h.text(v, x + W - 14, b - 1, sv, { al: 'r', mono: r.t != null ? 1 : 0, c: r.me ? P.white : g == null ? P.dim : g >= 0 ? AHEAD : P.good, a, sh: 0 });
  });
}
export function panel(h, x, y, w, ht) { h.rect(x, y, w, ht, PAL.ink, .86, 6); }

// ---- things a pointer can press: the last one drawn at a spot wins ----
let hits = [];
export const clearMenu = () => { hits = []; };
export const addHit = (x, y, w, h, does) => { hits.push({ x, y, w, h, ...does }); };
export const hitAt = (x, y) => hits.findLast(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) || null;

// rows: { label, value, bar (0..1), adj, go, info }. A row with adj changes left and right, one with info can't be chosen.
export function menu(h, items, sel, x, y, w, { step = 74, s = 44, first = 0 } = {}) {
  const H = step - 10, base = y + H / 2 + s * .34;
  items.forEach((it, i) => {
    const on = i === sel, Y = i * step, X = x + (on ? 10 : 0), c = on ? PAL.white : it.info ? PAL.dim : PAL.white, r = X + w - 24; if (!it.info) addHit(x, y + Y, w + 10, H, { i: i + first });
    h.rect(X, y + Y, w, H, on ? PAL.hot : it.info ? PAL.white : PAL.ink, on ? 1 : it.info ? .05 : .5, 3); h.text(it.label, X + 28, base + Y, s, { f: on ? 0 : 1, c, sh: on ? .3 : 0 });
    if (it.adj) {
      const wide = 390, L = r - wide; for (const [d, bx] of [[-1, L], [1, r - 40]]) { h.text(d < 0 ? '<' : '>', bx + 20, base + Y, s, { f: 0, al: 'c', a: on ? 1 : .45, sh: 0 }); addHit(bx - 14, y + Y, 68, H, { i: i + first, d }); }
      if (it.bar != null) { const bx = L + 62, bw = 150, my = y + Y + H / 2; h.rect(bx, my - 5, bw, 10, PAL.white, .28, 5); if (it.bar > .01) h.rect(bx, my - 5, Math.max(10, bw * it.bar), 10, on ? PAL.white : PAL.hot, 1, 5); h.text(it.value, r - 56, base + Y, s * .86, { al: 'r', sh: 0 }); }
      else h.text(it.value, L + wide / 2, base + Y, Math.min(s * .9, s * .9 * (wide - 96) / h.width(it.value, s * .9)), { al: 'c', sh: 0 });
    } else if (it.value != null) h.text(it.value, r, base + Y, s * .9, { al: 'r', a: on ? 1 : .8, sh: 0 });
  });
}
