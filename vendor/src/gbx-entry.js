// Reads the block list of a Trackmania map file and nothing after it. Chunk layouts come from gbx-ts (MIT).
import { GBXReader } from 'gbx-ts/src/GBXReader.ts'; import { DataStream, Logger } from 'gbx-ts/src/Handlers/index.ts'; import 'gbx-ts/src/Classes/Game/index.ts'; import { decompress } from './lzo.js';
Logger.showWarns = Logger.showLogs = Logger.showDebug = false; for (const k of ['warn', 'log', 'debug', 'info', 'error']) if (typeof Logger[k] === 'function') Logger[k] = () => {};
export function readMap(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let p = 0; const u8 = () => d.getUint8(p++), u32 = () => { const v = d.getUint32(p, true); p += 4; return v; }, str = () => { const n = u32(); const s = new TextDecoder().decode(bytes.subarray(p, p + n)); p += n; return s; };
  if (bytes.length < 40 || String.fromCharCode(u8(), u8(), u8()) !== 'GBX') throw new Error('this is not a Trackmania file');
  const version = d.getUint16(p, true); p += 2; const form = String.fromCharCode(u8()); u8(); const packed = String.fromCharCode(u8()) === 'C'; if (version >= 4) u8(); if (form !== 'B') throw new Error('this file is in the old text form');
  const cls = u32(); if (cls !== 0x03043000 && cls !== 0x24003000) throw new Error('this is a Trackmania file, but not a map'); if (version >= 6) { const n = u32(); p += n; } else throw new Error('this map file is too old');
  u32(); const ext = u32();
  if (ext > 0) { u32(); const dirs = () => { const n = u32(); for (let i = 0; i < n; i++) { str(); dirs(); } }; dirs(); for (let i = 0; i < ext; i++) { const f = u32(); if (f & 4) u32(); else str(); u32(); if (version >= 5) u32(); if (!(f & 4)) u32(); } }
  let body; if (packed) { const size = u32(), n = u32(); if (size > 4e8) throw new Error('this map is too large'); body = decompress(bytes.subarray(p, p + n), size); } else body = bytes.subarray(p);
  const s = new DataStream(body), r = new GBXReader({ stream: s, classId: 0x03043000 });
  for (let i = 0; i < 400; i++) {
    const id = s.readUInt32(); if (id === 0xfacade01) break; let n = 0; if (s.peekUInt32() === 0x534b4950) { s.readUInt32(); n = s.readUInt32(); if (id !== 0x0304301f) { s.readBytes(n); continue; } }
    if (!r.readChunk(id, false, n)) throw new Error('this map uses a part of the format that I do not know (' + id.toString(16) + ')');
    if ((id & 0xfff) === 0x01f) { const m = r.current; return { name: m.mapName, uid: m.mapInfo?.id, setting: m.decoration?.id, blocks: m.blocks.map(b => ({ name: b.blockName, dir: b.direction, x: b.position.x, y: b.position.y, z: b.position.z, free: !!(b.flags & (1 << 29)), ghost: !!(b.flags & (1 << 28)) })) }; }
  }
  throw new Error('no blocks found in this map');
}
