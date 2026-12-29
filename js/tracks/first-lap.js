// First Lap: where new players start. Wide, short, three gentle bends, and guardrails from start to finish. No gimmicks: the gas and the stick are enough to learn.
export default {
  id: 'first-lap', name: 'First Lap', theme: 'coast', weather: 'afternoon', seed: 12, blurb: 'Start here: short and wide, with guardrails all the way',
  medals: [14.5, 15.5, 18, 26],
  points: [
    { x: -330, z: -180, y: 24, on: { surf: 'tarmac', w: 26, rail: 1 } },
    { x: -300, z: -180, y: 24, start: 1 },
    { x: -120, z: -180, y: 19 },
    { x: 60, z: -180, y: 16, r: 100 },
    { x: 60, z: -50, y: 14, cp: 1 },
    { x: 60, z: 80, y: 13, r: 95 },
    { x: 190, z: 80, y: 13, cp: 1 },
    { x: 320, z: 80, y: 13, r: 95 },
    { x: 320, z: 220, y: 12 },
    { x: 320, z: 370, y: 12, finish: 1 },
    { x: 320, z: 470, y: 12 },
  ],
  pads: [{ x: 320, z: 225, u: 0, k: 1, half: 5 }],
};
