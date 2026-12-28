// What every part of the game shares: settings, the renderer, input, sound, the camera and `g`, the state of the current session.
import { Sound } from '../audio.js';
import { THREE } from '../gfx.js';
import { Input } from '../input.js';
import { mapIds } from '../mymaps.js';
import { Post } from '../post.js';
import { LITE, SMALL, ULTRA } from '../quality.js';
import { FIRST, TRACKS } from '../tracks/index.js';
import { UltraPost } from '../ultra.js';
import { TV } from '../xr.js';

export const $ = id => document.getElementById(id), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('driftline.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('driftline.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
export const W = 1920, H = 1080;
export const cfg = Object.assign({ cam: 0, music: 35, sfx: 80, sens: 100, livery: 'ember', size: 3.4, dist: 2.7, lift: 0, haptic: 75, track: FIRST, weather: 'track' }, store.get('cfg', {})); export const save = () => store.set('cfg', cfg);
cfg.ghosts ??= cfg.ghost === 0 ? 'off' : 'friends'; // whose ghost cars you see: friends (until one has raced the track: your own best run, or the pace car before that), best or off
{ const t = new URLSearchParams(location.search).get('track'); if (t) cfg.track = t; const w = new URLSearchParams(location.search).get('weather'); if (w) cfg.weather = w; }
export const allTracks = () => [...TRACKS, ...mapIds()]; // ours first, then the player's own maps
if (!allTracks().includes(cfg.track)) cfg.track = FIRST;

export const canvas = $('view'), gl = canvas.getContext('webgl2', { xrCompatible: true, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
if (!gl) { $('status').textContent = 'This browser has no WebGL 2, which the game needs.'; throw new Error('no webgl2'); }
export const r = new THREE.WebGLRenderer({ canvas, context: gl }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 1); r.info.autoReset = false; r.debug.checkShaderErrors = !!new URLSearchParams(location.search).get('debug');
export const input = new Input(), snd = new Sound(), tv = new TV(r, gl); tv.size = cfg.size; tv.dist = cfg.dist; tv.lift = cfg.lift;
snd.vol = { sfx: cfg.sfx / 100, music: cfg.music / 100 }; input.sens = cfg.sens / 100; input.haptic = cfg.haptic / 100;
export const post = SMALL ? new UltraPost(r, W * .65, H * .65) : ULTRA ? new UltraPost(r, W, H) : LITE ? new Post(r, W * .85, H * .85) : new Post(r, W, H), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
export const cam = new THREE.PerspectiveCamera(70, W / H, .25, 7000); cam.matrixAutoUpdate = true;
export const g = { state: 'load', time: 0, menuSel: 0, page: 'main', tab: 0, pt: 0, t: 0, best: null, cpDone: 0, cpFrac: [], split: null, splitT: 0, count: null, goT: 0, hint: null, progress: 0, target: 0 };
window.__game = g;
