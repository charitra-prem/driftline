// The test drive's page: a free drive to look at, and the speed test that steps through five loads and says what the device can carry.
import { build, cam, car, canvas, chase, beside, draw, level, LEVELS, out, post, r, SPEED, stats, toCanvas, tv, W, H } from './lab.js';
import { Pass, THREE, U } from './gfx.js';
import * as report from './report.js';
const $ = id => document.getElementById(id), HOLD = 1.5, LONG = 9;
let mode = 'idle', t = 0, last = 0, L = 0, lt = 0, run = [], rows = [], raf = 0, hold = false;

// a line of text over the picture, for whoever is wearing the headset
const board = Object.assign(document.createElement('canvas'), { width: 1024, height: 96 }), bx = board.getContext('2d'), tex = new THREE.CanvasTexture(board), label = new Pass('uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}', { t: { value: tex } }); let told = '';
const vp = new THREE.Vector4(448, 24, 1024, 96); function tell(s) { if (s !== told) { told = s; bx.fillStyle = '#0a0d14'; bx.fillRect(0, 0, 1024, 96); bx.fillStyle = '#f2f1ec'; bx.font = '600 44px "Barlow Condensed",sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText(s, 512, 50); tex.needsUpdate = true; } out.viewport.copy(vp); label.render(r, out); out.viewport.set(0, 0, W, H); }

const pick = (a, k) => a[Math.min(a.length - 1, Math.floor(a.length * k))];
function step(dt) {
  lt += dt; if (lt > HOLD && dt > 0) run.push(dt * 1000);
  if (lt < HOLD + LONG) return; const s = run.slice().sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length, row = { name: LEVELS[L][0], fps: 1000 / mean, slow: pick(s, .95), draws: stats.calls, tris: stats.tris }; rows.push(row);
  report.log(`speed test, ${row.name}: ${row.fps.toFixed(1)} fps, 95% of pictures within ${row.slow.toFixed(1)} ms, ${row.draws} draws, ${Math.round(row.tris / 1000)}k triangles, screen ${tv.session ? tv.hz + ' Hz' : 'flat'}`);
  if (++L < LEVELS.length) { level(LEVELS[L]); lt = 0; run = []; } else done();
}
function done() { mode = 'idle'; level(LEVELS[2]); if (tv.session) tv.session.end().catch(() => {}); show(); }
function show() {
  const hz = tv.hz || 60, vr = rows.vr, ok = rows.filter(q => q.fps > hz * .97), full = rows[2], best = ok.find(q => q.name === 'Full look') || ok.find(q => q.name.startsWith('Full')) || ok.find(q => q.name.startsWith('Medium')) || ok[0];
  $('verdict').textContent = !vr ? 'This was measured on a normal screen, so it says nothing about the headset.' : full.fps > hz * .97 ? `The full new look runs at the headset's full ${hz} pictures a second.` : best ? `The full new look ran at ${full.fps.toFixed(0)} of ${hz} pictures a second. "${best.name}" kept up.` : `Nothing kept up with ${hz} pictures a second, so the new look has to get lighter.`;
  $('rows').replaceChildren(...rows.map(q => { const tr = document.createElement('tr'); for (const v of [q.name, q.fps.toFixed(0), q.slow.toFixed(1) + ' ms']) tr.append(Object.assign(document.createElement('td'), { textContent: v })); return tr; }));
  $('send').href = report.link(); $('say').textContent = ''; $('result').hidden = false; document.body.classList.remove('run'); $('test').textContent = 'Run it again';
}
function picture(now, xf) {
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; t += dt; if (mode === 'test') step((now - (picture.raw || now)) / 1000); picture.raw = now; if (mode === 'idle' && xf) return;
  chase(40 + t * SPEED); draw(); if (mode === 'test') tell(`Speed test, step ${L + 1} of ${LEVELS.length}: just watch`); if (xf) tv.present(xf, out); else toCanvas();
}
const size = () => { canvas.width = innerWidth * Math.min(2, devicePixelRatio || 1); canvas.height = innerHeight * Math.min(2, devicePixelRatio || 1); };
const loop = n => { raf = requestAnimationFrame(loop); if (!hold) picture(n); };
const start = () => { cancelAnimationFrame(raf); last = picture.raw = 0; raf = requestAnimationFrame(loop); };
function begin(vr) { L = lt = 0; run = []; rows = []; rows.vr = vr; level(LEVELS[0]); mode = 'test'; $('result').hidden = true; document.body.classList.add('run'); report.log('speed test starts', vr ? 'in the headset' : 'on a flat screen'); }
async function test() {
  const vr = (await TVsupport).vr; if (!vr) return begin(false); let stage = '';
  try {
    const s = await tv.enter('immersive-vr', W, H, () => { if (mode === 'test') { mode = 'idle'; $('say').textContent = 'The test was stopped before the end.'; document.body.classList.remove('run'); } start(); }, q => { stage = q; report.log('start:', q); }); cancelAnimationFrame(raf); last = picture.raw = 0; let n = 0;
    const xl = (now, f) => { if (tv.session !== s) return; s.requestAnimationFrame(xl); if (++n === 3) tv.recenter(f); if (n === 30) tv.setRate(); if (n === 60) begin(true); if (n < 60) { chase(40 + n / 72 * SPEED); draw(); tv.present(f, out); } else picture(now, f); }; s.requestAnimationFrame(xl);
  } catch (e) { report.log('ERROR while', stage, e); $('say').textContent = `The headset view could not start while ${stage}: ${e.message}.`; start(); }
}
const TVsupport = tv.constructor.support();
addEventListener('resize', size); size();
try {
  await build(s => { $('say').textContent = s; }); const vr = (await TVsupport).vr; $('say').textContent = vr ? 'About one minute. Sit back and watch, nothing to press.' : 'Open this page in the headset’s browser to measure the headset.'; $('test').disabled = false; $('test').onclick = test; start();
  window.__lab = { U, brake: v => { car.brake.value = v; }, chase, beside, draw, toCanvas, canvas, stats, level, LEVELS, cam, post, r, begin, tv, picture, hold: v => { hold = v; }, rows: () => rows, ready: true };
} catch (e) { report.log('ERROR', e); $('say').textContent = 'This could not start: ' + e.message; throw e; }
