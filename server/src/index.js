// Driftline's score server: a Cloudflare Worker with a D1 database. Players, groups of friends, times per track and per player, and the recording of each player's best lap.
// A player is a secret key made on their device, sent as "Authorization: Bearer <key>"; its hash is their public id. Whoever knows a group's code can read and join the group.
import { unpack, wrong } from '../../js/lap.js';

const KEEP = 20, PER_DAY = 400, MEMBERS = 50, GROUPS = 20, BODY = 300e3; // runs kept per player and board, runs a player may send in a day, players in a group, groups of a player, bytes in a request
const HEAD = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,PUT,POST,DELETE', 'access-control-allow-headers': 'authorization,content-type', 'access-control-max-age': '86400' };
class No extends Error { constructor(status, code, text) { super(text); this.status = status; this.code = code; } }
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, 'content-type': 'application/json', 'cache-control': 'no-store' } });
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1
const newCode = () => { let s = ''; while (s.length < 8) { const [b] = crypto.getRandomValues(new Uint8Array(1)); if (b < LETTERS.length * 8) s += LETTERS[b % LETTERS.length]; } return s; };
const clean = (s, most, what) => { s = typeof s === 'string' ? [...s.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, most).join('') : ''; if (!s) throw new No(400, 'name', `${what} needs a name`); return s; };

async function body(q) {
  if (+q.headers.get('content-length') > BODY) throw new No(413, 'size', 'too large'); const b = await q.arrayBuffer(); if (b.byteLength > BODY) throw new No(413, 'size', 'too large');
  let o; try { o = JSON.parse(new TextDecoder().decode(b)); } catch { /* below */ } if (!o || typeof o !== 'object') throw new No(400, 'body', 'not JSON'); return o;
}
async function who(q) {
  const key = q.headers.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]; if (!key) throw new No(401, 'key', 'no player key');
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))); return [...h.slice(0, 10)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function player(q, env) { const id = await who(q), p = await env.DB.prepare('SELECT id, name FROM players WHERE id = ?').bind(id).first(); if (!p) throw new No(403, 'player', 'choose a name first'); return p; }

// The current boards, from the published game. Asked again when a run names a board that isn't known yet: the game may be newer than this copy.
let known = null, asked = 0;
async function boards(env, need) {
  const missing = !known || (need && !Object.values(known).some(b => b.board === need));
  if (missing && (!known || Date.now() - asked > (env.ASK_AGAIN || 15e3))) {
    asked = Date.now(); try { let r; for (const at of [].concat(env.GAME)) { r = await fetch(new URL('js/boards.js?at=' + asked, at)); if (r.ok) break; } if (!r.ok) throw new Error('status ' + r.status); const s = await r.text(); known = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch (e) { console.error('boards.js', e.message); }
  }
  if (!known) throw new No(503, 'boards', 'the list of tracks is not available, try again later'); return known;
}

const group = async (env, code) => { const g = await env.DB.prepare('SELECT code, name FROM groups WHERE code = ?').bind(code).first(); if (!g) throw new No(404, 'group', 'there is no such group'); return g; };
async function join(env, code, me) {
  const [n, mine] = (await env.DB.batch([env.DB.prepare('SELECT COUNT(*) n FROM members WHERE code = ?1 AND player != ?2').bind(code, me), env.DB.prepare('SELECT COUNT(*) n FROM members WHERE player = ?2 AND code != ?1').bind(code, me)])).map(r => r.results[0].n);
  if (n >= MEMBERS) throw new No(409, 'full', 'this group is full'); if (mine >= GROUPS) throw new No(409, 'groups', 'you are in too many groups');
  await env.DB.prepare('INSERT OR IGNORE INTO members (code, player, joined) VALUES (?, ?, ?)').bind(code, me, Date.now()).run();
}
const line = r => ({ player: r.player, name: r.name, run: r.id, ms: r.ms, splits: JSON.parse(r.splits), top: r.top, at: r.at });

const colour = c => typeof c === 'string' && /^[a-z]{2,12}$/.test(c) ? c : null; // the car's colour, one of js/paints.js. The game knows what to do with a name it does not have

const ROUTES = [
  // the player: choose or change the name and the colour of the car, or delete everything about them
  ['PUT', /^\/me$/, async (q, env) => { const id = await who(q), b = await body(q), name = clean(b.name, 20, 'a player'), p = await env.DB.prepare('INSERT INTO players (id, name, created, car) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (id) DO UPDATE SET name = ?2, car = COALESCE(?4, car) RETURNING id, name, car').bind(id, name, Date.now(), colour(b.car)).first(); return json(p); }],
  ['GET', /^\/me$/, async (q, env) => { const p = await player(q, env), g = await env.DB.prepare('SELECT g.code, g.name FROM members m JOIN groups g ON g.code = m.code WHERE m.player = ? ORDER BY m.joined').bind(p.id).all(); return json({ ...p, groups: g.results }); }],
  ['DELETE', /^\/me$/, async (q, env) => {
    const id = await who(q), D = env.DB; await D.batch([D.prepare('DELETE FROM laps WHERE run IN (SELECT id FROM runs WHERE player = ?)').bind(id), D.prepare('DELETE FROM runs WHERE player = ?').bind(id),
      D.prepare('DELETE FROM groups WHERE code IN (SELECT code FROM members WHERE player = ?1) AND NOT EXISTS (SELECT 1 FROM members m WHERE m.code = groups.code AND m.player != ?1)').bind(id), D.prepare('DELETE FROM members WHERE player = ?').bind(id), D.prepare('DELETE FROM players WHERE id = ?').bind(id)]); return json({ ok: 1 });
  }],

  // groups
  ['POST', /^\/groups$/, async (q, env) => { const p = await player(q, env), name = clean((await body(q)).name, 30, 'a group'), code = newCode(); await env.DB.prepare('INSERT INTO groups (code, name, created) VALUES (?, ?, ?)').bind(code, name, Date.now()).run(); await join(env, code, p.id); return json({ code, name }); }],
  ['PUT', /^\/groups\/([A-Z0-9]{8})\/me$/, async (q, env, code) => { const p = await player(q, env), g = await group(env, code); await join(env, code, p.id); return json(g); }],
  ['DELETE', /^\/groups\/([A-Z0-9]{8})\/me$/, async (q, env, code) => { await env.DB.prepare('DELETE FROM members WHERE code = ? AND player = ?').bind(code, await who(q)).run(); return json({ ok: 1 }); }],

  // everything the game shows about a group: for each track, each player's best time, fastest first. `before` has the boards from before a change to the track or the handling
  ['GET', /^\/groups\/([A-Z0-9]{8})$/, async (q, env, code) => {
    const g = await group(env, code), D = env.DB, now = await boards(env).catch(() => ({}));
    const [m, r] = await D.batch([D.prepare('SELECT p.id, p.name, p.car FROM members m JOIN players p ON p.id = m.player WHERE m.code = ? ORDER BY m.joined').bind(code),
      D.prepare('SELECT * FROM (SELECT r.*, p.name, ROW_NUMBER() OVER (PARTITION BY r.player, r.board ORDER BY r.ms, r.at) nth FROM members m JOIN runs r ON r.player = m.player JOIN players p ON p.id = r.player WHERE m.code = ?) WHERE nth = 1 ORDER BY ms, at').bind(code)]);
    const tracks = {}; for (const x of r.results) { const t = tracks[x.track] ??= { board: now[x.track]?.board ?? null, players: [], before: {} }; if (x.board === t.board) t.players.push(line(x)); else (t.before[x.board] ??= []).push(line(x)); }
    return json({ ...g, members: m.results, tracks });
  }],
  // one player's laps on a board, newest first: the best one and the latest ones
  ['GET', /^\/players\/([0-9a-f]{20})\/([a-z0-9-]{1,80})$/, async (q, env, id, board) => { const r = await env.DB.prepare('SELECT r.*, p.name, l.run IS NOT NULL AS lap FROM runs r JOIN players p ON p.id = r.player LEFT JOIN laps l ON l.run = r.id WHERE r.player = ? AND r.board = ? ORDER BY r.at DESC').bind(id, board).all(); return json({ runs: r.results.map(x => ({ ...line(x), lap: !!x.lap })) }); }],

  // a finished lap. Sending the same one twice is fine, so the game can try again after a lost connection
  ['POST', /^\/runs$/, async (q, env) => {
    const p = await player(q, env), b = await body(q), D = env.DB, id = String(b.id); if (!/^[0-9a-f-]{36}$/.test(id)) throw new No(400, 'id', 'the lap has no id');
    const all = await boards(env, String(b.board)), track = Object.keys(all).find(t => all[t].board === b.board); if (!track) throw new No(409, 'board', 'this track or its handling has a newer version');
    let d, raw; try { raw = Uint8Array.from(atob(b.lap), c => c.charCodeAt(0)); d = unpack(raw); } catch { throw new No(400, 'lap', 'the recording cannot be read'); }
    const ms = Math.round(b.t * 1000), why = wrong({ t: b.t, s: b.s, d }, all[track].gates); if (why) throw new No(422, 'lap', why);
    const have = await D.prepare('SELECT player FROM runs WHERE id = ?').bind(id).first(); if (have && have.player !== p.id) throw new No(409, 'id', 'this id is taken');
    if (!have) {
      const day = Math.floor(Date.now() / 864e5), n = await D.prepare('UPDATE players SET used = CASE WHEN day = ?1 THEN used + 1 ELSE 1 END, day = ?1 WHERE id = ?2 RETURNING used').bind(day, p.id).first(); if (n.used > PER_DAY) throw new No(429, 'many', 'too many laps today');
      const best = 'SELECT id FROM runs WHERE player = ?1 AND board = ?2 ORDER BY ms, at LIMIT 1', at = Date.now(), top = Number.isFinite(b.top) ? Math.round(Math.min(230, Math.max(0, b.top)) * 10) / 10 : 0;
      await D.batch([D.prepare('INSERT OR IGNORE INTO runs (id, player, track, board, ms, splits, top, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, p.id, track, b.board, ms, JSON.stringify(b.s.map(x => Math.round(x * 1000))), top, at),
        // only the best lap keeps its recording
        D.prepare(`INSERT OR IGNORE INTO laps (run, data) SELECT ?3, ?4 WHERE ?3 = (${best})`).bind(p.id, b.board, id, raw.buffer),
        D.prepare(`DELETE FROM laps WHERE run IN (SELECT id FROM runs WHERE player = ?1 AND board = ?2) AND run != (${best})`).bind(p.id, b.board),
        D.prepare(`DELETE FROM runs WHERE player = ?1 AND board = ?2 AND id != (${best}) AND id NOT IN (SELECT id FROM runs WHERE player = ?1 AND board = ?2 ORDER BY at DESC, id LIMIT ${KEEP})`).bind(p.id, b.board)]);
    }
    const top1 = await D.prepare('SELECT id, ms FROM runs WHERE player = ? AND board = ? ORDER BY ms, at LIMIT 1').bind(p.id, b.board).first(); return json({ best: top1.ms, pb: top1.id === id });
  }],
  // a recorded lap, packed by js/lap.js. It never changes, so it can be kept
  ['GET', /^\/laps\/([0-9a-f-]{36})$/, async (q, env, id) => { const l = await env.DB.prepare('SELECT data FROM laps WHERE run = ?').bind(id).first(); if (!l) throw new No(404, 'lap', 'this lap is gone'); return new Response(new Uint8Array(l.data), { headers: { ...HEAD, 'content-type': 'application/octet-stream', 'cache-control': 'private, max-age=604800, immutable' } }); }],
];

export default {
  async fetch(q, env) {
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD }); const { pathname } = new URL(q.url);
    try { for (const [method, path, go] of ROUTES) { const m = q.method === method && pathname.match(path); if (m) return await go(q, env, ...m.slice(1)); } throw new No(404, 'page', 'not found'); }
    catch (e) { if (e instanceof No) return json({ error: e.message, code: e.code }, e.status); console.error(e.stack); return json({ error: 'something went wrong on the server', code: 'server' }, 500); }
  },
};
