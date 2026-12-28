"""Everyday things for the camera-like picture (?ultra=1): python props.py <folder with the Poly Haven models> <out folder> <name=model:part,part:scale:triangles> ...
Joins the named parts of a model (all parts if none are named), moves them to the middle, thins them out, and writes props.bin (a line of JSON, then positions, normals, uv and indices per thing) and two pictures per model: <model>.webp (colour, cut-out shape) and <model>-n.webp (normal x, y, roughness). Needs: pip install bpy pillow"""
import sys, json, os, glob, numpy as np, bpy
from PIL import Image
from scipy.spatial.transform import Rotation
src, out = sys.argv[1:3]; T = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}; head, blob, seen = [], b'', {}
for a in sys.argv[3:]:
    name, rest = a.split('='); model, parts, scale, want = rest.split(':'); parts = [p for p in parts.split(',') if p]; d = f'{src}/{model}'; j = json.load(open(f'{d}/{model}.gltf')); B = [np.memmap(f"{d}/{b['uri']}", np.uint8, 'r') for b in j['buffers']]
    def acc(k):
        a = j['accessors'][k]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); n = K[a['type']]; return np.frombuffer(B[v['buffer']], t, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    mats = {}
    for n in j['nodes']:
        if 'mesh' not in n or (parts and not any(n['name'].startswith(p) for p in parts)): continue
        for p in j['meshes'][n['mesh']]['primitives']:
            m = j['materials'][p['material']]
            if 'baseColorTexture' not in m.get('pbrMetallicRoughness', {}): continue
            P = acc(p['attributes']['POSITION']) * np.array(n.get('scale', [1, 1, 1])); P = Rotation.from_quat(n.get('rotation', [0, 0, 0, 1])).apply(P) + np.array(n.get('translation', [0, 0, 0])); mats.setdefault(p['material'], []).append((P, acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3).astype(np.int64)))
    allp = np.concatenate([q[0] for v in mats.values() for q in v]); lo, hi = allp.min(0), allp.max(0); mid = np.array([(lo[0] + hi[0]) / 2, 0 if lo[1] > -1 else lo[1], (lo[2] + hi[2]) / 2]); total = sum(len(q[2]) for v in mats.values() for q in v); subs = []
    for mi, qs in mats.items():
        k = 0; F, P, U = [], [], []
        for p, u, f in qs: F.append(f + k); P.append((p - mid) * float(scale)); U.append(u); k += len(p)
        F, P, U = np.concatenate(F), np.concatenate(P), np.concatenate(U); me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], F.tolist()); me.uv_layers.new(name='uv').data.foreach_set('uv', U[F.ravel()].ravel().astype(np.float32)); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); r = float(want) / total
        leafy = j['materials'][mi].get('alphaMode', 'OPAQUE') != 'OPAQUE' or model.split('_')[0] in ('fern', 'shrub', 'nettle', 'weed', 'dandelion', 'grass')
        if not leafy: w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5
        if r < 1: x = o.modifiers.new('d', 'DECIMATE'); x.ratio = r
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); L = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('loops', L); V = np.empty(len(e.loops), np.int32); e.loops.foreach_get('vertex_index', V); co = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', co); co = co.reshape(-1, 3); w = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', w); w = w.reshape(-1, 2)
        pos, uu = co[V[L]], w[L]; tri = pos.reshape(-1, 3, 3); fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); fu = fn / (np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12); fr = fu.repeat(3, 0); fn = fn.repeat(3, 0); key = np.unique(np.round(pos * 4000).astype(np.int64) @ np.array([1, 1 << 20, 1 << 40]), return_inverse=True)[1].reshape(-1)
        sm = np.stack([np.bincount(key, fn[:, q]) for q in range(3)], 1)[key]; sm /= np.linalg.norm(sm, axis=1, keepdims=True) + 1e-12; hard = (sm * fr).sum(1) < .6; sm[hard] = fr[hard]
        if leafy: sm = fr * np.sign(fr[:, 1:2] + 1e-6) * .5 + [0, .8, 0]; sm /= np.linalg.norm(sm, axis=1, keepdims=True)
        _, ii, inv = np.unique(np.c_[np.round(pos, 4), np.round(uu, 4), np.round(sm, 1)], axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); pk = ii
        pic = [os.path.basename(j['images'][j['textures'][j['materials'][mi][a][b]['index'] if b else 0]['source']]['uri']) for a, b in (('pbrMetallicRoughness', 'baseColorTexture'),)][0]; tag = pic.split('_diff')[0]
        if tag not in seen:
            f = lambda k: Image.open(next(q for q in sorted(glob.glob(f'{d}/textures/{tag}_{k}_[12]k*'), key=lambda q: '_cut' not in q))); im = f('diff'); im = im.convert('RGBA'); im.thumbnail((1024, 1024)); im.save(f'{out}/{tag}.webp', quality=86, exact=True); nn = np.asarray(f('nor_gl').convert('RGB')).copy(); nn[..., 2] = np.asarray(f('arm').convert('RGB'))[..., 1] if glob.glob(f'{d}/textures/{tag}_arm_*') else np.asarray(f('rough').convert('L')); nn = Image.fromarray(nn); nn.thumbnail((1024, 1024)); nn.save(f'{out}/{tag}-n.webp', quality=84); seen[tag] = 1
        subs.append(dict(pic=tag, leafy=bool(leafy), v=len(pk), i=int(len(inv)))); n8 = np.c_[np.round(sm[pk] * 127), np.zeros(len(pk))].astype(np.int8); blob += pos[pk].astype('<f4').tobytes() + n8.tobytes() + uu[pk].astype('<f4').tobytes() + inv.astype('<u4').tobytes(); bpy.data.objects.remove(o)
    head.append(dict(name=name, size=[round(float(v), 3) for v in (hi - lo) * float(scale)], parts=subs)); print(name, [s['i'] // 3 for s in subs], head[-1]['size'])
h = json.dumps(head).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'; open(f'{out}/props.bin', 'wb').write(h + blob); print(len(blob) >> 10, 'KB')
