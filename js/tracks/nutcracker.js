// Nutcracker: a wooden Christmas track on stilts. Odd corners, a tall wall to ride, a spiral down a wooden well and a half-pipe snake.
export default {
  id: 'nutcracker', name: 'Nutcracker', theme: 'christmas', weather: 'snownight', seed: 25, blurb: 'Wooden floors, odd corners and walls you can ride',
  landmark: [60, -64, 5], // a giant tree in the middle: x, z, size
  medals: [43.5, 45.5, 51, 66],
  points: [
    { x: -330, z: 200, y: 30, on: { surf: 'wood', w: 22 } },
    { x: -300, z: 200, y: 30, start: 1 },
    // kink
    { x: -166, z: 200, y: 30, r: 40 },
    { x: -122, z: 168, y: 30, r: 40 },
    // first tall wall: a hairpin with a 15 m lip on the outside
    { x: -30, z: 168, y: 31, on: { lipR: 15 } },
    { x: 50, z: 168, y: 32, r: 42, bank: 0 },
    { x: 50, z: 84, y: 33, r: 42, bank: 0 },
    { x: 0, z: 84, y: 33, on: { lipR: 0 } },
    // staircase of square corners
    { x: -40, z: 84, y: 34, cp: 1 },
    { x: -92, z: 84, y: 35, r: 22, bank: 0.25 },
    { x: -92, z: 40, y: 38, r: 22, bank: 0.25 },
    { x: -142, z: 40, y: 40, r: 20, bank: 0.25 },
    { x: -142, z: -2, y: 42, r: 20, bank: 0.25 },
    // jump
    { x: -84, z: -2, y: 42, g: 0 },
    { x: -40, z: -2, y: 45, g: 0.13, gap: 1 },
    { x: -12, z: -2, y: 44.8, g: -0.12, gapEnd: 1, on: { w: 30 } },
    { x: 60, z: -2, y: 41, g: 0, cp: 1, on: { w: 24 } },
    // leans the wrong way
    { x: 146, z: -2, y: 42, r: 38, bank: -0.5 },
    { x: 146, z: 95, y: 43, r: 36, bank: 0.6 },
    // the well: a spiral down with the wall on the outside
    { x: 200, z: 95, y: 43, on: { lipR: 15 } },
    { x: 280, z: 95, y: 40, r: 40, bank: 0 },
    { x: 280, z: 15, y: 35, r: 40, bank: 0 },
    { x: 200, z: 15, y: 30, r: 40, bank: 0 },
    { x: 200, z: 95, y: 25, r: 40, bank: 0 },
    { x: 280, z: 95, y: 20, r: 40, bank: 0 },
    { x: 280, z: 30, y: 17, on: { lipR: 0 } },
    { x: 280, z: -20, y: 15, cp: 1 },
    // frozen stretch
    { x: 280, z: -50, y: 14, on: { surf: 'ice', w: 28 } },
    { x: 280, z: -125, y: 13, r: 66, bank: 1.6 },
    { x: 150, z: -125, y: 13, on: { surf: 'wood', w: 22 } },
    // logs
    { x: 104, z: -125, y: 13, cp: 1 }, { x: 88, z: -125, y: 14.3 }, { x: 72, z: -125, y: 13 }, { x: 54, z: -125, y: 14.3 }, { x: 38, z: -125, y: 13 },
    // half-pipe snake
    { x: 0, z: -125, y: 13, on: { lipL: 12, lipR: 12 } },
    { x: -70, z: -125, y: 14, r: 44, bank: 0 },
    { x: -70, z: -215, y: 15, r: 44, bank: 0 },
    { x: -170, z: -215, y: 16, r: 44, bank: 0 },
    { x: -170, z: -125, y: 16, r: 44, bank: 0 },
    { x: -230, z: -125, y: 16, cp: 1, on: { lipL: 0, lipR: 15 } },
    // last wall
    { x: -310, z: -125, y: 15, r: 40, bank: 0 },
    { x: -310, z: -42, y: 14, r: 40, bank: 0 },
    { x: -262, z: -42, y: 14, on: { lipR: 0, w: 30 } },
    { x: -120, z: -42, y: 14, finish: 1 },
    { x: -20, z: -42, y: 14 },
  ],
  pads: [{ x: -230, z: 200, u: 0, k: 1 }, { x: -88, z: -2, u: 0, k: 2, half: 8 }, { x: 90, z: -2, u: 0, k: 1 }, { x: 170, z: 95, u: 0, k: 1 }, { x: 130, z: -125, u: 0, k: 1 }, { x: -240, z: -125, u: 0, k: 1 }, { x: -200, z: -42, u: 0, k: 2 }],
};
