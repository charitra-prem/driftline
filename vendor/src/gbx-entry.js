// Reads the block list of a Trackmania map file and nothing after it. Chunk layouts come from gbx-ts (MIT).
import { GBXReader } from 'gbx-ts/src/GBXReader.ts'; import { DataStream, Logger } from 'gbx-ts/src/Handlers/index.ts'; import 'gbx-ts/src/Classes/Game/index.ts'; import { decompress } from './lzo.js';
Logger.showWarns = Logger.showLogs = Logger.showDebug = false; for (const k of ['warn', 'log', 'debug', 'info', 'error']) if (typeof Logger[k] === 'function') Logger[k] = () => {};
// Unwraps the file: header, references, compression. -> { cls, body }
function unwrap(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let p = 0; const u8 = () => d.getUint8(p++), u32 = () => { const v = d.getUint32(p, true); p += 4; return v; }, str = () => { const n = u32(); const s = new TextDecoder().decode(bytes.subarray(p, p + n)); p += n; return s; };
  if (bytes.length < 40 || String.fromCharCode(u8(), u8(), u8()) !== 'GBX') throw new Error('this is not a Trackmania file');
  const version = d.getUint16(p, true); p += 2; const form = String.fromCharCode(u8()); u8(); const packed = String.fromCharCode(u8()) === 'C'; if (version >= 4) u8(); if (form !== 'B') throw new Error('this file is in the old text form');
  const cls = u32(); if (version >= 6) { const n = u32(); p += n; } else throw new Error('this map file is too old');
  u32(); const ext = u32();
  if (ext > 0) { u32(); const dirs = () => { const n = u32(); for (let i = 0; i < n; i++) { str(); dirs(); } }; dirs(); for (let i = 0; i < ext; i++) { const f = u32(); if (f & 4) u32(); else str(); u32(); if (version >= 5) u32(); if (!(f & 4)) u32(); } }
  let body; if (packed) { const size = u32(), n = u32(); if (size > 4e8) throw new Error('this map is too large'); body = decompress(bytes.subarray(p, p + n), size); } else body = bytes.subarray(p);
  return { cls, body };
}
export const readMap = bytes => { const { cls, body } = unwrap(bytes); if (cls !== 0x03043000 && cls !== 0x24003000) throw new Error('this is a Trackmania file, but not a map'); return blocksOf(body); };
function blocksOf(body) {
  const s = new DataStream(body), r = new GBXReader({ stream: s, classId: 0x03043000 });
  for (let i = 0; i < 400; i++) {
    const id = s.readUInt32(); if (id === 0xfacade01) break; let n = 0; if (s.peekUInt32() === 0x534b4950) { s.readUInt32(); n = s.readUInt32(); if (id !== 0x0304301f) { s.readBytes(n); continue; } }
    if (!r.readChunk(id, false, n)) throw new Error('this map uses a part of the format that I do not know (' + id.toString(16) + ')');
    if ((id & 0xfff) === 0x01f) { const m = r.current; return { name: m.mapName, uid: m.mapInfo?.id, setting: m.decoration?.id, blocks: m.blocks.map(b => ({ name: b.blockName, dir: b.direction, x: b.position.x, y: b.position.y, z: b.position.z, free: !!(b.flags & (1 << 29)), ghost: !!(b.flags & (1 << 28)) })) }; }
  }
  throw new Error('no blocks found in this map');
}

// A map or a replay. A replay holds the whole map as well as a drive around it, and most of Nadeo's own maps hold the author's drive.
// -> { map, run }: run is null, or { t: [seconds], p, q: [[x, y, z], ...] positions and rotations, ground, surf: [material numbers per wheel], turbo, cps: [seconds] }
export async function readFile(bytes) {
  const { cls, body } = unwrap(bytes); let map;
  if (cls === 0x03043000 || cls === 0x24003000) map = blocksOf(body);
  else if (cls === 0x03093000) { let i = 0; while (i < body.length - 3 && !(body[i] === 71 && body[i + 1] === 66 && body[i + 2] === 88)) i++; const n = i >= 4 && i < 64 ? new DataView(body.buffer, body.byteOffset).getUint32(i - 4, true) : 0; if (!n || i + n > body.length) throw new Error('this replay does not have its map inside'); map = readMap(body.slice(i, i + n)); }
  else throw new Error('this is a Trackmania file, but not a map or a replay');
  let run = null; try { run = await readRun(body); } catch { /* the map alone will do */ } return { map, run };
}
async function inflate(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }
async function readRun(B) {
  const v = new DataView(B.buffer, B.byteOffset, B.byteLength); let best = null;
  for (let i = 0; i < B.length - 24; i++) if (B[i] === 0 && B[i + 1] === 0xf0 && B[i + 2] === 0x11 && B[i + 3] === 9 && B[i + 16] === 0x78) {
    const ver = v.getInt32(i + 4, true), n = v.getInt32(i + 12, true); if (ver < 5 || ver > 20 || n <= 0 || i + 16 + n > B.length) continue;
    let r = null; try { r = records(await inflate(B.subarray(i + 16, i + 16 + n)), ver); } catch { continue; } if (r && (!best || r.t.length > best.t.length)) best = r;
  }
  if (!best) return null;
  best.cps = []; for (let i = 0; i < B.length - 24; i++) if (B[i] === 0xb && B[i + 1] === 0x20 && B[i + 2] === 9 && B[i + 3] === 3 && B[i + 4] === 0x50 && B[i + 5] === 0x49) { const n = v.getUint32(i + 12, true), a = []; for (let k = 0; k < n && k < 400 && i + 20 + k * 8 < B.length; k++) a.push(v.getInt32(i + 16 + k * 8, true) / 1000); if (a.length > best.cps.length && a.at(-1) <= best.t.at(-1) + 0.6) best.cps = a; }
  return best;
}
// Layout as documented by GBX.NET: lists of timed samples, of which the car's are the ones we want
function records(R, ver) {
  const v = new DataView(R.buffer); let p = 0; const i32 = () => { const x = v.getInt32(p, true); p += 4; return x; }, u8 = () => R[p++], cls = [];
  i32(); i32(); for (let i = i32(); i > 0; i--) { cls.push(i32() >>> 0); p += 12; const n = i32(); p += n + 4; } for (let i = i32(); i > 0; i--) p += ver >= 4 ? 12 : 8;
  const cars = []; let more = u8();
  while (more) {
    const type = i32(); p += ver >= 6 ? 16 : 12; const S = [];
    if (ver < 11) while (u8()) { const t = i32(), n = i32(); S.push([t, R.subarray(p, p + n)]); p += n; }
    else { const n = i32(); if (n) { const size = i32(); let t = 0; for (let i = 0; i < n; i++) S.push([t += i32(), new Uint8Array(size)]); for (let i = 0; i < size; i++) { let a = 0; for (let k = 0; k < n; k++) S[k][1][i] = a = a + R[p++] & 255; } } }
    more = u8(); while (u8()) { p += 8; const n = i32(); p += n; }
    if (cls[type] === 0x0a018000 && S.length > 1 && S[0][1].length >= 92) cars.push(S);
  }
  if (!cars.length) return null; cars.sort((a, b) => a[0][0] - b[0][0]); const car = []; // a map that swaps the car for another starts a new list each time
  for (const S of cars) for (const e of S) if (!car.length || e[0] > car.at(-1)[0]) car.push(e);
  const o = { t: [], p: [], q: [], ground: [], surf: [], turbo: [], v: [] };
  for (const [t, b] of car) {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength), an = d.getUint16(59, true) / 65535 * Math.PI, h = d.getInt16(61, true) / 32767 * Math.PI, e = d.getInt16(63, true) / 32767 * Math.PI / 2, s = Math.sin(an);
    o.t.push(t / 1000); o.p.push([47, 51, 55].map(k => d.getFloat32(k, true))); o.q.push([s * Math.cos(e) * Math.cos(h), s * Math.cos(e) * Math.sin(h), s * Math.sin(e), Math.cos(an)]);
    o.v.push(Math.exp(d.getInt16(65, true) / 1000)); o.ground.push(b[89] & 1); o.surf.push([b[24], b[26], b[28], b[30]]); o.turbo.push(b[31] & 0x82 ? 1 : 0);
  }
  return o;
}
