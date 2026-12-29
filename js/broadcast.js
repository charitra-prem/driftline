// The graphics of the highlights on the 1920x1080 page: the wipe between clips, the caption, and what is around the picture.
import { PAL as P, addHit, fmt } from './hud.js';
import { hints, logo } from './screens.js';
const ease = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3, SK = .28; // SK: how far everything leans, like the lettering

// 0 to 1: closes over the picture from the left. 1 to 2: leaves it to the right
export function wipe(h, k) {
  if (!k) return; const L = 2700, Y = -20 - 540 * (h.tall - 1), T = 1080 - 2 * Y, x = -3300 + 2750 * k + SK * (Y + 20); h.rect(x - 150, Y, 90, T, P.white, 1, 0, SK); h.rect(x - 40, Y, L, T, P.ink, 1, 0, SK); h.rect(x + L - 20, Y, 130, T, P.hot, 1, 0, SK); h.rect(x + L + 130, Y, 40, T, P.white, 1, 0, SK);
}
// what the clip shows: the number in the colour block, what it is and whose lap next to it. k 0 to 1 slides it in
export function caption(h, c, x, y, k, s = 1) {
  if (k <= 0) return; const e = ease(k), was = h.ox, wk = h.k, H = 92 * s, a = c.value || fmt(c.time), w1 = h.width(a, 58 * s, 0) + 56 * s, line = c.sub ? `${c.name}, ${c.sub}` : c.name, w2 = Math.max(h.width(c.label, 40 * s, 0), h.width(line, 30 * s)) + 64 * s; h.k = wk * Math.min(1, k * 2); h.ox = was - 60 * (1 - e);
  h.rect(x + w1 - 2, y, w2 * e, H, P.ink, .9, 0, SK); h.rect(x, y, w1, H, P.hot, 1, 0, SK); h.text(a, x + 34 * s, y + 66 * s, 58 * s, { f: 0, sh: 0 }); if (e > .5) { h.k = wk * (e - .5) * 2; h.text(c.label, x + w1 + 36 * s, y + 43 * s, 40 * s, { f: 0, sh: 0 }); h.text(line, x + w1 + 28 * s, y + 77 * s, 30 * s, { c: P.dim, sh: 0 }); } h.ox = was; h.k = wk;
}
// the highlights of one lap, over the whole picture. d: { clip, i, list, end, name, time, total, by, vs, speed, frac, marks, def, hints, bare: only the shade, phones show the words themselves (app/sheet.js) }
export function highlights(h, d) {
  addHit(0, 0, 1920, 1080, { k: 'ok' }); const c = d.clip; h.fade(0, 0, 1920, 210, P.ink, .7, 0, true); h.fade(0, 700, 1920, 380, P.ink, 0, .8, true); if (d.bare) { if (d.end) h.fade(0, 0, 1920, 1080, P.ink, .6, .6); return; } logo(h, 84, 112, 62); h.text(d.def.name, 420, 112, 52, { f: 0 }); h.text(d.name, 420 + h.width(d.def.name, 52, 0) + 26, 112, 46, { c: P.dim });
  if (d.end) { const k = d.end, e = ease(k / .5); h.fade(0, 0, 1920, 1080, P.ink, .62 * e, .62 * e); h.k = e; h.ox = -80 * (1 - e); h.text(d.name, 160, 440, 84, { f: 0 }); h.text(fmt(d.total), 150, 660, 250, { f: 0, mono: 1 }); h.rect(156, 700, 460, 16, P.hot, 1, 0, .6); h.rect(630, 700, 120, 16, P.white, 1, 0, .6); if (d.vs) h.text(`${fmt(Math.abs(d.by))} ${d.by <= 0 ? 'ahead of' : 'behind'} ${d.vs}`, 160, 790, 54, { c: d.by <= 0 ? P.good : P.bad }); h.ox = 0; h.k = 1; hints(h, d.hints); return; }
  h.text(fmt(d.time), 1836, 116, 78, { f: 0, al: 'r', mono: 1 }); if (c.rate < .7) { h.rect(1556, 140, 280, 46, P.white, .92, 0, 0); h.text('Slow motion', 1696, 175, 36, { f: 0, al: 'c', c: P.ink, sh: 0 }); }
  caption(h, { ...c, name: d.name, time: d.total }, 90, 800, Math.min((c.age - .4) / .5, (c.to - c.t) / .5), 1.5); h.text(String(Math.round(d.speed * 3.6)), 1730, 936, 130, { f: 0, al: 'r', mono: 1 }); h.text('km/h', 1746, 936, 42, { c: P.dim });
  const w = 1180, x = 90, y = 1002; h.rect(x, y, w, 7, P.white, .25); h.rect(x, y, Math.max(7, w * d.frac), 7, P.hot); d.marks.forEach((f, i) => h.rect(x + w * f - 5, y - 7, 11, 21, i === d.i ? P.hot : P.white, i <= d.i ? 1 : .6, 0, 0)); hints(h, d.hints);
}
