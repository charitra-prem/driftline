// A theme is the place a track sits in: light, sky, palette, landscape shape and planting.
// Colours are sRGB hex. A new track picks one by name; add a new look by adding an entry.
export const THEMES = {
  coast: {
    sun: [-0.52, 0.5, 0.42], sunCol: '#ffdfae', sunPow: 3.5, amb: '#9cc4f2', ambPow: 0.95, bounce: '#86966a', bouncePow: 0.45,
    zenith: '#1766c8', mid: '#5fb2ee', horizon: '#d6ecf5', haze: '#b9d9ee', hazeSun: '#ffe2b4', fog: 0.00052, cloud: 0.5, hills: '#6f9fbd',
    grass: ['#4f9a34', '#7fb043', '#37792f'], cliff: ['#c9a274', '#94694a'], sand: '#f0d9a2', snow: 0, water: ['#0a5f86', '#27c4c0'], waterLevel: 0,
    land: { amp: 26, base: 7, scale: 0.0042, sea: [[0.95, 0.35, 330]] }, // sea: direction x,z and how far from the middle the shore lies
    trees: { leaf: ['#4f9a2e', '#7fb93a', '#2f7a35'], n: 2300, kinds: [0.62, 0.38] }, accent: '#00b5c8', accent2: '#ff5a36', structure: '#f3f4f2',
  },
  redisland: {
    sun: [0.55, 0.36, 0.36], sunCol: '#ffc58a', sunPow: 3.7, amb: '#b9b4e0', ambPow: 0.85, bounce: '#c07a50', bouncePow: 0.5,
    zenith: '#2a56b0', mid: '#8fb4e2', horizon: '#ffdcb8', haze: '#eec6a8', hazeSun: '#ffc98c', fog: 0.0006, cloud: 0.42, hills: '#b08093',
    grass: ['#d08a4c', '#e2a662', '#b5653a'], cliff: ['#c8603a', '#8a3524'], sand: '#f2c78e', snow: 0, water: ['#0d4f7a', '#2fb4b8'], waterLevel: 0,
    land: { amp: 34, base: 8, scale: 0.0046, sea: [[-0.8, 0.6, 360]] },
    trees: { leaf: ['#7d9a3a', '#a7b048', '#5d7d36'], n: 700, kinds: [0.35, 0.65] }, accent: '#f7b500', accent2: '#e2325a', structure: '#fbf3ea',
  },
  whiteshore: {
    sun: [-0.5, 0.34, -0.5], sunCol: '#ffe6cf', sunPow: 3.1, amb: '#a9c4f5', ambPow: 1.0, bounce: '#c3d3ea', bouncePow: 0.6,
    zenith: '#1f5fc4', mid: '#79b4ee', horizon: '#e9f1fb', haze: '#cfe0f3', hazeSun: '#ffe9d2', fog: 0.00062, cloud: 0.46, hills: '#8aa8d0',
    grass: ['#eef4fb', '#ffffff', '#cfdff0'], cliff: ['#8f9cb2', '#5d6880'], sand: '#dfe9f4', snow: 1, water: ['#0a466e', '#3aa7c8'], waterLevel: 0,
    land: { amp: 30, base: 8, scale: 0.0044, sea: [[0.9, 0.4, 340]] },
    trees: { leaf: ['#2f6b52', '#3f7f62', '#25564a'], n: 1500, kinds: [0.05, 0.95] }, accent: '#ff7a1a', accent2: '#1a7cff', structure: '#f6f8fb',
  },
};
