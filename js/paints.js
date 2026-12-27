// The colours a car can have: name -> [paint (linear), how much it lights up when seen straight on, the same colour for text and marks]. Names are stored on the score server: add new ones, never rename one.
// The order is the order in which friends without a choice of their own get them, so neighbours are easy to tell apart.
export const PAINTS = {
  ember: [[.32, .022, .004], .15, '#ff5a1f'], azure: [[.006, .075, .36], .45, '#2f7dff'], lime: [[.19, .33, .008], .15, '#a6e01e'], pearl: [[.62, .61, .58], .1, '#f4f2ea'],
  violet: [[.105, .016, .30], .45, '#9b4dff'], solar: [[.62, .33, .004], .1, '#ffc91a'], aqua: [[.004, .24, .23], .3, '#1fd6cc'], rose: [[.50, .035, .17], .2, '#ff5fae'],
  onyx: [[.013, .014, .017], .9, '#6d7480'], forest: [[.006, .085, .026], .5, '#23a35a'], bronze: [[.17, .070, .022], .8, '#c98a4b'], sky: [[.20, .40, .62], .1, '#9fd2ff'],
};
export const NAMES = Object.keys(PAINTS), paintName = c => c[0].toUpperCase() + c.slice(1), isPaint = c => typeof c === 'string' && Object.hasOwn(PAINTS, c);
// the first colour that is not in `taken`, or null when there is none left
export const freePaint = taken => NAMES.find(c => !taken.includes(c)) ?? null;
