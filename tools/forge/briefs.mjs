// `loose`: the least share of pieces on dirt, grass or ice. What a track should be, before anything is laid out. `kinds` may be used, `must` have to be, `n` is about how many pieces.
export const BRIEFS = {
  // first tracks for a new friend: short, wide, one or two easy surprises. `easy` judges them by clumsy, slow-reacting drivers, who should not be put back even once
  hello: { n: 7, easy: 1, time: [17, 25], bend: [1.2, 2.2], gap: 6, gate: 240, surfs: ['tarmac', 'tarmac', 'neon'], kinds: ['straight', 'bend', 'chicane', 'wall', 'spring', 'float', 'cruise', 'rollers'], must: ['float', 'wall', 'bend'], floor: 12 },
  sledge: { n: 6, easy: 1, time: [18, 27], bend: [1.2, 5], gap: 6, gate: 240, surfs: ['wood'], kinds: ['straight', 'bend', 'wall', 'snake', 'spring', 'roll', 'rollers'], must: ['snake', 'spring'], floor: 12 },
  // stunt road in the sky: reactor flights, springboards and walls
  stunt: { n: 12, time: [30, 42], surfs: ['neon', 'tarmac'], kinds: ['straight', 'bend', 'chicane', 'wall', 'jump', 'float', 'spring', 'cruise', 'spiral'], must: ['float', 'spring', 'wall'], floor: 30 },
  // wooden wall-riding with a dead engine: momentum is everything
  momentum: { n: 11, time: [32, 45], bend: [2, 5], surfs: ['wood', 'ice'], kinds: ['straight', 'bend', 'wall', 'snake', 'spiral', 'roll', 'spring', 'jump'], must: ['roll', 'snake', 'spiral'], floor: 12 },
  // rally: loose bends to slide, rollers and springboards over the canyon
  rally: { n: 13, time: [42, 56], bend: [2.5, 4], gap: 10, surfs: ['dirt', 'dirt', 'grass', 'tarmac'], kinds: ['straight', 'bend', 'chicane', 'jump', 'spring', 'cruise', 'rollers', 'wall', 'float'], loose: .6, must: ['float', 'cruise', 'chicane', 'rollers'], floor: 12 },
};
