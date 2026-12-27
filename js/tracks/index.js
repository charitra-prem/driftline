// Tracks in menu order. To add one: put a file next to this one and list its name here.
export const TRACKS = ['tidebreaker', 'grand-tour', 'nutcracker', 'well-of-death', 'toboggan', 'ember-ridge', 'whiteout'];
export const loadTrack = async id => (await import(`./${id}.js`)).default;
