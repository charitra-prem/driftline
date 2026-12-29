// The menus and the results, drawn on the 1920x1080 page. What a row does is decided in main.js; this file is only looks.
import { PAINTS } from './paints.js';
import { cut, fmt, gap, PAL as P, MEDAL, menu, addHit } from './hud.js';
const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export function logo(h, x, y, s) { // y = baseline
  const w = h.text('DRIFT', x, y, s, { f: 0 }), all = w + h.text('LINE', x + w, y, s, { f: 0, c: P.hot }), t = s * .06, Y = y + s * .15;
  h.rect(x + s * .03, Y, all * .62, t, P.hot, 1, 0, .6); h.rect(x + s * .03 + all * .645, Y, all * .16, t, P.white, 1, 0, .6); h.rect(x + s * .03 + all * .83, Y, all * .07, t, P.white, .6, 0, .6); return all;
}
const disc = (h, i, x, y, d, a = 1) => { h.rect(x, y, d, d, MEDAL[i][1], a, d / 2); h.rect(x + d * .2, y + d * .2, d * .6, d * .6, P.ink, .22 * a, d * .3); };

// buttons that work on this screen: [[button, what it does, key it stands for]]
export function hints(h, L, x = 1810, y = 1018) {
  const size = 34; for (const [b, t, k] of [...L].reverse()) { const tw = h.width(t, size), bw = b.length > 1 ? h.width(b, 28) + 26 : 44; x -= tw; h.text(t, x, y + 12, size, { a: .95 }); x -= bw + 12; h.rect(x, y - 22, bw, 44, P.white, .95, b.length > 1 ? 10 : 22); h.text(b, x + bw / 2, y + 10, 30, { al: 'c', c: P.ink, sh: 0 }); if (k) addHit(x - 8, y - 32, tw + bw + 28, 64, { k }); x -= 38; }
}
const medalRow = (h, def, best, x, y, gap, D = 34, s = 34) => { [3, 2, 1, 0].forEach(i => { const got = best != null && best <= def.medals[i]; disc(h, i, x, y, D, got ? 1 : .3); h.text(fmt(def.medals[i]), x + D * 1.3, y + D / 2 + s * .35, s, { mono: 1, a: got ? 1 : .62, sh: 0 }); x += gap; }); };

// The main menu. The car stands on the right, so everything is on the left: one big row, the others below it. d.best: your time on this track
export function title(h, d) {
  const k = ease(d.pt / .35), x = 112, SK = .28; h.k = k; h.fade(0, 0, 1000, 1080, P.ink, .72, 0); h.fade(0, 800, 1920, 280, P.ink, 0, .6, true); h.ox = -50 * (1 - k); logo(h, x, 142, 92);
  let y = 1006 - 124 - (d.items.length - 1) * 82; d.items.forEach((it, i) => {
    const on = i === d.sel, H = i ? 70 : 112, s = i ? 58 : 104, t = it.label.toUpperCase(), w = i ? Math.max(330, h.width(t, s, 0) + 70) : 470, X = x - 8, b = y + H / 2 + s * .355; addHit(x, y, 620, H, { i });
    if (on || !i) h.rect(X, y, w, H, on ? P.hot : P.ink, on ? 1 : .55, 0, SK); h.text(t, X + 34, b, s, { f: 0, a: on || !i ? 1 : .86, sh: on ? 0 : .45 });
    if (it.value) { const vx = X + Math.max(on ? w : 0, h.width(t, s, 0) + 34) + 38; h.rect(vx, y + H / 2 - 7, 14, 14, P.hot, 1, 7); h.text(it.value, vx + 28, y + H / 2 + 13, 36); } y += H + 12;
  });
  h.ox = 50 * (1 - k); const s = Math.min(76, 76 * 760 / h.width(d.def.name, 76, 0)); h.text(d.def.name, 1808, d.best != null ? 958 : 1000, s, { f: 0, al: 'r' }); if (d.best != null) h.text(fmt(d.best), 1808, 1004, 42, { al: 'r', mono: 1, c: P.dim }); addHit(1330, 880, 490, 140, { i: 1 }); h.ox = 0; h.k = 1;
}

// the track picker: a grid of cards, four across
export const COLS = 4;
export function tracks(h, d) {
  const k = ease(d.pt / .3), cw = 416, ph = 234, ch = 318, gx = 28, x0 = 86, y0 = 190, step = ch + 30; h.k = k; h.fade(0, 0, 1920, 1080, P.ink, .84, .84); h.text('Tracks', x0, 128, 92, { f: 0 });
  const n = d.cards.filter(c => !c.add).length, won = d.cards.reduce((a, c) => a + (c.medal != null ? 4 - c.medal : 0), 0); { const t = `${won} of ${n * 4} medals`, w = h.width(t, 40); h.text(t, 1834, 120, 40, { al: 'r', c: P.dim, sh: 0 }); [3, 2, 1, 0].forEach((m, i) => disc(h, m, 1834 - w - 168 + i * 36, 90, 34)); }
  d.cards.forEach((c, i) => {
    const row = Math.floor(i / COLS) - d.top; if (row < 0 || row > 1) return; const on = i === d.sel, x = x0 + (i % COLS) * (cw + gx), y = y0 + row * step + 24 * (1 - k); addHit(x, y, cw, ch, { i });
    if (on) h.rect(x - 7, y - 7, cw + 14, ch + 14, P.hot, 1, 6); h.rect(x, y, cw, ch, on ? P.ink : [.11, .14, .2], 1, 5);
    if (c.add) { h.rect(x + cw / 2 - 44, y + 106 - 7, 88, 14, P.white, .9, 7); h.rect(x + cw / 2 - 7, y + 106 - 44, 14, 88, P.white, .9, 7); }
    else if (!h.picture(c.id, x, y, cw, ph, { r: 5, a: on ? 1 : .86 })) h.rect(x, y, cw, ph, P.white, .06, 5);
    const w = h.width(c.name, 42, 0); h.text(c.name, x + 20, y + ph + 40, Math.min(42, 42 * (cw - 40) / w), { f: 0, sh: 0 }); h.text(c.add ? c.blurb : c.best != null ? fmt(c.best) : 'Not raced yet', x + 20, y + ph + 74, 30, { c: c.best != null ? P.yel : P.dim, sh: 0, mono: c.best != null ? 1 : 0 });
    if (c.medal != null) disc(h, c.medal, x + cw - 56, y + ph + 40, 34); if (c.mine) { const t = 'My map', tw = h.width(t, 28) + 26; h.rect(x + 14, y + 14, tw, 40, P.ink, .85, 3); h.text(t, x + 27, y + 43, 28, { sh: 0 }); }
  });
  const rows = Math.ceil(d.cards.length / COLS); if (rows > 2) { const H = 2 * step - 30, b = H * 2 / rows; h.rect(1864, y0, 8, H, P.white, .15, 4); h.rect(1864, y0 + (H - b) * d.top / (rows - 2), 8, b, P.white, .7, 4); }
  const c = d.cards[d.sel]; h.rect(x0, 900, 1748, 2, P.white, .16); if (c && !c.add) { h.text(c.blurb, x0, 956, 38, { sh: 0 }); medalRow(h, c, c.best, x0, 990, 170); } else if (c) h.text(d.addText, x0, 956, 38, { sh: 0 });
  hints(h, d.hints, 1834, 1008); h.k = 1;
}

export function settings(h, d) {
  const k = ease(d.pt / .25), w = 1080, x = 960 - w / 2, y = 150 + 24 * (1 - k); h.k = k; h.rect(x, y, w, 780, P.ink, .9, 6); h.text('Settings', x + 54, y + 98, 84, { f: 0 });
  const on = d.sel === 0, tw = (w - 96) / d.tabs.length; if (on) h.rect(x + 42, y + 130, w - 84, 82, P.white, .14, 4);
  d.tabs.forEach((t, i) => { const X = x + 48 + i * tw, cur = i === d.tab; if (cur) h.rect(X, y + 136, tw, 70, on ? P.hot : P.white, on ? 1 : .2, 3); h.text(t, X + tw / 2, y + 185, 42, { f: cur ? 0 : 1, al: 'c', a: cur ? 1 : .75, sh: 0 }); addHit(X, y + 136, tw, 70, { tab: i }); });
  menu(h, d.items.slice(1), d.sel - 1, x + 48, y + 236, w - 106, { first: 1 }); hints(h, d.hints, x + w - 48, y + 728); if (d.foot) h.text(d.foot, x + 54, y + 740, 34, { c: P.dim, sh: 0 }); h.k = 1;
}

export function controls(h, d) {
  const k = ease(d.pt / .25), y = 90 + 24 * (1 - k); h.k = k; h.rect(130, y, 1660, 900, d.vr ? [.051, .078, .125] : P.ink, d.vr ? 1 : .93, 6); h.text('How to drive', 190, y + 98, 84, { f: 0 });
  if (d.vr) h.picture('controls', 1920 / 2 - 640, y + 108, 1280, 720, { r: 0 }); else d.keys.forEach(([a, b], i) => { const Y = y + 150 + i * 76; h.rect(190, Y, 520, 62, P.white, .1, 3); h.text(a, 450, Y + 44, 40, { al: 'c', sh: 0 }); h.text(b, 750, Y + 44, 42, { sh: 0 }); });
  hints(h, d.hints, 1740, y + 850); h.k = 1;
}

export function paused(h, d) {
  const k = ease(d.pt / .2), w = 700, x = 960 - w / 2, y = 150 + 24 * (1 - k), H = 224 + d.items.length * 82; h.k = k; h.rect(x, y, w, H, P.ink, .9, 6); h.text('Paused', x + 48, y + 100, 88, { f: 0 }); h.text(d.def.name, x + 50, y + 154, 40, { c: P.dim, sh: 0 }); h.text(fmt(Math.max(0, d.time)), x + w - 48, y + 154, 44, { f: 0, al: 'r', mono: 1, sh: 0 });
  menu(h, d.items, d.sel, x + 44, y + 190, w - 98, { step: 82, s: 46 }); h.k = 1;
}

export function results(h, d) {
  const R = d.result, t = d.t, k = ease((t - .6) / .4), a = k; if (k <= 0) return; h.k = a; h.fade(900, 0, 1020, 1080, P.ink, 0, .7);
  const x = 1090, y = 96, w = 740; h.ox = 80 * (1 - k); h.rect(x, y, w, 888, P.ink, .9, 6); h.text(d.def.name, x + 48, y + 66, 40, { c: P.dim, sh: 0 }); h.text(fmt(R.t), x + 44, y + 192, 146, { f: 0, mono: 1 });
  if (R.pb) { const s = R.d == null ? 'First time set' : 'New best   ' + fmt(R.d, 1); h.rect(x + 48, y + 216, h.width(s, 40, 0) + 40, 56, P.good, 1, 3); h.text(s, x + 68, y + 258, 40, { f: 0, c: P.ink, sh: 0 }); } else h.text(fmt(R.d, 1) + ' to your best', x + 48, y + 258, 42, { c: P.bad, sh: 0 });
  h.text(Math.round(R.v * 3.6) + ' km/h top speed', x + w - 48, y + 258, 34, { al: 'r', c: P.dim, sh: 0 });
  // medals arrive one after the other
  [3, 2, 1, 0].forEach((m, i) => { const X = x + 48 + i * 166, got = R.m <= m, q = ease((t - 1.1 - i * .22) / .25), D = 84 * (got ? 1 + .35 * Math.sin(Math.PI * q) : 1), cx = X + 73, cy = y + 350; h.rect(cx - 42, cy - 42, 84, 84, P.white, .1, 42); if (got && q > 0) disc(h, m, cx - D / 2, cy - D / 2, D, q); h.text(MEDAL[m][0], cx, y + 436, 34, { al: 'c', a: got ? 1 : .6, sh: 0 }); h.text(fmt(d.def.medals[m]), cx, y + 472, 32, { al: 'c', mono: 1, c: P.dim, a: got ? 1 : .8, sh: 0 }); });
  menu(h, d.items, d.sel, x + 44, y + 510, w - 98, d.items.length > 4 ? { step: 65, s: 42 } : { step: 78, s: 46 }); hints(h, d.hints, x + w - 48, y + 850); h.ox = 0;
  // time at each checkpoint, next to the best run before this one
  const S = R.s.slice(0, -1), n = Math.min(d.friends ? 5 : 9, S.length); if (d.friends) finishBoard(h, d.friends, 90, 96, 560, 80 * (1 - k)); if (n) { const X = 90, W = R.old?.length ? 560 : 330, H = 104 + n * 62, Y = 984 - H; h.ox = -80 * (1 - k); h.rect(X, Y, W, H, P.ink, .84, 6); h.text('Checkpoints', X + 36, Y + 64, 46, { f: 0, sh: 0 }); S.slice(-n).forEach((v, j) => { const i = S.length - n + j, yy = Y + 122 + j * 62, o = R.old?.[i]; h.text(String(i + 1), X + 40, yy, 38, { c: P.dim, sh: 0 }); h.text(fmt(v), X + 110, yy, 42, { mono: 1, sh: 0 }); if (o != null) h.text(fmt(v - o, 1), X + W - 36, yy, 42, { al: 'r', mono: 1, c: v <= o ? P.good : P.bad, sh: 0 }); }); h.ox = 0; }
  h.k = 1;
}

// a line of a board: place, name, time. The player's own line is marked

function boardLine(h, r, x, y, w, H, { on = false, s = 42 } = {}) {
  const b = y + H / 2 + s * .35; h.rect(x, y, w, H, on ? P.hot : P.white, on ? 1 : r.me ? .2 : .05, 3); h.text(r.n ? String(r.n) : '-', x + 44, b, s, { f: 0, al: 'c', c: on || r.n !== 1 ? P.white : P.yel, a: r.n ? 1 : .5, sh: 0 });
  const rgb = PAINTS[r.car]?.[2].match(/\w\w/g).map(v => parseInt(v, 16) / 255), nx = rgb ? 130 : 92; if (rgb) { h.rect(x + 86, y + H / 2 - s * .36, 26, s * .72, P.ink, .5, 5); h.rect(x + 89, y + H / 2 - s * .36 + 3, 20, s * .72 - 6, rgb, 1, 3); }
  const t = r.t != null ? fmt(r.t) : 'No time yet', tw = h.width(t, s) + 24; h.text(cut(h, r.me ? r.name + ' (you)' : r.name, s, w - nx - 28 - tw - (r.gap ? 190 : 0)), x + nx, b, s, { a: r.t != null ? 1 : .6, sh: 0 });
  if (r.gap) h.text(r.gap, x + w - 28 - tw, b, s * .86, { al: 'r', c: on ? P.white : P.dim, sh: 0 }); h.text(t, x + w - 28, b, s, { al: 'r', mono: r.t != null ? 1 : 0, a: r.t != null ? 1 : .6, sh: 0 });
}
function finishBoard(h, d, x, y, w, slide) { // the lines around the player
  h.ox = -slide; h.rect(x, y, w, 146 + Math.min(5, d.lines.length) * 58, P.ink, .88, 6); h.text(cut(h, d.group, 46, w - 72), x + 36, y + 64, 46, { f: 0, sh: 0 }); h.text(d.say, x + 36, y + 106, 34, { c: d.at ? P.dim : P.good, sh: 0 });
  const first = Math.max(0, Math.min(d.lines.length - 5, d.at - 2)); d.lines.slice(first, first + 5).forEach((r, i) => boardLine(h, r, x + 20, y + 126 + i * 58, w - 40, 52, { s: 38 })); h.ox = 0;
}

// friends: the board of one track, and what is new
export function friends(h, d) {
  const k = ease(d.pt / .3), y0 = 190 + 24 * (1 - k); h.k = k; h.fade(0, 0, 1920, 1080, P.ink, .86, .86); h.text('Friends', 86, 128, 92, { f: 0 }); if (d.group) h.text(d.group, 1834, 120, 46, { al: 'r', c: P.dim, sh: 0 });
  if (!d.ready) { const L = d.named ? ['Make a group, or open the link a friend sent you.', 'That happens on the start page.'] : ['Race the ghosts of your friends, whenever you like.', 'First choose a name on the start page. You can type there.']; L.forEach((t, i) => h.text(t, 960, 480 + i * 64, 50, { al: 'c', c: i ? P.dim : P.white, sh: 0 })); hints(h, d.hints, 1834, 1008); h.k = 1; return; }
  const W = 1130, wide = d.news.length ? W : 1748; // the track, with arrows
  h.rect(86, y0, wide, 116, P.ink, .9, 5); h.picture(d.id, 94, y0 + 8, 178, 100, { r: 4 }); h.text(d.track, 300, y0 + 76, 60, { f: 0, sh: 0 }); h.text(`${d.n + 1} of ${d.of}`, 86 + wide - 190, y0 + 72, 38, { al: 'r', c: P.dim, sh: 0 }); for (const [t, x, key] of [['<', 86 + wide - 130, 'left'], ['>', 86 + wide - 60, 'right']]) { h.rect(x - 28, y0 + 28, 56, 60, P.white, .12, 3); h.text(t, x, y0 + 74, 48, { f: 0, al: 'c', sh: 0 }); addHit(x - 34, y0 + 14, 68, 88, { k: key }); }
  const top = d.lines[0]?.ms, rows = 9, first = Math.max(0, Math.min(d.lines.length - rows, d.sel - 4)); d.lines.slice(first, first + rows).forEach((r, j) => { const i = first + j, y = y0 + 134 + j * 72; addHit(86, y, wide, 64, { i }); boardLine(h, { ...r, n: r.ms != null ? i + 1 : 0, t: r.ms != null ? r.ms / 1000 : null, gap: i && r.ms != null ? fmt((r.ms - top) / 1000, 1) : '' }, 86, y, wide, 64, { on: i === d.sel }); });
  if (!d.lines.length) h.text(d.loading ? 'Loading the times' : d.error || 'Nobody is here yet', 86, y0 + 190, 42, { c: P.dim, sh: 0 }); else if (d.lines.length === 1) h.text('Only you so far. Copy the invite link on the start page and send it to a friend.', 86, y0 + 260, 40, { c: P.dim, sh: 0 }); else if (d.error) h.text(cut(h, d.error, 34, 1100), 86, 1012, 34, { c: P.dim, sh: 0 });
  if (d.news.length) { const x = 86 + W + 28, w = 1748 - W - 28; h.text('Since you were here', x, y0 + 40, 46, { f: 0, sh: 0 }); d.news.slice(0, 6).forEach((n, i) => { const y = y0 + 66 + i * 112; h.rect(x, y, w, 100, P.white, .07, 4); h.text(cut(h, n.name, 40, w - 170), x + 24, y + 45, 40, { sh: 0 }); h.text(gap(n.by / 1000), x + w - 24, y + 45, 38, { al: 'r', c: P.bad, sh: 0 }); h.text('beat you on ' + n.on, x + 24, y + 82, 32, { c: P.dim, sh: 0 }); }); }
  hints(h, d.hints, 1834, 1008); h.k = 1;
}

export function loading(h, d) {
  h.rect(0, 0, 1920, 1080, P.ink); h.picture(d.id, 0, 0, 1920, 1080, { r: 0, a: .5 }); h.fade(0, 380, 1920, 700, P.ink, 0, .95, true);
  h.text(d.name, 110, 860, 110, { f: 0 }); h.text(d.blurb, 114, 916, 42, { c: P.dim }); h.rect(114, 968, 1692, 12, P.white, .2, 6); h.rect(114, 968, Math.max(12, 1692 * d.p), 12, P.hot, 1, 6); h.text(d.tip, 114, 1030, 36, { c: P.dim, sh: 0 });
}

// the keys, over the first few races on a computer
export function keyLine(h, a) {
  const L = [['\u2191', 'Gas'], ['\u2190 \u2192', 'Steer'], ['\u2193', 'Brake'], ['R', 'Checkpoint'], ['Backspace', 'Restart'], ['Esc', 'Pause']], bw = t => Math.max(48, h.width(t, 32) + 26), all = L.reduce((w, [k, t]) => w + bw(k) + 12 + h.width(t, 36) + 40, -40); let x = 960 - all / 2;
  h.rect(x - 32, 176, all + 64, 72, P.ink, .72 * a, 4); for (const [k, t] of L) { const w = bw(k); h.rect(x, 189, w, 46, P.white, .95 * a, 8); h.text(k, x + w / 2, 223, 32, { al: 'c', c: P.ink, a, sh: 0 }); x += w + 12; x += h.text(t, x, 225, 36, { a, sh: 0 }) + 40; }
}

export function starting(h, d) { h.k = d.a; h.fade(0, 560, 1920, 520, P.ink, 0, .8, true); h.text(d.def.name, 90, 760, 110, { f: 0 }); h.text(d.def.blurb, 94, 816, 40, {}); if (!d.group) medalRow(h, d.def, 0, 94, 838, 170); h.k = 1; } // with friends to race, their times are on the left instead
