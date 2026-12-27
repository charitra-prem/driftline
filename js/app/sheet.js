// The game's own menus on phones: pause, finish, settings and how to drive, as part of the web page instead of drawn on the picture.
// So the text has a size a phone can show, rows are as big as a thumb and long pages scroll. The rows are the same as everywhere, from pages.js.
import { MEDAL, fmt } from '../hud.js';
import { PAINTS } from '../paints.js';
import { $, g, input, snd } from './core.js';

const box = $('sheet'), el = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids.filter(k => k != null)); return e; };
const label = (e, t) => { e.setAttribute('aria-label', t); return e; }, icon = d => { const s = el('span', { className: 'ic', ariaHidden: 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; return s; };
const BACK = 'M15 5l-7 7 7 7', NEXT = 'M9 5l7 7-7 7', PLAY = 'M8 5l11 7-11 7z';
let now = null, built = '', live = []; // now: what pages.js wants shown; built: what is on the page; live: what changes on it without building it again

// Everything answers inside the touch itself, because sharing and asking for tilt are only allowed there
const press = f => { input.mode = 'touch'; snd.ui(1); input.tap('tick'); f(); }, row = i => now.items[i];
const button = (cls, go, ...kids) => el('button', { className: cls, onclick: () => press(go) }, ...kids);
const push = i => () => { g.menuSel = i; row(i).go(); }, step = (i, d) => () => { g.menuSel = i; row(i).adj(d); };

// drags a value to where the finger is: rows only know steps, so it takes steps until the next one would lead away
function slide(i, to) { for (let n = 0; n < 60; n++) { const at = now.fresh()[i].bar, d = Math.sign(to - at); if (!d) return; row(i).adj(d); const next = now.fresh()[i].bar; if (Math.abs(next - to) >= Math.abs(at - to)) { if (next !== at) row(i).adj(-d); return; } } }
function setting(it, i) {
  const name = el('span', { className: 'name', textContent: it.label }), val = el('span', { className: 'val' }), r = el('div', { className: 'set' }, name); r.dataset.i = i; live.push(() => { val.textContent = row(i).value ?? ''; });
  if (it.bar != null) { const s = label(el('input', { type: 'range', min: 0, max: 1, step: .01 }), it.label); s.oninput = () => { input.mode = 'touch'; slide(i, +s.value); }; live.push(() => { const v = row(i).bar; if (document.activeElement !== s || !s.matches(':active')) s.value = v; s.style.setProperty('--at', v * 100 + '%'); s.setAttribute('aria-valuetext', row(i).value); }); s.onchange = () => { s.blur(); }; r.append(s, val); r.classList.add('bar'); }
  else if (it.adj) r.append(el('span', { className: 'step' }, label(button('', step(i, -1), icon(BACK)), it.label + ', previous'), val, label(button('', step(i, 1), icon(NEXT)), it.label + ', next')));
  else if (it.go) { const b = button('set', push(i), name, val, icon(NEXT)); b.dataset.i = i; return b; } else r.append(val);
  return r;
}
const action = (it, i) => { const b = button(it.main || i === 0 ? 'act main' : 'act', push(i), el('b', { textContent: it.label })); b.dataset.i = i; if (it.value) { const s = el('span'); live.push(() => { s.textContent = row(i).value ?? ''; }); b.append(s); } return b; };
const actions = d => el('div', { className: 'acts' }, ...d.items.map(action), ...(d.more || []).map(([t, go]) => button('act', go, el('b', { textContent: t }))));
const head = (d, ...kids) => el('header', {}, label(button('back', d.back, icon(BACK)), 'Back'), ...kids);

const PAGES = {
  pause: d => [el('div', { className: 'side' }, el('h2', { textContent: 'Paused' }), el('p', { textContent: d.def.name }), el('p', { className: 'time', textContent: fmt(Math.max(0, d.time)) })), actions(d)],
  finish: d => {
    const R = d.result, good = R.pb || R.d <= 0, S = R.s.slice(0, -1), F = d.friends;
    return [el('div', { className: 'side' }, el('p', { textContent: d.def.name }), el('h2', { className: 'time', textContent: fmt(R.t) }), el('p', { className: good ? 'badge good' : 'badge', textContent: R.pb ? R.d == null ? 'First time set' : 'New best ' + fmt(R.d, 1) : fmt(R.d, 1) + ' to your best' }),
      F && el('div', { className: 'lines' }, el('p', {}, el('b', { textContent: F.group }), F.say), ...F.lines.slice(Math.max(0, Math.min(F.lines.length - 5, F.at - 1))).slice(0, 5).map(r => { const c = el('i', { className: 'car' }); if (PAINTS[r.car]) c.style.background = PAINTS[r.car][2]; else c.hidden = true; const kids = [el('span', { textContent: r.t != null && r.n ? r.n : '-' }), c, el('span', { className: 'who', textContent: r.me ? r.name || 'You' : r.name }), el('span', { textContent: r.t != null ? fmt(r.t) : 'No time' })];
        if (!r.lap && !r.me) return el('div', {}, ...kids);
        const b = button(r.me ? 'line me' : 'line', async () => { b.classList.add('wait'); if (await now.watch(r) === false) kids[3].textContent = 'Not available'; b.classList.remove('wait'); }, ...kids, icon(PLAY)); return label(b, `Watch ${r.me ? 'your lap' : r.name}`); })),
      el('div', { className: 'medals' }, ...[3, 2, 1, 0].map(m => label(el('span', { className: `medal ${['author', 'gold', 'silver', 'bronze'][m]}${R.m >= 0 && R.m <= m ? '' : ' not'}` }, fmt(d.def.medals[m])), `${MEDAL[m][0]} ${fmt(d.def.medals[m])}`))),
      S.length ? el('details', {}, el('summary', { textContent: 'Checkpoints' }), el('div', { className: 'lines' }, ...S.map((v, i) => el('div', {}, el('span', { textContent: i + 1 }), el('span', { className: 'who', textContent: fmt(v) }), R.old?.[i] != null ? el('span', { className: v <= R.old[i] ? 'up' : 'down', textContent: fmt(v - R.old[i], 1) }) : null)))) : null), actions(d)];
  },
  settings: d => [head(d, el('div', { className: 'tabs', role: 'tablist' }, ...d.tabs.map((t, i) => { const b = button('', () => { g.tab = i; g.menuSel = 0; }, t); b.role = 'tab'; b.setAttribute('aria-selected', i === d.tab); return b; }))), el('div', { className: 'sets' }, ...d.items.map((it, i) => i && i < d.items.length - 1 ? setting(it, i) : null).filter(Boolean))],
  film: d => filmPage(d),
  controls: d => [head(d, el('h2', { textContent: 'How to drive' })), el('dl', {}, ...d.keys.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]))],
};
// what stands around the highlights: whose lap it is, what this part shows, and a way out. The picture itself is under it
function filmPage(d) {
  const time = el('span', { className: 'time' }), c = d.clip, says = el('p', { className: 'says' }, el('b', { textContent: c.value || fmt(d.total) }), el('span', { textContent: c.label })), line = el('i'), ahead = d.by <= 0;
  live.push(() => { const c = now.clip; time.textContent = fmt(now.time); says.classList.toggle('in', c.age > .4 && c.to - c.t > .3); line.style.width = now.frac * 100 + '%'; });
  const car = el('i', { className: 'car' }); car.style.background = PAINTS[c.x.livery]?.[2] || '#fff'; const x = label(button('back', d.close, icon('M6 6l12 12M18 6L6 18')), 'Close');
  return [el('header', {}, car, el('b', { textContent: d.name }), el('span', { className: 'where', textContent: d.def.name }), d.end ? null : time, x), d.end ? el('div', { className: 'total' }, el('h2', { className: 'time', textContent: fmt(d.total) }), d.vs ? el('p', { className: ahead ? 'up' : 'down', textContent: `${fmt(Math.abs(d.by))} ${ahead ? 'ahead of' : 'behind'} ${d.vs}` }) : null) : says, el('div', { className: 'far' }, line)];
}
// once per picture. d: null when no menu of the game is open
export function sheet(d) {
  box.hidden = !d; now = d; if (!d) { built = ''; return; }
  const key = JSON.stringify([d.page, d.tab, d.def.name, d.items.map(i => [i.label, !!i.adj, i.bar != null, !!i.value]), d.page === 'finish' && [d.result.t, d.friends], d.page === 'film' && [d.i, !!d.end, d.name]]);
  if (key !== built) { live = []; const same = built.startsWith(`["${d.page}"`), at = [...box.children].map(c => c.scrollTop); box.className = d.page; box.replaceChildren(...PAGES[d.page](d)); built = key; if (same) [...box.children].forEach((c, i) => { c.scrollTop = at[i] || 0; }); }
  live.forEach(f => f());
  // a controller or keyboard moves a mark over the same rows
  const on = input.mode !== 'touch', cur = !on ? null : d.page === 'settings' && d.sel === 0 ? box.querySelector('.tabs') : box.querySelector(`[data-i="${d.sel}"]`) || box.querySelector('.back'), was = box.querySelector('.on');
  if (cur !== was) { was?.classList.remove('on'); cur?.classList.add('on'); cur?.scrollIntoView({ block: 'nearest' }); }
}
