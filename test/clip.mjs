// Finds things that stand in the way or in each other: node test/clip.mjs [track ids] [--new]
// 1. The list of footprints kept by js/world/placement.js must not have two things in one spot, or anything on the road.
// 2. That list is not trusted alone: every point of the finished shapes (trees, stands, gates, signs, decorations) is checked against the real road,
//    from just above the surface to 4.5 m up. The road itself, the lights strung high above it and the ground are left out.
// Two plants may touch with their outer twigs: their trunks and inner crowns may not.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { TRACKS } from '../js/tracks/index.js'; const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const mt = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' }, srv = http.createServer((q, s) => { const f = path.join('.', decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': mt[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const args = process.argv.slice(2), NEW = args.includes('--new'), only = args.filter(a => a !== '--new'), b = await chromium.launch(); let bad = 0;
const run = async id => {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }), out = []; p.on('pageerror', e => { bad++; out.push('ERROR ' + e.stack); }); await p.goto(`http://localhost:${srv.address().port}/index.html?track=${id}${NEW ? '&new' : ''}`); await p.waitForFunction("window.__game?.ready", null, { timeout: 90000 }).catch(e => { console.log(out.join("\n")); throw e; });
  const q = await p.evaluate(async () => {
    const { world, path: P } = await import('./js/app/load.js'), pl = world.place, lap = new Map(), road = new Map(), say = (m, k, w) => { const e = m.get(k) || [0, w]; e[0]++; m.set(k, e); }, spot = i => `x ${i.x.toFixed(0)} z ${i.z.toFixed(0)}`;
    for (const it of pl.items) for (const o of pl.hits({ ...it, r: it.r - .02 })) if (o !== it && pl.items.indexOf(o) > pl.items.indexOf(it)) say(lap, `${it.name} in ${o.name}`, spot(it));
    // the real shapes. Points of the road grid near a spot are found through a coarse grid
    const near = new Map(), C = 16; P.S.forEach((o, i) => { if (o.gap) return; const a = Math.floor(o.x / C), c = Math.floor(o.z / C); for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { const k = (a + x) * 4096 + c + z; if (!near.has(k)) near.set(k, []); near.get(k).push(o); } });
    const inWay = (x, y, z) => { for (const o of near.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) || []) { const d = [x - o.x, y - o.y, z - o.z], f = d[0] * o.f[0] + d[1] * o.f[1] + d[2] * o.f[2]; if (Math.abs(f) > 1.05) continue; const u = d[0] * o.r[0] + d[1] * o.r[1] + d[2] * o.r[2], v = d[0] * o.u[0] + d[1] * o.u[1] + d[2] * o.u[2], sd = u < 0 ? -1 : 1; if (v > .75 + (o.edge || 0) && v < 4.5 && Math.abs(u) < o.w / 2 - .15) return true; void sd; } return false; };
    let points = 0; world.group.updateMatrixWorld(true); const V = world.group.position.clone(), M = world.group.matrixWorld.clone();
    world.group.traverse(o => { if (!o.isMesh || !o.userData.solid) return; const a = o.geometry.attributes.position, n = o.isInstancedMesh ? o.instanceMatrix.count : 1, box = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox); void box;
      for (let i = 0; i < n; i++) { if (o.isInstancedMesh) { M.fromArray(o.instanceMatrix.array, i * 16); if (!near.has(Math.floor(M.elements[12] / C) * 4096 + Math.floor(M.elements[14] / C))) continue; } else M.copy(o.matrixWorld); for (let k = 0; k < a.count; k++) { V.fromBufferAttribute(a, k).applyMatrix4(M); points++; if (inWay(V.x, V.y, V.z)) say(road, `${o.userData.solid} over the road`, spot(V)); } } });
    const names = {}; for (const i of pl.items) names[i.name] = (names[i.name] || 0) + 1; return { lap: [...lap], road: [...road], points, names };
  });
  bad += q.lap.length + q.road.length; out.push(`${id}: ${Object.values(q.names).reduce((a, v) => a + v, 0)} things, ${q.points} points of real shapes, ${q.lap.length + q.road.length ? 'OVERLAPS' : 'no overlaps'}`, '  ' + Object.entries(q.names).map(([k, v]) => `${v} ${k}`).join(', ')); for (const [k, [n, w]] of [...q.lap, ...q.road]) out.push(`  ${n} x ${k}, first at ${w}`); console.log(out.join('\n')); await p.close();
};
const todo = only.length ? only : [...TRACKS]; await Promise.all([0, 1].map(async () => { while (todo.length) await run(todo.shift()); })); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
