// Weather and time of day. A theme (themes.js) is the place, this is the light, sky and air over it. It changes only the look: grip never depends on it.
// Every material reads the result through the shared values `U` in gfx.js, so a change needs no rebuild of the world.
// Colours are sRGB hex. `sky` is a picture in assets/sky, `at` the column its sun stands in (tools/blender/ground.py prints it), `h` how high the light comes from in degrees. `grade` is the colour treatment of the finished picture (post.js; `sat` is how strong the colours are, 1 is natural), `shafts` how strongly the sun's rays show in the air.
import { sky } from './assets.js';
import { U, cv } from './gfx.js';
import { FRESH, PANO_U, skyEnv } from './look.js';
import { ULTRA } from './quality.js';
import { setGrade, setShafts } from './post.js';

export const WEATHER = {
  afternoon: { name: 'Sunny', sky: 'afternoon', at: .59509, h: 36, sun: ['#ffdcae', 4.3], amb: ['#a9c6ee', 1.05], bounce: ['#a89a78', .62], haze: '#b4c8da', hazeSun: ['#ffe3bd', 1.08], fog: .0006, shafts: 1.2, grade: { dark: [.95, .99, 1.07], light: [1.03, 1.01, .97], sat: 1.16, con: .24, vig: .22 } },
  sunset: { name: 'Sunset', sky: 'sunset', at: .60486, h: 13, pow: 1.4, sun: ['#ffba84', 4.7], amb: ['#a3b1d4', .95], bounce: ['#94806c', .55], haze: '#c9a6a4', hazeSun: ['#ffc084', 1.35], fog: .00085, shafts: 2.6, grade: { dark: [.93, .94, 1.12], light: [1.07, 1, .90], sat: 1.20, con: .30, vig: .34 } },
  clearing: { name: 'After the rain', sky: 'clearing', at: .63733, h: 18, pow: .46, sun: ['#fff0d6', 4.0], amb: ['#8fb0e6', .82], bounce: ['#7f8a78', .45], haze: '#b3c2d6', hazeSun: ['#fff0d4', 1.0], fog: .0009, wet: .85, shafts: 2.0, grade: { dark: [.90, .99, 1.10], light: [1.02, 1, .95], sat: 1.18, con: .22, vig: .28 } },
  rain: { name: 'Heavy rain', sky: 'rain', at: .46667, h: 45, pow: 1.05, sun: ['#c9d2de', .7], amb: ['#a9b5c4', 1.02], bounce: ['#6e756a', .42], haze: '#8c959d', hazeSun: ['#98a0a6', 1], fog: .0019, wet: 1, rain: 1, lamps: .55, flood: 0.6, wind: 2, grade: { dark: [.90, 1.01, 1.08], light: [.97, 1.02, 1.04], sat: .96, con: .22, vig: .28 } },
  mist: { name: 'Morning mist', sky: 'mist', at: .61462, h: 26, pow: 1, sun: ['#ffe6c2', 1.9], amb: ['#c3d0df', .85], bounce: ['#98a08e', .45], haze: '#c6cfd8', hazeSun: ['#fff0d6', 1.15], fog: .0013, mist: [.0055, 9], wet: .3, lamps: .4, flood: 0.35, wind: .3, shafts: 3.2, grade: { dark: [1, 1.01, 1.05], light: [1.04, 1.01, .95], sat: 1.02, con: .10, vig: .20 } },
  night: { name: 'Night', sky: 'night', at: .60071, h: 30, pow: .075, sun: ['#9fb9ff', .42], amb: ['#4a64a4', .30], bounce: ['#2c3550', .2], haze: '#1b2942', hazeSun: ['#31456b', 1], fog: .0009, wet: .5, lamps: 1, flood: 1.25, wind: .7, shafts: 1.4, grade: { dark: [.90, 1.01, 1.18], light: [1.07, 1.01, .90], sat: 1.16, con: .22, vig: .28 } },
  snownight: { name: 'Snowy night', sky: 'night', at: .60071, h: 30, pow: .09, sun: ['#9fb9ff', .6], amb: ['#5672b8', .44], bounce: ['#3a4a74', .3], haze: '#24365a', hazeSun: ['#3a5180', 1], fog: .0013, snow: .7, flakes: 1, lamps: 1, flood: 1.25, wind: .6, grade: { dark: [.86, .97, 1.16], light: [1.06, 1.01, .92], sat: 1.10, con: .20, vig: .28 } },
  snowfall: { name: 'Snowfall', sky: 'snow', at: .25696, h: 40, pow: 1.7, sun: ['#eef1f5', 1.3], amb: ['#c3d0e0', 1.15], bounce: ['#a9b4c2', .5], haze: '#d0d8e0', hazeSun: ['#e2e6ea', 1.05], fog: .0020, snow: 1, flakes: 1, lamps: .4, wind: 1.2, grade: { dark: [.93, 1, 1.09], light: [1, 1.005, 1.02], sat: 1.06, con: .24, vig: .22 } },
  // only for places on other worlds: gas that glows behind the jungle, with a thin moon in it (tools/nebula.mjs)
  nebula: { name: 'Nebula', sky: 'nebula', at: .5, h: 21, pow: .36, sun: ['#b4f1ee', 1.25], amb: ['#5fa9b4', .34], bounce: ['#2f5c5c', .20], haze: '#0a333c', hazeSun: ['#1f9da0', .62], fog: .0013, wet: .5, lamps: .6, wind: 1.1, shafts: 1.5, spores: 1, blur: 1.6, grade: { dark: [.84, 1.02, 1.08], light: [.98, 1.02, 1.0], sat: 1.05, con: .28, vig: .34 } },
  // three more (tools/trips.mjs). `trip`: how far the sky sways, and how far its colours wander
  spores: { name: 'Spore night', sky: 'spores', at: .5, h: 16, pow: .78, sun: ['#ffb887', 2.1], amb: ['#6f7fe6', .66], bounce: ['#4a3a7a', .34], haze: '#33205c', hazeSun: ['#d0566a', .66], fog: .0012, wet: .45, lamps: .6, wind: 1, shafts: 1.4, blur: 1.6, trip: [.020, .10], grade: { dark: [.98, .92, 1.10], light: [1.03, 1, .97], sat: 1.02, con: .24, vig: .32 } },
  prism: { name: 'Deep space', sky: 'prism', at: .5, h: 20, pow: 1, sun: ['#ffb4e0', 2.0], amb: ['#7a88f0', .74], bounce: ['#5a2a90', .34], haze: '#150c34', hazeSun: ['#8a2a86', .55], fog: .0007, lamps: .6, wind: 1, shafts: 1.2, blur: 1.6, trip: [.012, .16], grade: { dark: [.94, .96, 1.12], light: [1.02, .99, 1.02], sat: 1.12, con: .26, vig: .34 } },
  op: { name: 'Hypnotic', sky: 'op', at: .5, h: 24, pow: .72, sun: ['#ffffff', 2.5], amb: ['#dfe4f0', .92], bounce: ['#9a968c', .55], haze: '#8e8d8a', hazeSun: ['#e8e4da', .8], fog: .0006, wind: .6, shafts: .6, blur: 1.4, trip: [.030, 0], grade: { dark: [1, 1, 1.02], light: [1, 1, 1], sat: 1.10, con: .20, vig: .22 } },
  city: { name: 'Two dusks', sky: 'city', at: .5, h: 11, pow: 1, sun: ['#ff9a7a', 1.7], amb: ['#8f8ce8', .95], bounce: ['#8a4a9a', .7], haze: '#2a1648', hazeSun: ['#ff6a5a', .66], fog: .00085, wet: .35, lamps: .7, wind: .8, shafts: 1.2, blur: 1.6, grade: { dark: [.96, .94, 1.10], light: [1.03, 1, .98], sat: 1.10, con: .26, vig: .32 } },
  deep: { name: 'The deep', sky: 'deep', at: .5, h: 52, pow: .8, sun: ['#8fdcff', 1.5], amb: ['#3a86c8', .72], bounce: ['#1a4a70', .40], haze: '#06304f', hazeSun: ['#17719a', .75], fog: .0026, lamps: .6, wind: .5, shafts: .8, blur: 1.6, trip: [.030, .05], grade: { dark: [.90, .99, 1.10], light: [1, 1, 1], sat: 1.12, con: .24, vig: .34 } },
  eyes: { name: 'Wide awake', sky: 'eyes', at: .5, h: 21, pow: .95, sun: ['#ffd2a4', 2.9], amb: ['#a8c4dc', .95], bounce: ['#d08a7a', .58], haze: '#e8a68e', hazeSun: ['#ffcf9c', 1], fog: .00062, wind: .8, shafts: 1.3, blur: 1.4, trip: [.018, 0], grade: { dark: [1.02, .96, 1.04], light: [1.02, 1, .96], sat: 1.10, con: .18, vig: .22 } },
  poster: { name: 'Endless summer', sky: 'poster', at: .5, h: 17, pow: 1.05, sun: ['#ffd9a0', 3.1], amb: ['#b8d4e0', 1.05], bounce: ['#e0a080', .62], haze: '#f2c49c', hazeSun: ['#ffd9a0', 1.05], fog: .00055, wind: 1, shafts: 1.6, blur: 1.4, trip: [.034, 0], grade: { dark: [1.02, .97, 1.04], light: [1.02, 1, .95], sat: 1.12, con: .16, vig: .18 } },
};
// The light of the camera-like picture (ultra.js): colours as they are, the sky as bright as the photograph says
const FILM = { afternoon: { sky: 'ultra', at: .60083, h: 41, turn: -2.05, pow: 1, sun: ['#fff0dc', 4.9], haze: '#b9c6cc', hazeSun: ['#e9e6dc', 1.05], fog: .0009, grade: { dark: [.97, 1, 1.04], light: [1.02, 1, .97], sat: 1, con: .24, vig: .30 } } };
export const RAIN = { value: 0 }, FLAKES = { value: 0 }; // what falls, read by world/air.js

// Which weather a track gets: what the player picked, if this place has it, otherwise the track's own
export function weatherFor(th, def, want) {
  const L = (th.look && th.weathers) || []; if (!L.length) return null; if (want === 'surprise') return L[Math.random() * L.length | 0];
  return L.includes(want) ? want : L.includes(def.weather) ? def.weather : L[0];
}
const skies = new Map();
export async function applyWeather(r, id, th, still = () => true) {
  const w = { ...WEATHER[id], ...(th.light?.[id] || {}), ...(ULTRA && FILM[id]) }; let p = skies.get(w.sky);
  if (!p) { p = await sky(w.sky === 'ultra' ? 'ultra/sky.webp' : `sky/${w.sky}.webp`, w.at); skies.set(w.sky, p); if (skies.size > 2) { const [k, old] = skies.entries().next().value; old.uPano.value.dispose(); skies.delete(k); } } if (!still()) return;
  const az = Math.atan2(th.sun[2], th.sun[0]) + (w.turn || 0), e = w.h * Math.PI / 180; U.uSun.value.set(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e));
  U.uSunCol.value.copy(cv(...w.sun)); U.uAmb.value.copy(cv(...w.amb)); U.uBounce.value.copy(cv(...w.bounce)); U.uHaze.value.copy(cv(w.haze)); U.uHazeSun.value.copy(cv(...w.hazeSun)); U.uFog.value = w.fog; U.uMist.value.set(...(w.mist || [0, 10]));
  U.uWet.value = th.snow ? 0 : w.wet || 0; if (th.snow) U.uBounce.value.multiplyScalar(1.35); FRESH.value = w.snow || 0; U.uRain.value = RAIN.value = w.rain || 0; U.uSnow.value = Math.max(w.snow || 0, th.snow || 0); FLAKES.value = w.flakes || 0; U.uLamps.value = w.lamps || 0; U.uFlood.value = w.flood || 0; U.uWind.value = w.wind ?? 1; U.uLampCol.value.set(...(th.decor ? [1, .74, .44] : [1, .93, .82])).multiplyScalar(th.decor ? 1.7 : 2.6);
  setGrade(w.grade); setShafts(w.shafts); PANO_U.uPano.value = p.uPano.value; PANO_U.uPanoSun.value = w.at; PANO_U.uSunAz.value = az; PANO_U.uPanoPow.value = w.pow ?? 1; PANO_U.uTrip.value.set(...(w.trip || [0, 0])); skyEnv(r, PANO_U);
}
// Places that are still in the old look have no weather
export function noWeather() { setGrade(); setShafts(0); for (const k of ['uWet', 'uRain', 'uSnow', 'uLamps', 'uFlood']) U[k].value = 0; U.uWind.value = 1; U.uMist.value.set(0, 10); RAIN.value = FLAKES.value = 0; }
