// Everything drawn on top of the picture: one glyph atlas, one draw call, a 1920x1080 page.
import { THREE } from './gfx.js';
const CW = 1920, CH = 1080, SZ = 104;
export class Hud {
  constructor(w = 1920) {
    const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d', { willReadFrequently: false }); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; this.gl = [{}, {}]; let px = 8, py = 8; const chars = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
    [`italic 800 ${SZ}px "Barlow Condensed", "Arial Narrow", sans-serif`, `600 ${SZ}px "Barlow Condensed", "Arial Narrow", sans-serif`].forEach((f, k) => { x.font = f; for (const ch of chars) { const adv = x.measureText(ch).width, pad = 14, wd = Math.ceil(adv + pad * 2), ht = 132; if (px + wd > 2040) { px = 8; py += ht + 6; } x.fillText(ch, px + pad, py + 100); this.gl[k][ch] = { u0: px / 2048, v0: 1 - (py + ht) / 2048, u1: (px + wd) / 2048, v1: 1 - py / 2048, w: wd, h: ht, pad, adv }; px += wd + 6; } });
    const t = this.tex = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const M = 1400; this.M = M;
    this.p = new Float32Array(M * 8); this.uv = new Float32Array(M * 16); this.col = new Float32Array(M * 16); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aU', new THREE.BufferAttribute(this.uv, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); const ix = new Uint16Array(M * 6); for (let i = 0; i < M; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    // aU: glyph -> (u,v,-1,0). box -> (local px x,y, radius+1, halfW packed) with half size recovered from varyings
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: t } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aU,aC;varying vec4 vU,vC;void main(){vU=aU;vC=aC;gl_Position=vec4(position.xy/vec2(960.,-540.)+vec2(-1.,1.),0.,1.);}', fragmentShader: 'precision highp float;varying vec4 vU,vC;uniform sampler2D t;void main(){float a;if(vU.z<0.){a=texture2D(t,vU.xy,-.6).a;a=smoothstep(.06,.94,a);}else{vec2 h=vec2(floor(vU.w),fract(vU.w)*4096.);float r=vU.z;vec2 q=abs(vU.xy)-h+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;a=clamp(.5-d/max(fwidth(d),.001),0.,1.);}gl_FragColor=vec4(vC.rgb,vC.a*a);}' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera(); this.n = 0; void w;
  }
  begin() { this.n = 0; }
  q(P, UV, c, a) { const n = this.n++; if (n >= this.M) { this.n = this.M; return; } for (let i = 0; i < 4; i++) { this.p[n * 8 + i * 2] = P[i][0]; this.p[n * 8 + i * 2 + 1] = P[i][1]; for (let k = 0; k < 4; k++) this.uv[n * 16 + i * 4 + k] = UV[i][k]; this.col.set([c[0], c[1], c[2], a], n * 16 + i * 4); } }
  // skew leans the right side forward, like the lettering
  rect(x, y, w, h, c, a = 1, r = 0, skew = 0) { const hw = w / 2, hh = h / 2, W = Math.floor(hw) + Math.min(.9998, hh / 4096), s = skew * h; const f = Math.floor(hw); this.q([[x + s, y], [x + w + s, y], [x + w, y + h], [x, y + h]], [[-f, hh, r, W], [f, hh, r, W], [f, -hh, r, W], [-f, -hh, r, W]], c, a); }
  width(t, s, f = 1, track = 0) { let w = 0; for (const ch of t) w += (this.gl[f][ch] || this.gl[f]['?']).adv * s / SZ + track; return w; }
  text(t, x, y, s, { f = 1, c = [1, 1, 1], a = 1, al = 'l', mono = 0, track = 0, sh = .45 } = {}) { // y = baseline
    const k = s / SZ, G = this.gl[f], cell = mono ? G['0'].adv * k : 0, wd = ch => mono && ch >= '0' && ch <= '9' ? cell : (G[ch] || G['?']).adv * k + track; let W = 0; for (const ch of t) W += wd(ch); if (al === 'r') x -= W; else if (al === 'c') x -= W / 2;
    for (const pass of sh ? [1, 0] : [0]) { let cx = x + pass * Math.max(1.5, s * .035), cy = y + pass * Math.max(1.5, s * .035); for (const ch of t) { const g = G[ch] || G['?'], w = wd(ch), o = mono && ch >= '0' && ch <= '9' ? (cell - g.adv * k) / 2 : 0; if (ch !== ' ') { const x0 = cx + o - g.pad * k, y0 = cy - 100 * k, x1 = x0 + g.w * k, y1 = y0 + g.h * k; this.q([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [[g.u0, g.v1, -1, 0], [g.u1, g.v1, -1, 0], [g.u1, g.v0, -1, 0], [g.u0, g.v0, -1, 0]], pass ? [0, .01, .03] : c, pass ? a * sh : a); } cx += w; } } return W;
  }
  draw(r, target) { const g = this.geo, n = this.n; g.setDrawRange(0, n * 6); for (const [k, s] of [['position', 8], ['aU', 16], ['aC', 16]]) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; } r.setRenderTarget(target); r.render(this.scene, this.cam); }
}
export const fmt = (t, sign) => { const s = t < 0 ? '-' : sign ? '+' : ''; t = Math.round(Math.abs(t) * 1000); const m = (t / 60000) | 0, a = ((t / 1000) | 0) % 60, ms = t % 1000; return s + (m || !sign ? m + ':' + String(a).padStart(2, '0') : a) + '.' + String(ms).padStart(3, '0'); };
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); // display colours, no conversion
export const PAL = { ink: hx('#070b14'), white: [1, 1, 1], dim: hx('#b6c3d6'), hot: hx('#ff5a2b'), cool: hx('#2fd0ff'), good: hx('#39e08a'), bad: hx('#ff4a5a'), yel: hx('#ffc928') };
export const MEDAL = [['Author', hx('#35e08c')], ['Gold', hx('#ffc928')], ['Silver', hx('#d3dde8')], ['Bronze', hx('#e08a4a')], ['', hx('#5b6678')]];

export function raceHud(h, g) {
  const { car } = g, P = PAL, kmh = Math.round(car.speed * 3.6), a = g.hudA ?? 1;
  // speed block
  h.rect(1500, 888, 372, 128, P.ink, .62 * a, 14, .0); h.text(String(kmh), 1752, 988, 124, { f: 0, al: 'r', mono: 1, a }); h.text('km/h', 1772, 988, 38, { c: P.dim, a }); h.text(car.vf < -1 ? 'R' : String(car.gear), 1772, 946, 46, { f: 0, c: P.yel, a });
  const seg = 24, rp = Math.min(1, Math.max(0, (car.rpm - .15) / .85)); for (let i = 0; i < seg; i++) { const on = i / seg < rp, c = i > 20 ? P.bad : i > 16 ? P.yel : P.cool; h.rect(1516 + i * 14.4, 1000, 10.5, 9, on ? c : P.white, (on ? 1 : .16) * a, 2); }
  if (car.boost > 0) h.text(car.boostK > 1 ? 'SUPER TURBO' : 'TURBO', 1868, 872, 44, { f: 0, al: 'r', c: car.boostK > 1 ? P.hot : P.yel, a: Math.min(1, car.boost * 3) * a });
  // clock
  h.rect(792, 34, 336, 84, P.ink, .62 * a, 14); h.text(fmt(Math.max(0, g.time)), 960, 99, 74, { f: 0, al: 'c', mono: 1, a });
  if (g.split && g.splitT > 0) { const k = Math.min(1, g.splitT * 2) * a, d = g.split.d, has = d !== null; const c = !has ? P.cool : d <= 0 ? P.good : P.bad; h.rect(824, 128, 272, 58, c, .92 * k, 10); h.text(has ? fmt(d, 1) : fmt(g.split.t), 960, 172, 46, { f: 0, al: 'c', c: P.ink, sh: 0, a: k, mono: 1 }); h.text(g.split.n, 960, 216, 32, { al: 'c', a: k }); }
  // best / target
  h.rect(44, 34, 330, g.best ? 104 : 62, P.ink, .5 * a, 14); const nm = g.target; h.rect(62, 53, 24, 24, MEDAL[nm][1], a, 12); h.text(nm < 4 ? MEDAL[nm][0] : 'Track beaten', 98, 78, 36, { c: P.dim, a }); if (nm < 4) h.text(fmt(g.def.medals[nm]), 356, 78, 38, { al: 'r', mono: 1, a }); if (g.best) { h.text('Best', 98, 122, 36, { c: P.dim, a }); h.text(fmt(g.best), 356, 122, 38, { al: 'r', mono: 1, a }); }
  // progress
  const x0 = 560, w = 800, pr = g.progress; h.rect(x0, 1036, w, 8, P.white, .22 * a, 4); h.rect(x0, 1036, Math.max(8, w * pr), 8, P.hot, a, 4); g.cpFrac.forEach((f, i) => h.rect(x0 + w * f - 5, 1031, 10, 18, i < g.cpDone ? P.good : P.white, (i < g.cpDone ? 1 : .55) * a, 4)); if (g.ghostProg != null) h.rect(x0 + w * g.ghostProg - 5, 1030, 10, 20, P.cool, .9 * a, 5); h.rect(x0 + w * pr - 9, 1031, 18, 18, P.white, a, 9);
  if (g.hint) { const t = g.hint, wd = h.width(t, 42) + 64; h.rect(960 - wd / 2, 262, wd, 66, P.ink, .72 * a, 12); h.text(t, 960, 309, 42, { al: 'c', a }); }
  if (g.count != null) { const n = Math.ceil(g.count), f = 1 - (g.count - Math.floor(g.count)), s = 300 * (1 + .25 * (1 - Math.min(1, f * 4))); if (n > 0) h.text(String(n), 960, 560, s, { f: 0, al: 'c', c: P.white, a: Math.min(1, 3 - f * 3) }); }
  if (g.goT > 0) h.text('GO!', 960, 560, 320, { f: 0, al: 'c', c: P.good, a: Math.min(1, g.goT * 2) });
}
export function panel(h, x, y, w, ht) { h.rect(x, y, w, ht, PAL.ink, .82, 22); h.rect(x, y, 10, ht, PAL.hot, 1, 5); }
let hit = null; // where the menu on screen is, for pointers
export const clearMenu = () => { hit = null; };
export const menuAt = (x, y) => { if (!hit || x < hit.x || x > hit.x + hit.w) return -1; const i = Math.floor((y - hit.y) / 74); return i >= 0 && i < hit.n && y - hit.y - i * 74 < 64 ? i : -1; };
export function menu(h, items, sel, x, y, w, t) { hit = { x, y, w, n: items.length }; items.forEach((it, i) => { const on = i === sel, Y = y + i * 74; h.rect(x + (on ? 10 : 0), Y, w, 64, on ? PAL.hot : PAL.white, on ? 1 : .09, 10); h.text(it.label, x + 28 + (on ? 10 : 0), Y + 46, 44, { f: on ? 0 : 1, a: on ? 1 : .88, sh: on ? .3 : 0 }); if (it.value != null) h.text((on && it.adj ? '< ' : '') + it.value + (on && it.adj ? ' >' : ''), x + w - 24 + (on ? 10 : 0), Y + 46, 42, { al: 'r', a: on ? 1 : .8, sh: 0 }); }); void t; }
