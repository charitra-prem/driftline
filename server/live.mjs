// Checks the real score server: a made-up player makes a group, sends a driven lap, reads it back, and is deleted with everything of theirs.
// node server/live.mjs [address]
import assert from 'assert/strict'; import { randomBytes, randomUUID } from 'crypto'; import fs from 'fs';
import { pack, unpack } from '../js/lap.js'; import { BOARDS } from '../js/boards.js'; import track from '../js/tracks/toboggan.js';
import { buildPath, buildRoad, Collider, through } from '../js/track.js'; import { Car, DT } from '../js/physics.js'; import { Autopilot } from '../js/autopilot.js';
const url = process.argv[2] || fs.readFileSync(new URL('../js/net.js', import.meta.url), 'utf8').match(/SERVER = '([^']+)'/)[1], key = randomBytes(32).toString('hex');
const ask = async (method, path, data, want = 200) => { const r = await fetch(url + path, { method, headers: { authorization: 'Bearer ' + key }, body: data && JSON.stringify(data) }), o = r.headers.get('content-type')?.includes('json') ? await r.json() : new Uint8Array(await r.arrayBuffer()); assert.equal(r.status, want, `${method} ${path}: ${r.status} ${JSON.stringify(o).slice(0, 200)}`); return o; };
const path = buildPath(track), car = new Car(new Collider(path, buildRoad(path)), () => -50), ap = new Autopilot(path, .9), G = [...path.cps, path.finishI], d = [], s = [], o = path.S[path.startI]; car.s = o.s; car.reset([o.x, o.y, o.z], o.f, o.u);
for (let n = 0; s.length < G.length && n < 60 / DT; n++) { if (n % 10 === 0) d.push(...car.p.map(v => Math.round(v * 100) / 100), ...car.q.map(v => Math.round(v * 1e4) / 1e4)); car.step(ap.drive(car), path.pads); if (through(path, G[s.length], car.p)) s.push((n + 1) * DT); }
try {
  const me = await ask('PUT', '/me', { name: 'Test' }), { code } = await ask('POST', '/groups', { name: 'Test' }), id = randomUUID(), run = { id, board: BOARDS.toboggan.board, t: s.at(-1), s, top: 80, lap: Buffer.from(pack(d)).toString('base64') };
  assert.equal((await ask('POST', '/runs', run)).pb, true); await ask('POST', '/runs', { ...run, id: randomUUID(), t: 5 }, 422);
  const g = await ask('GET', '/groups/' + code); assert.equal(g.tracks.toboggan.players[0].player, me.id); assert.deepEqual(unpack(await ask('GET', '/laps/' + id)), unpack(pack(d))); assert.equal((await fetch(url + '/runs', { method: 'OPTIONS' })).headers.get('access-control-allow-origin'), '*');
  await ask('DELETE', '/me'); await ask('GET', '/groups/' + code, null, 404); await ask('GET', '/laps/' + id, null, 404); console.log('the server at', url, 'works, and the test player is gone');
} catch (e) { console.error(e.message); await ask('DELETE', '/me').catch(() => {}); process.exitCode = 1; }
