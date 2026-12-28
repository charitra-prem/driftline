// Tracks in menu order. To add one: put a file next to this one and list its name here.
export const TRACKS = ['tidebreaker', 'grand-tour', 'nutcracker', 'well-of-death', 'toboggan', 'ember-ridge', 'whiteout', 'lagoon-nebula', 'first-flight', 'timber-hop', 'skyhook', 'cold-engine'];
// The track that a new player starts on: the easiest and shortest one
export const FIRST = 'timber-hop';
export const loadTrack = async id => (await import(`./${id}.js`)).default;
