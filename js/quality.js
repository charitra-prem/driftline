// Two pictures: the full one for the Quest and computers, and a lighter one (LITE) for phones, which have less memory and get hot, and for slow laptops. Imports nothing, so everything can read it.
// Shaders made with mat() or Pass see it as `#ifdef LITE`. To compare on any device: ?lite=1 or ?lite=0 in the address.
const ask = k => typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(k), Q = ask('lite'), near = ask('ultra') === '1';
// Phones that can show things in the room also say they support a headset view, so the browser's name has to decide.
const headset = typeof navigator !== 'undefined' && /OculusBrowser|Quest|\bVR\b|Pico|Wolvic/i.test(navigator.userAgent);
export const isPhone = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !headset;
// A laptop or desktop, also one that a headset can be plugged into. Its player can choose the lighter picture (Settings, Picture).
export const isComputer = typeof matchMedia !== 'undefined' && !isPhone && !headset;
const light = () => { try { return isComputer && JSON.parse(localStorage.getItem('driftline.cfg'))?.picture === 'light'; } catch { return false; } };
export const LITE = Q === null ? (isPhone || light()) && !near : Q !== '0';
// A third picture, still an experiment and only on with ?ultra=1: light, shadows and lens worked out as a camera would see them (js/ultra.js).
export const ULTRA = !LITE && near;
// The same for phones and headsets, which have far less memory: smaller pictures and shadow maps, no trees with every twig, fewer rays. ?small=0 or ?small=1 to compare.
export const SMALL = ULTRA && (ask('small') === null ? isPhone || (typeof navigator !== 'undefined' && /OculusBrowser|Quest|Android/i.test(navigator.userAgent)) : ask('small') !== '0');
export const lite = d => LITE ? { ...d, LITE: 1 } : ULTRA ? { ...d, ULTRA: 1, ...(SMALL && { SMALL: 1 }) } : d || {}; // adds the switch to a shader's defines
