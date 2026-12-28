// Replays the drives found by test/flatout.mjs in the real game, with everything solid beside the road, then lets drivers with human reactions follow the same line.
// node test/replay.mjs [track ids]
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { TRACKS } from '../js/tracks/index.js'; const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const mt = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' }, srv = http.createServer((q, s) => { const f = path.join('.', decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': mt[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const only = process.argv.slice(2), b = await chromium.launch(); let bad = 0;
const run = async id => {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => console.log(id, 'ERROR', e.stack)); await p.goto(`http://localhost:${srv.address().port}/index.html?debug=1&track=${id}`); await p.waitForFunction('window.__game?.ready', null, { timeout: 90000 });
  const q = await p.evaluate(async ({ way, line }) => {
    __game.manual = true; const [{ world, path: P, col, land }, { Car, DT }, { lostTime, through }] = await Promise.all(['./js/app/load.js', './js/physics.js', './js/track.js'].map(f => import(f)));
    const so = world.place.solids, S = P.S, ground = (x, z) => land.h(x, z), gates = [...P.cps, P.finishI], put = (c, i) => { const o = S[i]; c.s = o.s; c.reset([o.x, o.y, o.z], o.f, o.u); };
    // the drive itself
    const c = new Car(col, ground); put(c, P.startI); let g = 0, n = 0, hits = 0, first = '', last = null; const was = so.touch; so.touch = function (o, ...a) { const t = was.call(this, o, ...a); if (t) last = o; return t; }; const trace = []; for (; n < way.length * 20 + 20 && g < gates.length; n++) { const [steer, gas] = way[Math.min(way.length - 1, n / 20 | 0)]; if (n % 10 === 0) trace.push([c.s, ...c.p, c.speed]); c.step({ steer, gas, brake: 0 }, P.pads); const at0 = [c.s, c.u, c.p[1] - S[Math.round(c.s / 2)].y, c.grounded]; if (so.hit(c, ground)) { hits++; if (!first) first = `${last?.name} at ${at0[0] | 0} m, ${at0[1].toFixed(1)} m from the middle of ${S[Math.round(at0[0] / 2)].w} m, ${at0[2].toFixed(1)} m up, wheels down ${at0[3]}`; } if (through(P, gates[g], c.p)) g++; }
    const out = { t: n * DT, done: g === gates.length, hits, first, people: [] }; trace.push([c.s, ...c.p, c.speed]);
    // people: see the car late, steer a little off, lift where the drive does or when faster than it was there; put back at the checkpoint like in the game
    for (const [lag, noise] of [[.1, .05], [.15, .1], [.2, .15]]) { let ok = 0, backs = 0, best = 1e9; const where = {}; for (let seed = 1; seed <= 6; seed++) {
      let r = seed * 7919, t = 0, k = 0, nn = 0, back = 0, lost = 0, g = 0, cp = P.startI, at = 0, cur = { steer: 0, gas: 1, brake: 0 }; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, c = new Car(col, ground), q = []; put(c, cp);
      for (; t < 150 && back < 12; t += DT, k++) {
        let bd = 1e9, j = at; for (let i = Math.max(0, at - 5); i < Math.min(trace.length, at + 60); i++) { const d = (trace[i][1] - c.p[0]) ** 2 + (trace[i][2] - c.p[1]) ** 2 + (trace[i][3] - c.p[2]) ** 2; if (d < bd) { bd = d; j = i; } } at = j;
        let a = at, d = 0; const see = 9 + c.speed * (.24 + lag); while (a < trace.length - 1 && d < see) { d += Math.hypot(trace[a + 1][1] - trace[a][1], trace[a + 1][2] - trace[a][2], trace[a + 1][3] - trace[a][3]); a++; } const T = trace[a], R = c.R, x = T[1] - c.p[0], y = T[2] - c.p[1], z = T[3] - c.p[2]; let e = Math.atan2(x * R[0] + y * R[1] + z * R[2], Math.max(1, -(x * R[6] + y * R[7] + z * R[8]))); if (c.drift) e -= .55 * c.slip;
        const ahead = trace[Math.min(trace.length - 1, at + 4)]; q.push({ steer: Math.max(-1, Math.min(1, e * 3.6)), gas: c.speed > ahead[4] + 1.5 ? 0 : 1, brake: 0 }); if (q.length > lag / DT) cur = q.shift(); if (k % 40 === 0) nn = (rnd() * 2 - 1) * noise;
        c.step({ ...cur, steer: Math.max(-1, Math.min(1, cur.steer + nn)) }, P.pads); so.hit(c, ground); if (through(P, gates[g], c.p)) { cp = gates[g]; if (++g === gates.length) break; }
        const lim = lostTime(P, c, land), miss = c.grounded && c.s > gates[g] * 2 + 30; lost = lim || miss ? lost + DT : 0; if (lost > (lim || 1.5)) { const w = Math.round(c.s / 100) * 100; where[w] = (where[w] || 0) + 1; back++; put(c, cp); q.length = 0; lost = 0; at = trace.findIndex(T => T[0] >= cp * 2); if (at < 0) at = 0; }
      }
      if (g === gates.length) { ok++; best = Math.min(best, t); } backs += back; }
      out.people.push(`lag ${lag}: ${ok}/6 finish, ${(backs / 6).toFixed(1)} put-backs each, best ${best < 1e9 ? best.toFixed(1) : '-'} s; ${Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 4).map(w => w.join('x')).join(' ')}`); }
    return out;
  }, JSON.parse(fs.readFileSync(`out/flatout-${id}.json`, 'utf8')));
  if (!q.done) bad++; console.log(`${id}: in the real game ${q.done ? `finishes in ${q.t.toFixed(2)} s` : 'DOES NOT FINISH'}, touches solid things in ${q.hits} steps${q.first ? ', first ' + q.first : ''}\n  ${q.people.join('\n  ')}`); await p.close();
};
const todo = only.length ? only : [...TRACKS]; await Promise.all([0, 1, 2].map(async () => { while (todo.length) await run(todo.shift()); })); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
