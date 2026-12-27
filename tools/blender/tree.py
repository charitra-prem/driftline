"""Turn a scanned, multi-million triangle tree into one a headset can draw by the hundred.
  python tree.py <tree.gltf> <out folder> <name> <scale> --leaf <material,..> [--trunk <material>] [--twig <material,..>] [--object <name>] [--tris <trunk triangles>]
Leaves are grouped into clusters. Each cluster is photographed from three sides onto one picture (the atlas) and comes back as three crossed cards.
For the far version the whole tree is photographed from eight sides, together with which way each spot faces, so the light on it can change.
The trunk is a real mesh, thinned out. Every tree in the game, with its command, is listed in tools/blender/trees.sh.
Needs: pip install bpy scipy pillow (Blender 5.3 as a module, runs without a graphics card).
Writes <name>.webp (cards, then the far views, then their directions), <name>-bark.webp, <name>.json (geometry, metres, y up)."""
import argparse, bpy, sys, json, os, numpy as np
from PIL import Image
from mathutils import Matrix
from scipy.cluster.vq import kmeans2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

ap = argparse.ArgumentParser(); [ap.add_argument(a) for a in ('src', 'out', 'name')]; ap.add_argument('scale', type=float)
for a in ('--leaf', '--trunk', '--twig', '--object'): ap.add_argument(a, default='')
ap.add_argument('--tris', type=int, default=700); opt = ap.parse_args()
out, name, scale, tris, names = opt.out, opt.name, opt.scale, opt.tris, lambda s: [x for x in s.split(',') if x]
SIZE, COLS, ROWS, FAR, SIDES = 2048, 12, 9, 256, 8  # 12 x 9 cards on top; below them a strip of far views and a strip of their directions
CELL = SIZE / COLS
K = COLS * ROWS // 3
rnd = np.random.default_rng(5)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=opt.src)
sc = bpy.context.scene
ob = next(o for o in sc.objects if o.type == 'MESH' and o.name.startswith(opt.object))
for o in list(sc.objects):
    if o != ob: bpy.data.objects.remove(o)
me = ob.data
mats = [m.name for m in me.materials]
nv, nl, nf = len(me.vertices), len(me.loops), len(me.polygons)
co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv); lv = lv.reshape(-1, 3)
mi = np.empty(nf, np.int32); me.polygons.foreach_get('material_index', mi)
uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
print('faces', nf, mats)

def loose(F):
    """Which loose part each corner belongs to, and how many there are."""
    u, inv = np.unique(F, return_inverse=True); q = inv.reshape(-1, 3)
    n, lab = connected_components(coo_matrix((np.ones(len(q) * 2), (np.r_[q[:, 0], q[:, 1]], np.r_[q[:, 1], q[:, 2]])), shape=(len(u),) * 2), directed=False)
    return u, q, n, lab

def mesh(tag, F, UV, V, mat):
    """New object from faces F (indices into V)."""
    used, inv = np.unique(F, return_inverse=True)
    m = bpy.data.meshes.new(tag); F2 = inv.reshape(-1, 3)
    m.vertices.add(len(used)); m.vertices.foreach_set('co', V[used].ravel())
    m.loops.add(F2.size); m.loops.foreach_set('vertex_index', F2.ravel().astype(np.int32))
    m.polygons.add(len(F2)); m.polygons.foreach_set('loop_start', np.arange(0, F2.size, 3, dtype=np.int32))
    m.uv_layers.new(name='uv').data.foreach_set('uv', UV.ravel()); m.materials.append(mat); m.update(); m.validate()
    o = bpy.data.objects.new(tag, m); sc.collection.objects.link(o); return o

def unlit(m):
    """Show only the material's own colour, so light is added by the game and not baked in."""
    t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
    e = t.nodes.new('ShaderNodeEmission'); tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader')
    c, a = b.inputs['Base Color'], b.inputs['Alpha']
    if c.links:
        n = c.links[0].from_node
        while n.type != 'TEX_IMAGE': n = next(i for i in n.inputs if i.links).links[0].from_node  # past the vertex colours, which hold wind weights
        t.links.new(n.outputs['Color'], e.inputs[0])
    if a.links: t.links.new(a.links[0].from_socket, mx.inputs[0])
    else: mx.inputs[0].default_value = 1
    t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs['Surface'])

M = {k: me.materials[i] for i, k in enumerate(mats)}
for m in M.values(): unlit(m)
if opt.trunk:
    bark = next(n for n in M[opt.trunk].node_tree.nodes if n.type == 'EMISSION').inputs[0].links[0].from_node
    while bark.type != 'TEX_IMAGE': bark = next(i for i in bark.inputs if i.links).links[0].from_node
sel = lambda ks: np.isin(mi, [mats.index(k) for k in ks])

# --- clusters: whole leaves only, so no card shows a cut edge
LF, LU, LM = lv[sel(names(opt.leaf))], uv[sel(names(opt.leaf))], mi[sel(names(opt.leaf))]
u, F, n, lab = loose(LF)
cnt = np.bincount(lab); mid = np.stack([np.bincount(lab, co[u][:, i]) / cnt for i in range(3)], 1)
cen, cl = kmeans2(mid, K, minit='++', seed=3, iter=40)
print('leaves', n, 'clusters', K)
fcl = cl[lab[F[:, 0]]]
parts = [(LF[LM == q], LU[LM == q], fcl[LM == q], me.materials[q]) for q in np.unique(LM)]
rad = np.array([np.percentile(np.linalg.norm(co[LF[fcl == i]].reshape(-1, 3) - cen[i], axis=1), 98) if (fcl == i).any() else .1 for i in range(K)])
thin = []
if opt.trunk:
    BF, BU = lv[sel([opt.trunk])], uv[sel([opt.trunk])]; same = np.unique(np.round(co * 2000).astype(np.int64) @ np.array([1, 1 << 20, 1 << 40]), return_index=True, return_inverse=True); weld = same[1][same[2]].astype(np.int32)  # the scan is cut along the seams of its picture
    bu, bf, bn, bl = loose(weld[BF]); hi = np.full(bn, -1e9); lo = -hi; np.maximum.at(hi, bl, co[bu][:, 2]); np.minimum.at(lo, bl, co[bu][:, 2]); big = (hi - lo) > .3 * co[np.unique(lv)][:, 2].max(); keep = big[bl[bf[:, 0]]]  # loose thin branches go onto the cards
    if not keep.any(): keep[:] = True
    thin = [(BF[~keep], BU[~keep], opt.trunk)] if (~keep).any() else []; BF, BU = BF[keep], BU[keep]
for TF, TU, tw in thin + [(lv[sel([q])], uv[sel([q])], q) for q in names(opt.twig)]:
    c = co[TF].mean(1)
    d = np.linalg.norm(c[:, None] - cen[None], axis=2) if len(c) < 4e5 else np.concatenate([np.linalg.norm(q[:, None] - cen[None], axis=2) for q in np.array_split(c, 20)])
    t = d.argmin(1); ok = d.min(1) < rad[t]; parts.append((TF[ok], TU[ok], t[ok], M[tw]))

# --- lay every card out flat on one big sheet and photograph it once
W = SIZE / CELL  # sheet is W cells wide, 1 unit = 1 cell
cards = []; AX = [np.eye(3), Rotation.from_euler('y', 90, degrees=True).as_matrix(), Rotation.from_euler('x', 90, degrees=True).as_matrix()]
rot = Rotation.from_euler('zxy', np.c_[rnd.uniform(0, 360, K), rnd.uniform(-20, 20, K), rnd.uniform(-20, 20, K)], degrees=True).as_matrix()
def put(m, R, k, at):
    """Another copy of a mesh, turned by R, scaled by k and placed; copies share memory."""
    o = bpy.data.objects.new('copy', m); X = np.eye(4); X[:3, :3] = R * k; X[:3, 3] = at; o.matrix_world = Matrix(X.tolist()); sc.collection.objects.link(o)
for F0, U0, c0, mt in parts:
    for i in range(K):
        s = c0 == i
        if not s.any(): continue
        o = mesh('cluster', F0[s], U0[s], co - cen[i], mt); o.hide_render = True
        for a in range(3): k = i * 3 + a; put(o.data, AX[a] @ rot[i].T, .485 / rad[i], (k % COLS + .5, W - (k // COLS + .5), 0))
for i in range(K):
    for a in range(3):
        k = i * 3 + a; R = AX[a] @ rot[i].T; r = rad[i] / .485 * .5; x, y = k % COLS, k // COLS
        cor = [(cen[i] + R.T @ np.array([sx * r, sy * r, 0])).tolist() for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        cards.append((cor, [x / COLS, (W - y - 1) / W, (x + 1) / COLS, (W - y) / W], cen[i].tolist()))
used = co[np.unique(lv)]; H = used[:, 2].max(); half = max(np.abs(used[:, :2]).max(), H / 2) * 1.02; fw = W * FAR / SIZE
crown = mid.mean(0); E = np.maximum(np.percentile(np.abs(mid - crown), 96, axis=0), .1); E[:2] = E[:2].max()  # half sizes of the crown, taken as an egg
stand = Rotation.from_euler('x', -90, degrees=True).as_matrix(); f = fw * .5 / half; turns = [stand @ Rotation.from_euler('z', -360 / SIDES * a, degrees=True).as_matrix() for a in range(SIDES)]
places = [np.array([fw * (a + .5), fw * 1.5 - H / 2 * f, 0]) for a in range(SIDES)]
for R, at in zip(turns, places): put(me, R, f, at)
ob.hide_render = True
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 24; cy.use_denoising = False; cy.max_bounces = 0; cy.transparent_max_bounces = 48; cy.use_adaptive_sampling = False
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = SIZE
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; cam.clip_end = 200; c = bpy.data.objects.new('c', cam); c.location = (W / 2, W / 2, 60); sc.collection.objects.link(c); sc.camera = c
tmp = os.path.join(out, name + '-sheet.png'); sc.render.filepath = tmp; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True)
im = np.asarray(Image.open(tmp)).astype(np.float32); os.remove(tmp)
# the same strip twice more: where each spot is and which way it faces. Together they give a soft direction for the light
def data(kind, mul, add):  # a light can't be negative, so values are shifted before they are photographed and back after
    for m in M.values():
        t = m.node_tree; e = next(n for n in t.nodes if n.type == 'EMISSION'); g = t.nodes.new('ShaderNodeNewGeometry'); v = t.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (mul,) * 3; v.inputs[2].default_value = (add,) * 3; t.links.new(g.outputs[kind], v.inputs[0]); t.links.new(v.outputs[0], e.inputs[0])
    c.location = (W / 2, fw * 1.5, 60); sc.render.resolution_y = FAR; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; q = os.path.join(out, name + '.exr'); sc.render.filepath = q
    bpy.ops.render.render(write_still=True); i = bpy.data.images.load(q); i.colorspace_settings.name = 'Non-Color'; px = np.array(i.pixels[:], np.float32).reshape(FAR, SIZE, 4)[::-1]; bpy.data.images.remove(i); os.remove(q); return (px[..., :3] / np.maximum(px[..., 3:], 1e-4) - add) / mul, px[..., 3:]
(pos, pa), (nor, _) = data('Position', 1, 5), data('Normal', .5, .5)
way = np.zeros((FAR, SIZE, 3), np.float32)
for k, (R, at) in enumerate(zip(turns, places)):
    v = slice(k * FAR, (k + 1) * FAR); d = (pos[:, v] - at) / f - R @ crown; Ev = np.array([E[0], E[2], E[0]]); ball = d / Ev ** 2 + np.array([0, .30 / Ev[1], 0]); ball /= np.linalg.norm(ball, axis=2, keepdims=True) + 1e-6
    # directions are seen from the picture's side: x right, y up, z towards the viewer
    q = ball * .8 + nor[:, v] * .45; q /= np.linalg.norm(q, axis=2, keepdims=True) + 1e-6; o = np.clip(np.linalg.norm(d / Ev, axis=2), 0, 1); way[:, v, 0] = q[..., 0] * .5 + .5; way[:, v, 1] = q[..., 1] * .5 + .5; way[:, v, 2] = np.clip(.42 + .42 * o + .22 * d[..., 1] / Ev[1], 0, 1)
im[SIZE - FAR:] = np.dstack([way * 255, pa * 255]); a = im[..., 3:] / 255; rgb = im[..., :3]
# bleed leaf colour into the empty parts so distant cards get no dark fringe
acc, w = rgb * a, a.copy(); full, fwt = acc.copy(), w.copy(); lv_ = []
A, B = acc, w
while A.shape[0] > 4: lv_.append((A, B)); A = A.reshape(A.shape[0] // 2, 2, -1, 2, 3).mean((1, 3)); B = B.reshape(B.shape[0] // 2, 2, -1, 2, 1).mean((1, 3))
fill = A / np.maximum(B, 1e-4)
for A, B in reversed(lv_):
    fill = fill.repeat(2, 0).repeat(2, 1); own = A / np.maximum(B, 1e-4); k = np.clip(B * 4, 0, 1); fill = own * k + fill * (1 - k)
Image.fromarray(np.dstack([np.clip(fill, 0, 255), im[..., 3]]).astype(np.uint8)).save(os.path.join(out, name + '.webp'), quality=84, alpha_quality=80, method=6)

# --- trunk
idx = []; vp, vn, vt = [], [], []
if opt.trunk:
    tr = mesh('trunk', BF, BU, co, M[opt.trunk]); bpy.context.view_layer.objects.active = tr
    md = tr.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / len(tr.data.polygons)); tm = tr.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); tm.calc_loop_triangles()
    pos, nor, tuv = [], [], []; N = tm.corner_normals
    for t in tm.loop_triangles:
        for l, v in zip(t.loops, t.vertices): pos.append(tm.vertices[v].co[:]); nor.append(N[l].vector[:]); tuv.append(tm.uv_layers[0].data[l].uv[:])
    key = {}
    for p, n_, t in zip(pos, nor, tuv):
        k = (*[round(x, 4) for x in p], *[round(x, 1) for x in n_], *[round(x, 3) for x in t])
        if k not in key: key[k] = len(vp); vp.append(p); vn.append(n_); vt.append(t)
        idx.append(key[k])
    p = bpy.path.abspath(bark.image.filepath); Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(out, name + '-bark.webp'), quality=82, method=6)
yup = lambda q: [round(float(v) * scale, 3) for v in (q[0], q[2], -q[1])]; nup = lambda q: [round(float(v), 2) for v in (q[0], q[2], -q[1])]; flat = lambda L: [x for q in L for x in q]
json.dump({'name': name, 'height': round(float(H) * scale, 2), 'crown': yup(crown), 'crownR': round(float(np.percentile(np.linalg.norm(mid - crown, axis=1), 95)) * scale, 2), 'farHalf': round(float(half) * scale, 3), 'far': [SIDES, FAR / SIZE], 'egg': [round(float(E[i]) * scale, 3) for i in (0, 2, 1)],
    'cards': [{'p': [yup(q) for q in c], 'uv': [round(x, 5) for x in t], 'c': yup(m)} for c, t, m in cards],
    'trunk': {'p': flat(map(yup, vp)), 'n': flat(map(nup, vn)), 'uv': [round(x, 3) for x in flat(vt)], 'i': idx}}, open(os.path.join(out, name + '.json'), 'w'), separators=(',', ':'))
print('done', name, 'trunk tris', len(idx) // 3, 'cards', len(cards))
