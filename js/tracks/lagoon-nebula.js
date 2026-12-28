// Lagoon Nebula: another world. Down a stream through the jungle, once round a stone well, over the inlet and along the shore.
export default {
  id: 'lagoon-nebula', name: 'Lagoon Nebula', theme: 'otherworld', weather: 'nebula', seed: 19, blurb: 'Another world: a jungle stream, a stone well and a glowing sea',
  hills: [[-20, 430, 640, 74]], isles: [[-150, 74, 30, 1.9, 2], [-70, 62, -330, 1.4, 1], [330, 58, -300, 1.2, 1]], pools: [{ x: 126, z: -189, y: 7.5, r: 26, from: 58 }], streams: [[20, 300, -1, 5.5, 2.4], [140, 306, 1, 6, 1.6]],
  medals: [36, 38.5, 42.5, 52],
  points: [
    { x: 0, z: 340, y: 66, on: { surf: 'tarmac', w: 23 } },
    { x: 0, z: 306, y: 66, start: 1 },
    { x: 0, z: 180, y: 60, r: 74, bank: 1.3 },
    { x: -98, z: 70, y: 51, r: 64, bank: 1.3 },
    // the stream
    { x: -58, z: 22, y: 46.5, cp: 1, on: { surf: 'ice', w: 28 } },
    { x: -10, z: -36, y: 42, r: 64, bank: 1.6 },
    { x: -98, z: -132, y: 35, r: 62, bank: 1.6 },
    { x: -8, z: -235, y: 29, r: 66, bank: 1.6 },
    { x: 46, z: -235, y: 28, cp: 1, on: { surf: 'tarmac', w: 22 } },
    { x: 62, z: -235, y: 28, on: { lipL: 15 } },
    // the well: one lap down
    { x: 172, z: -235, y: 26, r: 46, bank: 0 },
    { x: 172, z: -143, y: 21, r: 46, bank: 0 },
    { x: 80, z: -143, y: 16, r: 46, bank: 0 },
    { x: 80, z: -235, y: 11, r: 46, bank: 0 },
    { x: 158, z: -235, y: 8, on: { lipL: 0 } },
    { x: 214, z: -235, y: 7, g: 0, cp: 1 },
    // over the inlet
    { x: 236, z: -235, y: 7, g: 0 },
    { x: 272, z: -235, y: 9.8, g: 0.13, gap: 1 },
    { x: 322, z: -235, y: 9.2, g: -0.12, gapEnd: 1, on: { surf: 'dirt', w: 32 } },
    { x: 376, z: -235, y: 5.6, g: 0 },
    // the shore
    { x: 480, z: -235, y: 5, r: 80, bank: 1.5 },
    { x: 480, z: -314, y: 4.8, on: { surf: 'tarmac', w: 29 } },
    { x: 480, z: -392, y: 4.6, r: 74, bank: 1.5 },
    { x: 372, z: -392, y: 4.6, cp: 1, on: { surf: 'tarmac', w: 25 } },
    { x: 280, z: -392, y: 4.6, r: 110, bank: 1.3 },
    { x: 180, z: -342, y: 5.4, r: 100, bank: 1.3 },
    { x: 70, z: -396, y: 5, r: 110, bank: 1.3 },
    { x: -40, z: -396, y: 5, finish: 1 },
    { x: -140, z: -396, y: 5 },
  ],
  water: [{ pts: [[297, -120], [297, -175], [297, -300], [300, -420]], r: 21 }],
  pads: [
    { x: 0, z: 268, u: 0, k: 1 },
    { x: 22, z: -235, u: 0, k: 1 },
    { x: 226, z: -235, u: 0, k: 2, half: 6 },
    { x: 420, z: -392, u: 0, k: 1 },
    { x: 20, z: -396, u: 0, k: 1 },
  ],
};
