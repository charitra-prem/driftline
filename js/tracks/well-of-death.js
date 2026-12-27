// Well of Death: a fairground at dusk, named after the Maut ka Kuan show. Almost every corner is a tall wall.
export default {
  id: 'well-of-death', name: 'Well of Death', theme: 'mela', weather: 'night', seed: 31, blurb: 'Maut ka Kuan: two wooden wells and a wall in every corner',
  wheels: [[-215, 60, 1, 0.5], [215, 95, 1.1, -0.6]], // big wheels: x, z, size, direction
  medals: [35, 36.5, 41.5, 55],
  points: [
    { x: -390, z: 120, y: 12, on: { surf: 'wood', w: 21 } },
    { x: -360, z: 120, y: 12, start: 1 },
    { x: -230, z: 120, y: 12, on: { lipL: 15 } },
    // first well: one lap up
    { x: -60, z: 120, y: 15, r: 46, bank: 0 },
    { x: -60, z: 212, y: 20, r: 46, bank: 0 },
    { x: -152, z: 212, y: 25, r: 46, bank: 0 },
    { x: -152, z: 120, y: 30, r: 46, bank: 0 },
    { x: -72, z: 120, y: 34, cp: 1, on: { lipL: 0 } },
    // out of the top and over the gap
    { x: -24, z: 120, y: 35, g: 0 },
    { x: 10, z: 120, y: 37.5, g: 0.12, gap: 1 },
    { x: 44, z: 120, y: 37, g: -0.12, gapEnd: 1, on: { w: 24 } },
    { x: 84, z: 120, y: 35, g: 0, on: { lipL: 13, lipR: 13, w: 22 } },
    // half-pipe snake
    { x: 160, z: 120, y: 35, r: 48, bank: 0 },
    { x: 160, z: 20, y: 35, r: 48, bank: 0 },
    { x: 262, z: 20, y: 35, r: 48, bank: 0 },
    { x: 262, z: -86, y: 35, r: 50, bank: 0 },
    { x: 196, z: -86, y: 35, cp: 1, on: { lipL: 0, lipR: 0 } },
    { x: 176, z: -86, y: 35, on: { surf: 'neon' } },
    { x: 120, z: -86, y: 35, on: { surf: 'wood', lipR: 15 } },
    // second well: one lap down
    { x: 0, z: -86, y: 33, r: 44, bank: 0 },
    { x: 0, z: 2, y: 28, r: 44, bank: 0 },
    { x: 88, z: 2, y: 22, r: 44, bank: 0 },
    { x: 88, z: -86, y: 16, r: 44, bank: 0 },
    { x: 10, z: -86, y: 12, on: { lipR: 0 } },
    { x: -50, z: -86, y: 11, g: 0, cp: 1 },
    // logs
    { x: -84, z: -86, y: 11 }, { x: -100, z: -86, y: 12.4 }, { x: -116, z: -86, y: 11 }, { x: -134, z: -86, y: 12.4 }, { x: -150, z: -86, y: 11 },
    // last wall
    { x: -200, z: -86, y: 11, on: { lipR: 15 } },
    { x: -300, z: -86, y: 11, r: 46, bank: 0 },
    { x: -300, z: 8, y: 11, r: 46, bank: 0 },
    { x: -240, z: 8, y: 11, on: { lipR: 0, w: 30 } },
    { x: -140, z: 8, y: 11, finish: 1 },
    { x: -50, z: 8, y: 11 },
  ],
  pads: [{ x: -310, z: 120, u: 0, k: 1 }, { x: -190, z: 120, u: 0, k: 1 }, { x: -46, z: 120, u: 0, k: 2, half: 7 }, { x: 146, z: -86, u: 0, k: 2 }, { x: -186, z: -86, u: 0, k: 1 }, { x: -210, z: 8, u: 0, k: 2 }],
};
