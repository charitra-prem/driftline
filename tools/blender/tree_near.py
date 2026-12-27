"""A tree for the camera-like picture (?ultra=1): real twigs instead of clusters. python tree_near.py <folder of the Poly Haven model> <out> <name> <scale> <material ending of the leaves> [wood triangles] [share of the twigs]
Every loose twig of the scan is replaced by one bent strip that carries the same photograph, so the crown keeps all its leaves and gaps at a tenth of the triangles.
Writes <name>.bin: a line of JSON, then per part positions (float32), normals (int8 x4), uv (float32), crown depth (uint8 x4) and indices (uint32). Needs: pip install bpy scipy pillow"""
import sys, json, os, numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
src, out, name, scale, leafy = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]
want = int(sys.argv[6]) if len(sys.argv) > 6 else 40000; share = float(sys.argv[7]) if len(sys.argv) > 7 else 1
i = os.path.basename(src.rstrip('/')); j = json.load(open(f'{src}/{i}.gltf')); B = [np.memmap(f"{src}/{b['uri']}", np.uint8, 'r') for b in j['buffers']]
T = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(k):
    a = j['accessors'][k]; v = j['bufferViews'][a['bufferView']]; d = np.dtype(T[a['componentType']]); n = K[a['type']]; at = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    assert not st or st == d.itemsize * n; return np.frombuffer(B[v['buffer']], d, a['count'] * n, at).reshape(-1, n)
prims = {j['materials'][p['material']]['name']: p for m in j['meshes'] for p in m['primitives']}
get = lambda p: (acc(p['attributes']['POSITION']) * scale, acc(p['attributes']['NORMAL']), acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3).astype(np.int64))
parts = []
leaf = next(k for k in prims if k.endswith(leafy)); P, N, U, F = get(prims[leaf]); n = len(P)
_, lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(n, n)), directed=False); c = lab.max() + 1; order = np.argsort(lab, kind='stable'); cnt = np.bincount(lab); st = np.r_[0, np.cumsum(cnt)]
print(name, 'twigs', c, 'of', np.median(cnt), 'corners', len(F), 'triangles')
rng = np.random.default_rng(4); cen = np.stack([np.bincount(lab, P[:, k]) / cnt for k in range(3)], 1); crown = cen.mean(0); E = np.maximum(np.percentile(np.abs(cen - crown), 96, axis=0), .1)
p, nn, uv, ao, ix = [], [], [], [], []; GX, GY = (2, 4)
for q in range(c):
    if cnt[q] < 6 or rng.random() > share: continue
    v = order[st[q]:st[q + 1]]; u, x = U[v], P[v]; lo, hi = u.min(0), u.max(0); d = np.maximum(hi - lo, 1e-6)
    if d.max() > .7: continue
    t = (u - lo) / d * 2 - 1; bend = len(v) > 14; f = lambda t: np.c_[np.ones(len(t)), t, t[:, :1] * t[:, 1:], t ** 2] if bend else np.c_[np.ones(len(t)), t]
    M = f(t); W = np.linalg.solve(M.T @ M + np.eye(M.shape[1]) * 1e-4 * len(v), M.T @ x); long = d[1] >= d[0]; gx, gy = (GX, GY) if long else (GY, GX)
    if not bend: gx = gy = 1
    a, b = np.meshgrid(np.linspace(-1, 1, gx + 1), np.linspace(-1, 1, gy + 1)); t = np.c_[a.ravel(), b.ravel()]; y = f(t) @ W; k = sum(map(len, p)); p.append(y); uv.append(lo + (t + 1) / 2 * d)
    m = N[v].mean(0); m /= np.linalg.norm(m) + 1e-6; e = (cen[q] - crown) / E; s = e / E + [0, .25 / E[1], 0]; s /= np.linalg.norm(s) + 1e-6
    w = m * np.sign(m @ s + 1e-6) * .75 + s; nn.append(np.tile(w / np.linalg.norm(w), (len(y), 1))); ao.append(np.full(len(y), np.clip(.35 + .5 * np.linalg.norm(e) + .15 * e[1], 0, 1)))
    r = np.arange((gx + 1) * (gy + 1)).reshape(gy + 1, gx + 1) + k; A, C, D, G = r[:-1, :-1].ravel(), r[:-1, 1:].ravel(), r[1:, 1:].ravel(), r[1:, :-1].ravel(); ix.append(np.c_[A, C, D, A, D, G].reshape(-1, 3))
parts.append(('leaves', leaf, np.concatenate(p), np.concatenate(nn), np.concatenate(uv), np.concatenate(ao), np.concatenate(ix)))
import bpy
for k, q in prims.items():
    if k == leaf: continue
    P, N, U, F = get(q); goal = want * (.5 if 'branch' in k else .5)
    if len(F) > 3e5:  # far more thin wood than anyone can see: keep the longest pieces
        _, l = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(P),) * 2), directed=False); m = l.max() + 1; lo = np.full((m, 3), 1e9); hi = -lo
        for a in range(3): np.minimum.at(lo[:, a], l, P[:, a]); np.maximum.at(hi[:, a], l, P[:, a])
        size = np.linalg.norm(hi - lo, axis=1); F = F[size[l[F[:, 0]]] > np.sort(size)[-min(m, 2500)]]
    us, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); P, N, U = P[us], N[us], U[us]
    me = bpy.data.meshes.new('w'); me.from_pydata(P.tolist(), [], F.tolist()); me.uv_layers.new(name='uv').data.foreach_set('uv', U[F.ravel()].ravel()); o = bpy.data.objects.new('w', me); bpy.context.scene.collection.objects.link(o)
    if len(F) > goal: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = goal / len(F)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); L = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('loops', L); V = np.empty(len(e.loops), np.int32); e.loops.foreach_get('vertex_index', V); co = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', co); co = co.reshape(-1, 3); w = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', w); w = w.reshape(-1, 2)
    pos, uu = co[V[L]], w[L]; tri = pos.reshape(-1, 3, 3); fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]).repeat(3, 0); key = np.unique(np.round(pos * 1000).astype(np.int64) @ np.array([1, 1 << 20, 1 << 40]), return_inverse=True)[1]
    sm = np.stack([np.bincount(key, fn[:, a]) for a in range(3)], 1)[key]; sm /= np.linalg.norm(sm, axis=1, keepdims=True) + 1e-9; ee = np.linalg.norm((pos - crown) / E, axis=1); a = np.clip(.45 + .45 * ee, 0, 1)
    pk, ii = np.unique(np.c_[np.round(pos, 4), np.round(uu, 4)], axis=0, return_index=True)[1], None; inv = np.unique(np.c_[np.round(pos, 4), np.round(uu, 4)], axis=0, return_inverse=True)[1].reshape(-1)
    parts.append(('wood', k, pos[pk], sm[pk], uu[pk], a[pk], inv.reshape(-1, 3))); bpy.data.objects.remove(o)
head, blob = [], b''
for tag, k, p, nr, uv, ao, ix in parts:
    pad = lambda x: np.c_[np.clip(np.round(x * 127), -127, 127), np.zeros(len(x))].astype(np.int8); a4 = np.repeat((ao * 255).astype(np.uint8)[:, None], 4, 1); head.append(dict(tag=tag, mat=k, v=len(p), i=int(ix.size))); print(' ', tag, k, len(ix), 'triangles')
    blob += p.astype('<f4').tobytes() + pad(nr).tobytes() + uv.astype('<f4').tobytes() + a4.tobytes() + ix.astype('<u4').tobytes()
h = json.dumps(dict(parts=head, crown=[round(float(v), 3) for v in crown])).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'; open(f'{out}/{name}.bin', 'wb').write(h + blob); print(name, (len(h) + len(blob)) >> 10, 'KB')
