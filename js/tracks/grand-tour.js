// Grand Tour: the classic. Smooth tarmac, long drifts, one tall wall and one jump.
export default {
  id: 'grand-tour', name: 'Grand Tour', theme: 'coast', weather: 'sunset', puddles: .17, seed: 63, blurb: 'Classic road: long drifts, a tall wall and one big jump',
  medals: [33.5, 35, 40, 53],
  points: [
    { x: -340, z: 220, y: 9, on: { surf: 'tarmac', w: 25 } },
    { x: -310, z: 220, y: 9, start: 1 },
    // fast opening bends
    { x: -90, z: 220, y: 10, r: 80, bank: 1.3 },
    { x: -40, z: 120, y: 13, r: 75, bank: 1.3 },
    // long drift, turning back on itself
    { x: 110, z: 120, y: 15, r: 62, bank: 1.2, cp: 1 },
    { x: 110, z: 250, y: 15, r: 62, bank: 1.2 },
    { x: 280, z: 250, y: 14, r: 60, bank: 1.3 },
    // wall on the way back
    { x: 280, z: 110, y: 15, cp: 1, on: { lipR: 14 } },
    { x: 280, z: -60, y: 17, r: 46, bank: 0 },
    { x: 186, z: -60, y: 18, r: 46, bank: 0 },
    { x: 186, z: 0, y: 19, on: { lipR: 0 } },
    // hairpin and a chicane up the hill
    { x: 186, z: 44, y: 20, r: 32, bank: 1.2 },
    { x: 60, z: 44, y: 22, r: 40, bank: 0.7 },
    { x: 60, z: 0, y: 23, cp: 1 },
    { x: 60, z: -50, y: 24, r: 42, bank: 0.6 },
    { x: -20, z: -50, y: 25, r: 36, bank: 0.6 },
    { x: -20, z: -98, y: 26, cp: 1 },
    { x: -20, z: -160, y: 27, r: 54, bank: 1.3 },
    // jump over the road below
    { x: -76, z: -160, y: 28, g: 0 },
    { x: -114, z: -160, y: 31, g: 0.13, gap: 1 },
    { x: -148, z: -160, y: 31, g: -0.12, gapEnd: 1, on: { w: 27 } },
    { x: -210, z: -160, y: 27, g: 0, on: { w: 25 } },
    // sweepers down to the sea
    { x: -330, z: -160, y: 24, r: 66, bank: 1.6 },
    { x: -330, z: -10, y: 19, r: 60, bank: 1.4 },
    { x: -180, z: -10, y: 15, r: 58, bank: 1.3, cp: 1 },
    { x: -180, z: 110, y: 12, r: 50, bank: 1.3 },
    { x: -250, z: 110, y: 11, on: { w: 30 } },
    { x: -330, z: 110, y: 11, finish: 1 },
    { x: -430, z: 110, y: 11 },
  ],
  pads: [{ x: -230, z: 220, u: 0, k: 1 }, { x: 190, z: 250, u: 0, k: 1 }, { x: 130, z: 44, u: 0, k: 1 }, { x: -92, z: -160, u: 0, k: 2, half: 7 }, { x: -240, z: -160, u: 0, k: 1 }, { x: -260, z: 110, u: 0, k: 1 }],
};
