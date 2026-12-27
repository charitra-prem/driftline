// Going into the headset view, and back out when something goes wrong.
import * as report from '../report.js';
import { $, H, W, g, input, post, snd, tv } from './core.js';
import { film, stop as stopFilm } from './film.js';
import { frame, perf, startLoop, stopLoop } from './frame.js';
import { pause } from './pages.js';
import { atStart, failed, status } from './startpage.js';

let entering = false;
export async function enter(mode) {
  if (entering || tv.session) return; entering = true; const say = status; let stage = '', drawn = 0, bad = 0, lastX = 0, err = null, s = null;
  // if no picture shows up, leave the headset view and say where it stopped
  const dog = setTimeout(() => { if (drawn) return; err ??= new Error('nothing was drawn'); report.log('STUCK while', stage); failed(`The headset view got stuck while ${stage}. Reload the page and try again.`); entering = false; s?.end().catch(() => {}); }, 12000);
  try {
    snd.start();
    s = await tv.enter(mode, W, H, () => { clearTimeout(dog); entering = false; report.log('left the headset view after', drawn, 'pictures'); input.session = null; if (film.show) stopFilm(); pause(); document.body.classList.remove('xr'); $('intro').hidden = false; if (err) failed(`The headset view stopped while ${stage}: ${err.message}.`); else say(''); atStart(); post.scale = 1; startLoop(); }, t => { stage = t; report.log('start:', t); say('Starting the headset view'); });
    input.session = s; stopLoop(); perf.last = 0; if (g.state === 'title') g.menuSel = 0;
    const xl = (t, f) => {
      if (tv.session !== s) return; s.requestAnimationFrame(xl);
      const c0 = performance.now(), d = lastX ? (t - lastX) / 1000 : 0; lastX = t;
      try { frame(t, f); report.tick(d, performance.now() - c0, () => `${g.state}, screen ${tv.layer ? 'layer' : 'drawn'}, ${tv.hz} Hz, detail ${post.scale.toFixed(2)}`); if (++drawn === 1) { report.log('first picture', { mode, visible: s.visibilityState, inputs: s.inputSources.length }); stage = 'playing'; clearTimeout(dog); document.body.classList.add('xr'); $('intro').hidden = true; } if (drawn === 3) g.recenter = true; if (drawn === 30) tv.setRate(); bad = 0; }
      catch (e) { console.error(e); if (bad < 3) report.log('ERROR in picture', e); err = e; if (tv.layer) { try { tv.useBase(s); } catch (e2) { err = e2; } } else if (++bad > 10) s.end().catch(() => {}); }
    };
    s.requestAnimationFrame(xl); s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'visible') pause(); });
  } catch (e) { clearTimeout(dog); entering = false; console.warn(e); report.log('ERROR while', stage, e); failed(`The headset view could not start while ${stage}: ${e.message}.`); if (!tv.session) { startLoop(); } }
}
