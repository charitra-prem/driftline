// Loading of pictures and shapes from assets/. Where each one came from is written in ASSETS.md.
import { THREE, U } from './gfx.js';
import { LITE, SMALL } from './quality.js';
// phones load half-size copies (tools/half.py) of what covers small parts of the picture; sky and leaves stay whole, because there the difference shows
const half = f => (LITE ? /^(ground|rocks|car)/ : SMALL ? /^(ground|rocks|car|near|ultra|trees)(?!.*-bark)/ : /^$/).test(f) ? 'half/' + f : f;
const url = f => new URL('../assets/' + f, import.meta.url).href;
const picture = async f => { const q = await fetch(url(half(f))); if (!q.ok) throw new Error('missing ' + f); return createImageBitmap(await q.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }); };
const finish = (t, o) => { t.generateMipmaps = o.mip !== false; t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = o.repeat === 'x' ? THREE.ClampToEdgeWrapping : t.wrapS; t.anisotropy = LITE || SMALL ? Math.min(4, o.aniso ?? 2) : o.aniso ?? 4; t.flipY = false; t.needsUpdate = true; return t; };
export async function texture(f, o = {}) { const t = finish(new THREE.Texture(await picture(f)), o); if (SMALL) t.onUpdate = () => { t.image.close(); t.onUpdate = null; }; return t; } // the graphics chip has its own copy then, and a phone has no room for two

// The ground surfaces, one layer each, so one draw can mix them: colour in one stack, normal and roughness in the other.
export const SURFACES = ['asphalt', 'grass', 'dirt', 'rock', 'sand', 'wood', 'snow', 'ice', 'lawn', 'gravel', 'hill'];
export async function surfaces(size = LITE || SMALL ? 512 : 1024) {
  const stack = async end => {
    const im = await Promise.all(SURFACES.map(n => picture(`ground/${n}${end}.webp`))), c = new OffscreenCanvas(size, size), x = c.getContext('2d', { willReadFrequently: true }), all = new Uint8Array(size * size * 4 * im.length);
    im.forEach((p, i) => { x.drawImage(p, 0, 0, size, size); all.set(x.getImageData(0, 0, size, size).data, size * size * 4 * i); p.close(); });
    return finish(new THREE.DataArrayTexture(all, size, size, im.length), { repeat: true, aniso: 8 });
  };
  const [col, nor] = await Promise.all([stack(''), stack('-n')]); return { uSurf: { value: col }, uSurfN: { value: nor } };
}

// A tree made by tools/blender/tree.py: the trunk (null for a bush) and the leaf cards for close by, and `far`, one picture that turns to the camera.
export async function tree(name) {
  const [d, cards] = await Promise.all([fetch(url(`trees/${name}.json`)).then(q => q.json()), texture(`trees/${name}.webp`, { aniso: 2 })]), bark = d.trunk.i.length ? await texture(`trees/${name}-bark.webp`, { repeat: true }) : null;
  const geo = (p, n, uv, i, ao) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aAo', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(i); return g; };
  const trunk = bark && geo(d.trunk.p, d.trunk.n, d.trunk.uv, d.trunk.i, d.trunk.p.filter((_, i) => i % 3 === 1).map(y => y < d.crown[1] ? 1 - .45 * Math.min(1, y / d.crown[1]) ** 3 : .5));
  // leaves are lit as if the crown were one soft egg, and get darker towards its middle and underside
  const E = d.egg, off = q => q.map((a, k) => (a - d.crown[k]) / E[k]), dir = q => { const v = off(q).map((a, k) => a / E[k] + (k === 1 ? .3 / E[1] : 0)), l = Math.hypot(...v) || 1; return v.map(a => a / l); };
  const p = [], n = [], uv = [], ix = [], ao = []; // every branch is there twice, the second time a third of a turn further round the crown and a little smaller: a full crown from the same picture
  const again = q => { const x = (q[0] - d.crown[0]) * .9, z = (q[2] - d.crown[2]) * .9; return [d.crown[0] - .42 * x - .907 * z, q[1] - .03 * E[1], d.crown[2] + .907 * x - .42 * z]; };
  for (const c of [...d.cards, ...d.cards.map(c => ({ ...c, c: again(c.c), p: c.p.map(again) }))]) { const k = p.length / 3, w = off(c.c); c.p.forEach((q, j) => { p.push(...q); n.push(...dir(q)); uv.push(c.uv[j === 1 || j === 2 ? 2 : 0], c.uv[j > 1 ? 3 : 1]); ao.push(Math.min(1, .42 + .42 * Math.min(1, Math.hypot(...w)) + .22 * w[1])); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const h = d.farHalf, y0 = d.height / 2 - h, far = geo([-h, y0, 0, h, y0, 0, h, y0 + 2 * h, 0, -h, y0 + 2 * h, 0], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3], [1, 1, 1, 1]);
  return { name, height: d.height, wide: 1.12 * Math.max(Math.abs(d.crown[0]) + E[0], Math.abs(d.crown[2]) + E[2]), low: Math.max(0, d.crown[1] - E[1]), sides: d.far[0], strip: d.far[1], cards, bark, trunk, leaves: geo(p, n, uv, ix, ao), far };
}

// The same tree with every twig in place, made by tools/blender/tree_near.py for the camera-like picture (?ultra=1)
export async function treeNear(name) {
  const b = await fetch(url(`ultra/${name}.bin`)).then(q => q.arrayBuffer()), u = new Uint8Array(b), cut = u.indexOf(10), head = JSON.parse(new TextDecoder().decode(u.subarray(0, cut))); let at = cut + 1, w = 0;
  const take = (T, n) => { const a = new T(b, at, n); at += n * T.BYTES_PER_ELEMENT; return a; };
  return Promise.all(head.parts.map(async p => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, p.v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, p.v * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Float32Array, p.v * 2), 2)); g.setAttribute('aAo', new THREE.BufferAttribute(take(Uint8Array, p.v * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(Uint32Array, p.i), 1));
    const leaves = p.tag === 'leaves', pic = await texture(`ultra/${name}-${leaves ? 'leaves' : 'wood' + w++}.webp`, { aniso: 8, repeat: !leaves }); return { geo: g, leaves, pic };
  }));
}

// Everyday things from a race track, scanned, made by tools/blender/props.py for the camera-like picture (?ultra=1): name -> { size, parts: [{ geo, pic, nor, leafy }] }
export async function things() {
  const b = await fetch(url('ultra/props/props.bin')).then(q => q.arrayBuffer()), u = new Uint8Array(b), cut = u.indexOf(10), head = JSON.parse(new TextDecoder().decode(u.subarray(0, cut))), pics = new Map(); let at = cut + 1;
  const take = (T, n) => { const a = new T(b, at, n); at += n * T.BYTES_PER_ELEMENT; return a; }, pic = f => { if (!pics.has(f)) pics.set(f, texture(`ultra/props/${f}.webp`, { aniso: 8, repeat: true })); return pics.get(f); }, out = {};
  for (const h of head) out[h.name] = { size: h.size, parts: await Promise.all(h.parts.map(async p => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, p.v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, p.v * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Float32Array, p.v * 2), 2)); g.setIndex(new THREE.BufferAttribute(take(Uint32Array, p.i), 1));
    const [c, n] = await Promise.all([pic(p.pic), pic(p.pic + '-n')]); return { geo: g, pic: c, nor: n, leafy: p.leafy }; })) };
  return out;
}

// The car from tools/blender/car.py: only its right half is stored, and mirrored here.
export async function carParts(dir = 'car/') {
  const [buf, livery] = await Promise.all([fetch(url(dir + 'car.bin')).then(q => q.arrayBuffer()), texture(dir + 'car.webp', { aniso: 8 })]), b = new Uint8Array(buf), cut = b.indexOf(10), head = JSON.parse(new TextDecoder().decode(b.subarray(0, cut))), at = cut + 1;
  const T = { int16: Int16Array, uint16: Uint16Array, int8: Int8Array, uint8: Uint8Array }, out = { livery, map: head.livery };
  for (const q of head.parts) {
    const get = k => q[k] && new T[q[k][2]](buf, at + q[k][0], q[k][1]); let p = Float32Array.from(get('p'), v => v * head.scale), n = Float32Array.from(get('n'), v => v / 127), i = get('i'), ao = get('ao'), bare = get('b'); const g = new THREE.BufferGeometry();
    if (q.name === 'body') { const N = p.length / 3, flip = a => { const o = new Float32Array(a.length * 2); o.set(a); for (let k = 0; k < a.length; k++) o[a.length + k] = k % 3 ? a[k] : -a[k]; return o; }; p = flip(p); n = flip(n); const j = new Uint16Array(i.length * 2); j.set(i); for (let k = 0; k < i.length; k += 3) { j[i.length + k] = i[k] + N; j[i.length + k + 1] = i[k + 2] + N; j[i.length + k + 2] = i[k + 1] + N; } i = j; const a = new Uint8Array(N * 2); a.set(ao); a.set(ao, N); ao = a; const w = new Uint8Array(N * 2); w.set(bare); w.set(bare, N); g.setAttribute('aBare', new THREE.BufferAttribute(w, 1, true)); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(i, 1)); if (ao) g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1, true));
    if (q.c) { g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(get('c'), v => (v / 255) ** 2.2), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(get('m'), 3, true)); }
    out[q.name] = g;
  }
  return out;
}

// A photographed sky. The picture holds the upper half; `at` is the column the sun stands in.
export async function sky(f, at) { const t = await texture(f, { mip: false, repeat: 'x' }); return { uPanoPow: { value: 1 }, uPano: { value: t }, uPanoSun: { value: at }, uSunAz: { value: Math.atan2(U.uSun.value.z, U.uSun.value.x) } }; }
