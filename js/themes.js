// A theme is the place a track sits in: light, sky, palette, landscape shape and planting.
// `look: 1` means the place is made in the new look (photographed ground, js/look.js, with weather, js/weather.js). With ?old in the address
// the game shows the look it had before.
// Colours are sRGB hex. A new track picks one by name; add a new look by adding an entry.
export const NEW = typeof location === 'undefined' || !new URLSearchParams(location.search).has('old');
export const THEMES = {
  coast: {
    look: NEW && 1, weathers: ['afternoon', 'sunset', 'clearing', 'rain', 'mist', 'night', 'snowfall'],
    sun: [-0.52, 0.5, 0.42], sunCol: '#ffdfae', sunPow: 3.5, amb: '#9cc4f2', ambPow: 0.95, bounce: '#86966a', bouncePow: 0.45,
    zenith: '#1766c8', mid: '#5fb2ee', horizon: '#d6ecf5', haze: '#b9d9ee', hazeSun: '#ffe2b4', fog: 0.00052, cloud: 0.5, hills: '#6f9fbd',
    ground: { t0: [.25, .56, .20], t1: [.54, .70, .28], rock: [.78, .84, .88], woods: .6 }, turf: [.40, .64, .26],
    grass: ['#4f9a34', '#7fb043', '#37792f'], cliff: ['#c9a274', '#94694a'], sand: '#f0d9a2', snow: 0, water: NEW ? ['#0b3f5c', '#2f8f98'] : ['#0a5f86', '#27c4c0'], waterLevel: 0,
    land: { amp: 26, base: 7, scale: 0.0042, sea: [[0.95, 0.35, 330]] }, // sea: direction x,z and how far from the middle the shore lies
    trees: { leaf: ['#4f9a2e', '#7fb93a', '#2f7a35'], n: 2300, kinds: [0.62, 0.38] }, accent: '#00b5c8', accent2: '#ff5a36', structure: '#f3f4f2',
  },
  redisland: {
    look: NEW && 1, weathers: ['sunset', 'afternoon', 'clearing', 'rain', 'mist', 'night'],
    ground: { t0: [.66, .62, .34], t1: [.90, .76, .44], earth: [1.18, .86, .64], rock: [1.12, .78, .60], bare: .10, woods: .25 }, dirt: [1.10, .84, .66], turf: [.52, .62, .30],
    sun: [0.55, 0.36, 0.36], sunCol: '#ffc58a', sunPow: 3.7, amb: '#b9b4e0', ambPow: 0.85, bounce: '#c07a50', bouncePow: 0.5,
    zenith: '#2a56b0', mid: '#8fb4e2', horizon: '#ffdcb8', haze: '#eec6a8', hazeSun: '#ffc98c', fog: 0.0006, cloud: 0.42, hills: '#b08093',
    grass: ['#d08a4c', '#e2a662', '#b5653a'], cliff: ['#c8603a', '#8a3524'], sand: '#f2c78e', snow: 0, water: ['#0d4f7a', '#2fb4b8'], waterLevel: 0,
    land: { amp: 34, base: 8, scale: 0.0046, sea: [[-0.8, 0.6, 360]] },
    trees: { leaf: ['#7d9a3a', '#a7b048', '#5d7d36'], n: 700, kinds: [0.35, 0.65] }, accent: '#f7b500', accent2: '#e2325a', structure: '#fbf3ea',
  },
  whiteshore: {
    look: NEW && 1, weathers: ['afternoon', 'sunset', 'snowfall', 'mist', 'snownight'], ground: { layer: 6, t0: [1.3, 1.36, 1.46], t1: [1.35, 1.4, 1.46], rock: [.72, .78, .90], earth: [.62, .62, .66], bare: -.6, woods: .8 },
    sun: [-0.5, 0.34, -0.5], sunCol: '#ffe6cf', sunPow: 3.1, amb: '#a9c4f5', ambPow: 1.0, bounce: '#c3d3ea', bouncePow: 0.6,
    zenith: '#1f5fc4', mid: '#79b4ee', horizon: '#e9f1fb', haze: '#cfe0f3', hazeSun: '#ffe9d2', fog: 0.00062, cloud: 0.46, hills: '#8aa8d0',
    grass: ['#eef4fb', '#ffffff', '#cfdff0'], cliff: ['#8f9cb2', '#5d6880'], sand: '#dfe9f4', snow: 1, water: ['#0a466e', '#3aa7c8'], waterLevel: 0,
    land: { amp: 30, base: 8, scale: 0.0044, sea: [[0.9, 0.4, 340]] },
    trees: { leaf: ['#2f6b52', '#3f7f62', '#25564a'], n: 1500, kinds: [0.05, 0.95] }, accent: '#ff7a1a', accent2: '#1a7cff', structure: '#f6f8fb',
  },
  // Christmas evening: blue snow, a last pink light, warm bulbs. decor: see js/decor.js; hug: how far below the road the ground stays
  christmas: {
    look: NEW && 1, weathers: ['afternoon', 'sunset', 'snowfall', 'mist', 'snownight'], ground: { layer: 6, t0: [1.3, 1.36, 1.46], t1: [1.35, 1.4, 1.46], rock: [.72, .78, .90], earth: [.62, .62, .66], bare: -.6, woods: .8 },
    sun: [-0.62, 0.36, 0.5], sunCol: '#ffc2a0', sunPow: 1.7, amb: '#7f9bea', ambPow: 0.72, bounce: '#7d8fc4', bouncePow: 0.42,
    zenith: '#101c52', mid: '#3f5cae', horizon: '#f0a99a', haze: '#7f8dc4', hazeSun: '#ffb59a', fog: 0.00075, cloud: 0.3, hills: '#5a6dab', stars: 1,
    grass: ['#e6eefb', '#f7faff', '#c3d4ee'], cliff: ['#8390ad', '#545f7c'], sand: '#d3dff0', snow: 1, water: ['#0a2f5c', '#2f7fb0'], waterLevel: 0,
    land: { amp: 30, base: 9, scale: 0.0044, sea: [[0.9, 0.4, 420]], hug: 5 }, decor: 'christmas',
    trees: { leaf: ['#2a6350', '#37785e', '#225246'], n: 1300, kinds: [-1, 1] }, accent: '#d8202c', accent2: '#1f9a55', structure: '#f6f8fb',
  },
};
THEMES.snowday = { ...THEMES.whiteshore, decor: 'christmas', land: { ...THEMES.whiteshore.land, hug: 5 }, trees: { ...THEMES.whiteshore.trees, kinds: [-1, 1] }, accent: '#1a7cff', accent2: '#ff7a1a' };
// Fairground at dusk
THEMES.mela = {
  look: NEW && 1, weathers: ['night', 'sunset', 'afternoon', 'clearing', 'rain', 'mist'], ground: { t0: [.70, .70, .34], t1: [1.02, .86, .46], earth: [1.22, .92, .66], rock: [1.15, .82, .64], bare: .12, woods: .3 }, dirt: [1.15, .92, .72],
  sun: [0.6, 0.3, 0.42], sunCol: '#ffab6a', sunPow: 2.6, amb: '#a08be0', ambPow: 0.8, bounce: '#b8765c', bouncePow: 0.45,
  zenith: '#2a1b6a', mid: '#8a55b4', horizon: '#ffb070', haze: '#c98a9c', hazeSun: '#ffb473', fog: 0.0007, cloud: 0.4, hills: '#805a94', stars: 0.7,
  grass: ['#b98a4a', '#cfa35a', '#98703e'], cliff: ['#b5694a', '#7a4238'], sand: '#e8c088', snow: 0, water: ['#1a3a70', '#4f8fb0'], waterLevel: 0,
  land: { amp: 22, base: 8, scale: 0.0044, sea: [[-0.7, 0.7, 440]], hug: 6 }, decor: 'mela',
  trees: { leaf: ['#5f7a34', '#7d8f3c', '#496a30'], n: 700, kinds: [0.8, 0.2] }, accent: '#e0287a', accent2: '#ff9a1f', structure: '#fff3df',
};
// Another world: jungle by a dark sea under a glowing gas cloud. No people have been here: `wild` leaves out stands, flags, floodlights and boards, and js/world/jungle.js puts up what belongs there.
THEMES.otherworld = {
  look: NEW && 1, wild: 1, dust: [.22, .40, .42], weathers: ['nebula'], ground: { t0: [.18, .56, .44], t1: [.26, .68, .52], rock: [.40, .56, .56], earth: [.20, .52, .86], bare: .04, woods: .9 }, dirt: [.30, .66, 1.05], turf: [.30, .62, .44],
  sun: [-0.62, 0.36, -0.78], sunCol: '#8ff5f0', sunPow: 2, amb: '#2f8f98', ambPow: .6, bounce: '#12383c', bouncePow: .4,
  zenith: '#03141c', mid: '#0a4a55', horizon: '#27c7c4', haze: '#0f5f68', hazeSun: '#35d6d0', fog: .0008, cloud: .5, hills: '#0c3a42', stars: 1,
  grass: ['#1c5a48', '#2b7257', '#174a3e'], cliff: ['#2c4a4c', '#182c30'], sand: '#5a7a7a', snow: 0, water: ['#021a22', '#0b5a60'], waterLevel: 0,
  land: { amp: 34, base: 12, scale: .0046, sea: [[-.22, -1, 338]], peaks: .7 },
  trees: { leaf: ['#1c5a48', '#2b7257', '#174a3e'], n: 1200, kinds: [1, 0] }, accent: '#25e6df', accent2: '#0aa7b8', structure: '#2a4043',
};
// More other worlds. `tones` colours what is built there, `road` the shine along the road's edges, `hue` what glows between the plants (js/world/jungle.js), `scenery` who builds the rest (js/world/trips.js).
// A valley of giant mushrooms under marbled gas
THEMES.bloom = {
  ...THEMES.otherworld, dust: [.42, .22, .46], weathers: ['spores'], ground: { t0: [.40, .20, .66], t1: [.66, .26, .62], rock: [.52, .40, .72], earth: [.62, .34, .70], bare: .04, woods: .9, wash: '.86,.62,1.30', washed: .72 }, dirt: [.8, .5, .9], turf: [.36, .52, .74],
  sun: [-.92, .29, -.38], hills: '#3a1c5a', zenith: '#0c0420', mid: '#4a1470', horizon: '#e0508a', haze: '#6a2a78', hazeSun: '#ff7a8a', water: ['#1a0a3a', '#6a2a8a'], sand: '#7a5a8a',
  land: { amp: 26, base: 11, scale: .0046, sea: [[.35, 1, 330]], peaks: .5, valley: 9 }, accent: '#ff5ac8', accent2: '#ff9a3c', structure: '#3a2a4a',
  scenery: 'bloom', road: { stone: '.86,.66,.98', glow: '1.,.20,.62', moss: '.34,.30,.86', kerb: ['.17,.10,.20', '.42,.05,.24'], drift: '.95,.42,.10' },
  tones: { a: '#43324f', b: '#33243f', c: '#c8408a', wood: '#43324f', wood2: '#2a1c36', stone: '#3a2848', gate: [1, .62, .34], cp: [1, .16, .62] },
  hue: { water: ['.050,.012,.075', '.95,.55,1.', '.20,.04,.24'], mist: [.50, .12, .46], bulb: [1, .45, .14], halo: [.55, .20, .06], spore: '1.,.62,.86', stem: '#4a2a5a', tops: ['cap', 'bell', 'parasol'], green: t => [.42 + .30 * t, .30, .86], runs: '.42,.10,.44', cliffs: .5 },
};
// A ribbon of light in deep space, over a sea like a mirror
THEMES.prism = {
  ...THEMES.otherworld, dust: [.2, .2, .4], weathers: ['prism'], ground: { ...THEMES.otherworld.ground, wash: '.6,.6,1.3' }, sun: [-.42, .34, -.86], hills: '#0a0a20', zenith: '#020208', mid: '#120a30', horizon: '#6a2aa0', haze: '#1a1040', hazeSun: '#c04aa0', water: ['#04030f', '#04030f'],
  land: { amp: 0, base: -260, scale: .0046, sea: [], peaks: 0 }, accent: '#22d8ff', accent2: '#ff2aa0', structure: '#20203a', scenery: 'prism', float: 1,
  road: { stone: '.6,.6,.9', glow: '.4,.3,1.', moss: '.2,.2,.5', kerb: ['.1,.1,.2', '.2,.05,.4'], drift: '1.,.2,.6' }, tones: { a: '#22223c', b: '#16162a', c: '#b02a9a', wood: '#22223c', wood2: '#141428', stone: '#1c1c34', gate: [.95, .80, 1], cp: [.12, .72, 1] }, hue: { spore: '.72,.78,1.' },
};
// Hills in the bands of a poster from 1969, by day
THEMES.poster = {
  ...THEMES.otherworld, dust: [.8, .6, .4], weathers: ['poster'], ground: { ...THEMES.otherworld.ground, bands: 1 }, sun: [-.10, .30, -1], stars: 0, hills: '#d86a7a', zenith: '#2470a0', mid: '#78d0ce', horizon: '#ffe2b2', haze: '#ffd0a0', hazeSun: '#ffe0b0', water: ['#1e6e88', '#5ac0b8'], sand: '#ffe0b0',
  land: { amp: 40, base: 14, scale: .0052, sea: [[1, .1, 420]], peaks: .55 }, accent: '#f25854', accent2: '#ffcd5c', structure: '#fff0ce', scenery: 'poster',
  road: { stone: '1.25,1.02,1.18', glow: '0.,0.,0.', moss: '.8,.5,.4', kerb: ['.9,.8,.6', '.8,.12,.10'], drift: '0.,0.,0.', bands: 1 }, tones: { a: '#f6e2ba', b: '#d6427f', c: '#ff9642', wood: '#f25854', wood2: '#7a4aa8', stone: '#f8e8c4', gate: [1, .42, .16], cp: [.05, .55, .62] }, hue: { spore: '1.,.9,.7' },
};
