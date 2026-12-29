// Tracks in menu order, the easy ones first. To add one: put a file next to this one and list its name here.
export const TRACKS = ['first-lap', 'timber-hop', 'first-flight', 'toboggan', 'daydream', 'hopscotch', 'nautilus', 'needle-eye', 'pinball', 'rough-sea', 'spring-thaw', 'black-run', 'old-coaster', 'tidebreaker', 'grand-tour', 'nutcracker', 'well-of-death', 'ember-ridge', 'whiteout', 'lagoon-nebula', 'mushroom-trip', 'kaleidoscope', 'deep-dream', 'wide-awake', 'hypnosis', 'upside-down', 'skyhook', 'cold-engine'];
// The track that a new player starts on: the easiest and shortest one
export const FIRST = 'first-lap';
export const loadTrack = async id => (await import(`./${id}.js`)).default;
