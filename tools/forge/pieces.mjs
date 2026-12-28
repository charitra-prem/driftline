// A track as a row of pieces, each one a small idea: a bend, a tall wall, a jump, a gimmick. `lay` turns the row into the points and pads of a track file.
// Pieces are placed one after the other from where the last one ended, so any row can be tried, changed and tried again.
const TURN = (h, a) => h + a, D = Math.PI / 180;
export const KINDS = {
  // name: [parameters: [low, high, step]]. a: angle in degrees, + is right. r: radius. l: length. d: change of height
  straight: { l: [40, 140, 10], d: [-8, 8, 2], boost: [0, 2, 1] },
  bend: { a: [30, 180, 15], r: [34, 95, 4], bank: [.8, 2, .2], d: [-6, 6, 2], side: [-1, 1, 2] },
  chicane: { a: [30, 75, 15], r: [34, 70, 4], n: [2, 4, 1], bank: [.8, 1.6, .2], side: [-1, 1, 2] },
  wall: { a: [90, 180, 30], r: [40, 58, 3], h: [10, 15, 1], d: [-6, 6, 2], side: [-1, 1, 2] },
  snake: { a: [90, 120, 30], r: [42, 54, 3], h: [10, 13, 1], n: [2, 3, 1], side: [-1, 1, 2] },
  spiral: { r: [40, 50, 2], n: [4, 6, 1], drop: [4.5, 6, .5], side: [-1, 1, 2] },
  jump: { gap: [36, 80, 4], up: [2.5, 5, .5], down: [-4, 3, 1], boost: [1, 2, 1] },
  float: { gap: [90, 190, 10], up: [2, 6, .5], down: [-14, 4, 2], time: [1.4, 3, .2] }, // reactor over a long gap
  spring: { gap: [30, 90, 5], up: [9, 17, 1], step: [-6, 8, 2] }, // springboard at the end of a flat road, landing higher or lower
  roll: { a: [30, 90, 15], r: [40, 80, 5], n: [2, 4, 1], time: [2.5, 5, .5], drop: [4, 12, 2], side: [-1, 1, 2] }, // engine off, downhill bends
  cruise: { a: [40, 80, 10], r: [44, 80, 4], n: [3, 5, 1], time: [2.5, 5, .5], side: [-1, 1, 2] }, // held speed through a slalom
  rollers: { n: [2, 4, 1], h: [1, 1.8, .2], gap: [30, 44, 2] },
};
export const WIDE = { tarmac: 24, wood: 24, neon: 23, dirt: 30, ice: 30, grass: 28 };

export function lay(g) {
  const P = [], pads = [], marks = []; let x = 0, z = 0, y = g.y || 30, h = (g.h || 0) * D, surf = null, len = 0, gate = 30;
  const at = (l, o = {}) => { x += Math.cos(h) * l; z += Math.sin(h) * l; len += l; P.push({ x, z, y, ...o }); }, pad = (b, k, o = {}) => pads.push({ x: x - Math.cos(h) * b, z: z - Math.sin(h) * b, u: 0, k, ...o });
  const corner = (a, r, o = {}) => { const t = r * Math.tan(Math.abs(a) * D / 2); at(t, { r, ...o }); h = TURN(h, a * D); x += Math.cos(h) * t; z += Math.sin(h) * t; len += t; };
  const turn = (a, r, o, dy = 0) => { const n = Math.abs(a) > 110 ? 2 : 1; for (let i = 0; i < n; i++) { y += dy / n; corner(a / n, r, o); if (i < n - 1) at(4); } }; // a half turn is two quarter turns
  at(0, { on: { surf: g.row[0]?.surf || 'tarmac', w: WIDE[g.row[0]?.surf || 'tarmac'] } }); surf = g.row[0]?.surf || 'tarmac'; at(30, { start: 1 }); at(50); pads.push({ x: x + Math.cos(h) * 8, z: z + Math.sin(h) * 8, u: 0, k: 1 }); at(40);
  g.row.forEach((q, i) => {
    const on = q.surf && q.surf !== surf ? { on: { surf: q.surf, w: WIDE[q.surf] } } : {}; surf = q.surf || surf; marks.push({ i, kind: q.kind, x, z }); const W = WIDE[surf], s = q.side || 1;
    if (i && len - gate > (g.gate || 330)) { at(14 + ({ float: 70, jump: 40 }[g.row[i - 1].kind] || 0), /* down on the road before the gate */ { ...on, cp: 1 }); gate = len; at(12); } else if (on.on) at(12, on);
    switch (q.kind) {
      case 'straight': y += q.d; at(q.l); if (q.boost) pad(q.l * .55, q.boost, { half: 4 }); break;
      case 'bend': turn(q.a * s, q.r, { bank: q.bank }, q.d); break;
      case 'chicane': for (let k = 0; k < q.n; k++) { corner(q.a * s * (k % 2 ? -1 : 1), q.r, { bank: q.bank }); at(6); } if (q.n % 2) corner(q.a * s * -1, q.r, { bank: q.bank }); break;
      case 'wall': { const key = s > 0 ? 'lipL' : 'lipR'; at(10, { on: { [key]: q.h } }); at(44); turn(q.a * s, q.r, { bank: 0 }, q.d); at(12, { on: { [key]: 0 } }); at(44); break; }
      case 'snake': at(10, { on: { lipL: q.h, lipR: q.h } }); at(44); for (let k = 0; k < q.n; k++) { corner(q.a * s * (k % 2 ? -1 : 1), q.r, { bank: 0 }); at(12); } at(2, { on: { lipL: 0, lipR: 0 } }); at(46); break;
      case 'spiral': { const key = s > 0 ? 'lipL' : 'lipR'; at(10, { on: { [key]: 15 } }); at(44); for (let k = 0; k < q.n; k++) { y -= q.drop; corner(90 * s, q.r, { bank: 0 }); } y -= 2; at(14, { on: { [key]: 0 } }); at(46); break; }
      case 'jump': at(26, { g: 0 }); pad(4, q.boost, { half: 7 }); at(16, { g: 0 }); y += q.up; at(40, { g: .13, gap: 1 }); y += q.down; at(q.gap, { g: -.12, gapEnd: 1, on: { w: W + 6 } }); y -= 5; at(60, { g: 0 }); at(8, { on: { w: W } }); break;
      case 'float': at(26, { g: 0 }); pad(10, 2, { half: 7 }); at(44, { g: 0 }); y += q.up; pad(6, 3, { half: 8, time: q.time }); at(38, { g: .15, gap: 1 }); y += q.down; at(q.gap, { g: -.1, gapEnd: 1, on: { w: W + 10 } }); y -= 6; at(80, { g: 0 }); at(8, { on: { w: W } }); break;
      case 'spring': at(40, { g: 0 }); pad(4, 5, { half: 9, up: q.up }); at(12, { g: 0, gap: 1 }); y += q.step; at(q.gap, { g: -.06, gapEnd: 1, on: { w: W + 8 } }); y -= 3; at(60, { g: 0 }); at(8, { on: { w: W } }); break;
      case 'roll': at(18, { g: 0 }); pad(4, 4, { half: 8, time: q.time }); at(14); for (let k = 0; k < q.n; k++) { y -= q.drop / q.n; corner(q.a * s * (k % 2 ? -1 : 1), q.r, { bank: 1.4 }); at(10); } pad(2, 1, { half: 6 }); at(16); break;
      case 'cruise': at(18, { g: 0 }); pad(4, 6, { half: 8, time: q.time }); at(14); for (let k = 0; k < q.n; k++) { corner(q.a * s * (k % 2 ? -1 : 1), q.r, { bank: 1.4 }); at(8); } at(16); break;
      case 'rollers': at(24); for (let k = 0; k < q.n; k++) { y += q.h; at(q.gap / 2); y -= q.h; at(q.gap / 2); } at(20); break;
    }
  });
  at(30, { cp: len - gate > 460 ? 1 : 0 }); at(90, { finish: 1 }); at(95);
  // middle of the map to 0,0; lowest road above the sea
  const X = P.map(p => p.x), Z = P.map(p => p.z), cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2, low = Math.min(...P.map(p => p.y)), up = Math.max(0, (g.floor || 10) - low), r = v => Math.round(v * 1000) / 1000; // coarser, and corners that just fit look too tight
  for (const p of P) { p.x = r(p.x - cx); p.z = r(p.z - cz); p.y = r(p.y + up); if (!p.cp) delete p.cp; } for (const p of pads) { p.x = r(p.x - cx); p.z = r(p.z - cz); }
  for (const m of marks) { m.x -= cx; m.z -= cz; }
  return { points: P, pads, marks, span: Math.max(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z)) };
}
export const pick = (r, [a, b, s]) => +(a + Math.floor(r() * (Math.round((b - a) / s) + 1)) * s).toFixed(2);
export const make = (r, kind, surf) => { const q = { kind, surf }; for (const k in KINDS[kind]) q[k] = pick(r, KINDS[kind][k]); return q; };
