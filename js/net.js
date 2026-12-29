// Friends: the player, their groups, times per track and recorded laps on the score server (server/).
// Nothing here ever throws at the game or makes it wait: laps are kept on this device until they have been sent.
// Without a server address, or before the player has chosen a name, nothing leaves the device.
import { BOARDS } from './boards.js';
import { pack, unpack, wrong } from './lap.js';
import { freePaint, isPaint, NAMES } from './paints.js';
import { log } from './report.js';

const SERVER = 'https://driftline.charitraarora.workers.dev'; // the address of the score server, without a slash at the end. Empty: friends are switched off
const local = ['localhost', '127.0.0.1'].includes(location.hostname), query = new URLSearchParams(location.search);
const server = local ? query.get('server') || '' : SERVER; // on a developer's computer only a server named in the address, so tests never reach the real one. Never elsewhere: a link could then collect player keys
export const online = !!server;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem('driftline.' + k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem('driftline.' + k, JSON.stringify(v)); return true; } catch { return false; } };
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
// key: the player's secret, it stays on this device. groups: [{ code, name }], group: the code of the one shown. seen: when the player last looked at the news. car: the colour of their car. taken: per group, the colours of the others
const my = Object.assign({ key: null, id: null, name: '', groups: [], group: null, seen: 0, car: null, taken: {} }, read('net', {})), save = () => write('net', my);
export const state = { my, board: null, error: null, invite: null, host: null, by: null, moved: null }; // board: the group as the server last sent it. invite: a group code from the link, not joined yet, host: that group, and by: the start of the id of whoever sent the link. moved: { name, car }, the friend whose colour made yours change
{ const c = (query.get('group') || '').toUpperCase(), by = query.get('by') || ''; if (/^[0-9a-f]{8}$/.test(by)) state.by = by; if (online && /^[A-Z0-9]{8}$/.test(c) && !my.groups.some(g => g.code === c)) state.invite = c; else if (my.groups.some(g => g.code === c)) { my.group = c; save(); } }

const watchers = new Set(); export const onChange = f => { watchers.add(f); return () => watchers.delete(f); };
const changed = () => { for (const f of watchers) try { f(state); } catch (e) { log('ERROR in friends', e); } };

async function ask(method, path, data, how = 'json') {
  if (!online) throw new Error('friends are switched off');
  const lost = () => { throw new Error('I can\'t reach the score server. Check your connection and try again.'); }, r = await fetch(server + path, { method, headers: { ...(my.key && { authorization: 'Bearer ' + my.key }), ...(data && { 'content-type': 'application/json' }) }, body: data && JSON.stringify(data), signal: AbortSignal.timeout(15000) }).catch(lost);
  if (r.ok) return how === 'json' ? r.json() : new Uint8Array(await r.arrayBuffer()); const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.error || 'the score server answered ' + r.status), { status: r.status, code: e.code });
}

// --- the player and their groups. These may fail: whoever calls them shows the error to the player
export async function setName(name) { my.key ??= hex(32); save(); const p = await ask('PUT', '/me', { name, ...(my.car && { car: my.car }) }); my.id = p.id; my.name = p.name; save(); if (state.invite) await joinGroup(state.invite).catch(e => { state.error = e.message; }); changed(); send(); return p; }
// name, car and the group in the link in one go, for the welcome screen. It fails when any part of it fails, and can then simply be tried again
export async function enroll(name = my.name) { state.error = null; if (name !== my.name || !my.id) await setName(name); else if (state.invite) await joinGroup(state.invite); if (state.invite) throw new Error(state.error || 'That did not work. Try again.'); }
// a group to invite friends to: the one on show, or a new one named after the player
export const myGroup = async () => my.group || (await makeGroup(`${my.name}'s friends`)).code;
// the group in the link, so the player can see who invites them before joining
export const peek = () => state.invite && !state.host ? ask('GET', '/groups/' + state.invite).then(g => { state.host = g; state.error = null; }, e => { if (e.status === 404) { state.invite = null; state.error = 'This invite link no longer works. Ask your friend for a new one.'; } else state.error = e.message; }).then(changed) : Promise.resolve();
const enter = g => { my.groups = [...my.groups.filter(x => x.code !== g.code), g]; my.group = g.code; if (state.invite === g.code) state.invite = null; save(); state.board = null; changed(); return refresh().then(() => g); };
export const makeGroup = async name => enter(await ask('POST', '/groups', { name }));
export const joinGroup = async code => enter(await ask('PUT', `/groups/${code}/me`));
export async function leaveGroup(code) { await ask('DELETE', `/groups/${code}/me`); my.groups = my.groups.filter(g => g.code !== code); delete my.taken[code]; if (my.group === code) my.group = my.groups[0]?.code ?? null; save(); state.board = null; changed(); return refresh(); }
export function showGroup(code) { if (!my.groups.some(g => g.code === code)) return; my.group = code; save(); state.board = null; changed(); return refresh(); }
// The link friends open: into the group, and with a track straight to that one
export const inviteLink = (track, code = my.group) => { const u = new URL('./', location.href); u.searchParams.set('group', code); if (my.id) u.searchParams.set('by', my.id.slice(0, 8)); if (BOARDS[track]) u.searchParams.set('track', track); return u.href; };
// deletes the player and all their laps on the server, and forgets them here. Best times on this device stay
export async function deleteMe() { await ask('DELETE', '/me'); Object.assign(my, { key: null, id: null, name: '', groups: [], group: null, seen: 0, taken: {} }); box = []; keepBox(); save(); state.board = null; changed(); }

// --- car colours: everyone in a group has their own
const members = () => state.board?.members || (state.invite && state.host?.members) || []; // before joining: the group that the link leads to
export const inviter = () => state.by && state.host?.members.find(m => m.id.startsWith(state.by)) || null;
// a player's colour. Someone whose game is too old to say gets one that is free, the same on every device
export function carOf(id) {
  if (id === my.id && my.car) return my.car; const M = members(), m = M.find(m => m.id === id); if (isPaint(m?.car)) return m.car; if (!m) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return NAMES[h % NAMES.length]; }
  const used = M.map(m => m.car).filter(isPaint); for (const x of M) if (!isPaint(x.car)) { const c = freePaint(used) ?? NAMES[used.length % NAMES.length]; if (x === m) return c; used.push(c); } return NAMES[0];
}
// the friend in the group on show who has this colour, or undefined. With more friends than colours, all may be shared
export const driverOf = c => { const M = members().filter(m => m.id !== my.id), all = new Set(M.map(m => m.car)); return NAMES.every(n => all.has(n) || n === my.car) ? undefined : M.find(m => m.car === c); };
export function useCar(car) { if (car === my.car) return; my.car = car; state.moved = null; save(); changed(); tellCar(); }
const tellCar = () => { const m = members().find(m => m.id === my.id); if (!m || !('car' in m) || m.car === my.car) return; const car = my.car; ask('PUT', '/me', { name: my.name, car }).then(() => { m.car = car; if (my.car !== car) tellCar(); }, e => log('friends: the car colour is waiting,', e)); }; // tried again with every look at the board
// Two with the same colour: whoever joined the group later gets a free one, if possible one that is free in all of their groups
let hopped = false; // with every colour taken in one group or another: only once per visit, not back and forth
function settle(b) {
  if (!my.car) return; const M = b.members, at = M.findIndex(m => m.id === my.id), cars = M.filter(m => m.id !== my.id).map(m => m.car).filter(isPaint); if (at < 0) return; my.taken[b.code] = cars;
  const other = M.slice(0, at).find(m => m.car === my.car), c = other && (freePaint(Object.values(my.taken).flat()) ?? (hopped ? null : freePaint(cars))); if (c) { hopped = true; state.moved = { name: other.name, car: my.car }; my.car = c; } save(); tellCar();
}

// --- times
let busy = null, again = false;
export function refresh() { // -> never fails, state.error says what went wrong
  if (!online || !my.group) return Promise.resolve(); if (busy) { again = true; return busy; } const code = my.group;
  return busy = ask('GET', '/groups/' + code).then(b => { if (my.group === code) { state.board = b; state.error = null; settle(b); catchUp(); } }, e => { state.error = e.message; log('friends: no times,', e); }).then(() => { busy = null; changed(); if (again) { again = false; return refresh(); } });
}
export const isTrack = id => Object.hasOwn(BOARDS, id ?? '');
// The board of a track: one line per player, fastest first. { player, name, run, ms, splits, top, at, me }
export const times = (track, b = state.board) => (b?.tracks[track]?.board === BOARDS[track]?.board && b?.tracks[track]?.players || []).map(r => ({ ...r, me: r.player === my.id, car: carOf(r.player) }));
// the same, then the friends in the group without a time: { player, name, me }
export const everyone = track => { const T = times(track); return [...T, ...(state.board?.members || []).filter(m => !T.some(r => r.player === m.id)).map(m => ({ player: m.id, name: m.name, me: m.id === my.id, car: carOf(m.id) }))]; };
// Who beat the player since they last looked: [{ track, player, name, ms, by, at, run }], newest first. Call `newsSeen` once it has been shown
export const news = () => Object.keys(BOARDS).flatMap(track => { const T = times(track), me = T.find(r => r.me); return me ? T.filter(r => !r.me && r.ms < me.ms && r.at > Math.max(my.seen, me.at)).map(r => ({ track, player: r.player, name: r.name, run: r.run, ms: r.ms, by: me.ms - r.ms, at: r.at })) : []; }).sort((a, b) => b.at - a.at);
export const newsSeen = () => { my.seen = Math.max(my.seen, ...Object.keys(BOARDS).flatMap(t => times(t).map(r => r.at))); save(); };
// a player's laps on a track, newest first
export const history = async (track, player = my.id) => (await ask('GET', `/players/${player}/${BOARDS[track].board}`)).runs;

// --- recorded laps of others
const laps = new Map();
// -> { t, s, d, name, player, run } in the shape the game uses for its own best lap, or null
export async function lapOf(r) {
  if (!laps.has(r.run)) { if (laps.size > 30) laps.delete(laps.keys().next().value); laps.set(r.run, ask('GET', '/laps/' + r.run, null, 'bytes').then(unpack)); }
  try { return { t: r.ms / 1000, s: r.splits.map(x => x / 1000), d: await laps.get(r.run), name: r.name, player: r.player, run: r.run }; } catch (e) { laps.delete(r.run); log('friends: no lap,', e); return null; }
}
// The friend to race on this track: the next one up. Without a time of your own, the slowest one. Null when you lead or nobody has raced
export const nextUp = track => { const T = times(track), i = T.findIndex(r => r.me); return (i < 0 ? T.at(-1) : T[i - 1]) || null; };

// --- sending laps. The outbox holds laps that the server has not confirmed yet
let box = read('outbox', []), sending = false, timer = 0, pause = 5e3; if (!Array.isArray(box)) box = [];
const live = r => Object.values(BOARDS).some(b => b.board === r.board);
function keepBox() { // before there is a name only the best lap of each track is worth keeping. When storage is full the slowest go first
  if (!my.name) box = box.filter(r => !box.some(o => o.board === r.board && o.t < r.t));
  const spare = r => box.filter(o => o.board === r.board && o.t < r.t).length; while (box.length > 12 || !write('outbox', box)) { if (!box.length) break; let k = 0; box.forEach((r, i) => { if (spare(r) > spare(box[k])) k = i; }); box.splice(k, 1); }
}
// every finished lap. `d` as in lap.js, `s` the time at each gate, `top` the top speed in m/s
export function finished({ track, t, s, d, top = 0 }) {
  if (!online || !BOARDS[track]) return; tried.add(track + Math.round(t * 1000)); const why = wrong({ t, s, d }, BOARDS[track].gates); if (why) { log('friends: this lap does not count,', why); return; }
  const b = pack(d); let lap = ''; for (let i = 0; i < b.length; i += 8192) lap += String.fromCharCode(...b.subarray(i, i + 8192));
  box.push({ id: crypto.randomUUID(), board: BOARDS[track].board, t: Math.round(t * 1000) / 1000, s: s.map(x => Math.round(x * 1000) / 1000), top, lap: btoa(lap) }); keepBox(); send();
}
export const waiting = () => box.length;
// The best laps the game keeps on this device (app/race.js). One that the board doesn't have, because it is from before there were friends or never arrived, is sent now
const tried = new Set(); export const saved = track => { const L = read('best2.' + track, null); return L?.t > 0 && Array.isArray(L.d) ? L : null; };
const missing = track => { const L = saved(track), r = times(track).find(r => r.me); return L && !(r?.ms <= Math.round(L.t * 1000)) ? L : null; };
function catchUp() {
  for (const track of Object.keys(BOARDS)) { const L = missing(track); if (!L || tried.has(track + Math.round(L.t * 1000)) || box.some(r => r.board === BOARDS[track].board && r.t <= L.t + .001)) continue; let top = 0; for (let i = 7; i < L.d.length; i += 7) { const v = Math.hypot(L.d[i] - L.d[i - 7], L.d[i + 1] - L.d[i - 6], L.d[i + 2] - L.d[i - 5]) * 20; if (v < 125) top = Math.max(top, v); } finished({ track, t: L.t, s: L.s, d: L.d, top }); }
}
// a best time on this device that can't go on the board, because it was driven before the track changed
export const tooOld = track => { const L = missing(track); return !!L && !!wrong(L, BOARDS[track].gates); };
export async function send() {
  if (!online || !my.name || sending) return; sending = true; clearTimeout(timer); let sent = 0; box = box.filter(live);
  while (box.length) {
    const r = box[0]; try { await ask('POST', '/runs', r); sent++; } catch (e) { if (!(e.status >= 400 && e.status < 500) || [401, 403, 408, 409, 429].includes(e.status) && e.code !== 'id') { log('friends: a lap is waiting,', e); if (e.code === 'board') { box.push(box.shift()); } pause = Math.min(pause * 2, 6e5); timer = setTimeout(send, pause); break; } log('friends: a lap was refused,', e); }
    box = box.filter(x => x !== r); keepBox(); pause = 5e3;
  }
  sending = false; if (sent) { await refresh(); }
}
// A group this player was put in from elsewhere: it is added here and shown, unless a link just named another one
async function findGroups() {
  if (!my.name) return; const named = query.has('group'), g = await ask('GET', '/me').catch(e => { log('friends: could not look for groups,', e); }), more = g?.groups.filter(x => !my.groups.some(y => y.code === x.code)) || []; if (!more.length) return;
  my.groups = [...my.groups, ...more]; if (named) { save(); changed(); return; } my.group = more.at(-1).code; save(); state.board = null; changed(); return refresh();
}
if (online) { addEventListener('online', () => { pause = 5e3; send(); peek(); }); refresh(); send(); peek(); findGroups(); }
