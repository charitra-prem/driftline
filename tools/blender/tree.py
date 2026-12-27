"""Turn a scanned, multi-million triangle tree into one a headset can draw by the hundred.
  python tree.py <tree.gltf> <out folder> <name> <scale> <trunk triangles> <trunk material> <leaf material> [twig material]
Leaves are grouped into clusters. Each cluster is photographed from three sides onto one picture (the atlas) and comes back as three crossed cards.
The whole tree is photographed from two sides for the far version. The trunk is a real mesh, thinned out.
Needs: pip install bpy scipy pillow (Blender 5.3 as a module, runs without a graphics card).
Writes <name>.webp (cards), <name>-bark.webp, <name>.json (geometry, metres, y up)."""
import bpy, sys, json, os, numpy as np
from PIL import Image
from mathutils import Matrix
from scipy.cluster.vq import kmeans2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

src, out, name, scale, tris, trunk_mat, leaf_mat, *rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
twig_mat = rest[0] if rest else None
scale, tris = float(scale), int(tris)
SIZE, COLS, ROWS, FAR = 2048, 12, 9, 512  # 12 x 9 cards on top, the far views in the bottom quarter
CELL = SIZE / COLS
K = COLS * ROWS // 3
rnd = np.random.default_rng(5)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
ob = next(o for o in sc.objects if o.type == 'MESH')
me = ob.data
mats = [m.name for m in me.materials]
nv, nl, nf = len(me.vertices), len(me.loops), len(me.polygons)
co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv); lv = lv.reshape(-1, 3)
mi = np.empty(nf, np.int32); me.polygons.foreach_get('material_index', mi)
uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
print('faces', nf, mats)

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
    if c.links: t.links.new(c.links[0].from_socket, e.inputs[0])
    if a.links: t.links.new(a.links[0].from_socket, mx.inputs[0])
    else: mx.inputs[0].default_value = 1
    t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs['Surface'])

M = {k: me.materials[mats.index(k)] for k in (trunk_mat, leaf_mat, twig_mat) if k}
for m in M.values(): unlit(m)
sel = lambda k: mi == mats.index(k)

# --- clusters: whole leaves only, so no card shows a cut edge
LF, LU = lv[sel(leaf_mat)], uv[sel(leaf_mat)]
u, inv = np.unique(LF, return_inverse=True); F = inv.reshape(-1, 3)
g = coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(u),) * 2)
n, lab = connected_components(g, directed=False)
cnt = np.bincount(lab); mid = np.stack([np.bincount(lab, co[u][:, i]) / cnt for i in range(3)], 1)
cen, cl = kmeans2(mid, K, minit='++', seed=3, iter=40)
print('leaves', n, 'clusters', K)
fcl = cl[lab[F[:, 0]]]
parts = [(LF, LU, fcl, M[leaf_mat])]
rad = np.array([np.percentile(np.linalg.norm(co[LF[fcl == i]].reshape(-1, 3) - cen[i], axis=1), 98) if (fcl == i).any() else .1 for i in range(K)])
if twig_mat:
    TF, TU = lv[sel(twig_mat)], uv[sel(twig_mat)]; c = co[TF].mean(1)
    d = np.linalg.norm(c[:, None] - cen[None], axis=2) if len(c) < 4e5 else np.concatenate([np.linalg.norm(q[:, None] - cen[None], axis=2) for q in np.array_split(c, 20)])
    t = d.argmin(1); ok = d.min(1) < rad[t]; parts.append((TF[ok], TU[ok], t[ok], M[twig_mat]))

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
lo, hi = co.min(0), co.max(0); H = hi[2]; half = max(np.abs(co[:, :2]).max(), H / 2) * 1.02; far = []; fw = W * FAR / SIZE
for a in range(4):
    R = Rotation.from_euler('x', -90, degrees=True).as_matrix() @ Rotation.from_euler('z', -45 * a, degrees=True).as_matrix()  # stand it up, turned
    f = fw * .5 / half; put(me, R, f, (fw * (a + .5), fw * .5 - H / 2 * f, 0))
    far.append([a / 4, 0, (a + 1) / 4, .25])
ob.hide_render = True
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 24; cy.use_denoising = False; cy.max_bounces = 0; cy.transparent_max_bounces = 48; cy.use_adaptive_sampling = False
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = SIZE
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; cam.clip_end = 200; c = bpy.data.objects.new('c', cam); c.location = (W / 2, W / 2, 60); sc.collection.objects.link(c); sc.camera = c
tmp = os.path.join(out, name + '-sheet.png'); sc.render.filepath = tmp; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True)
im = np.asarray(Image.open(tmp)).astype(np.float32); a = im[..., 3:] / 255; rgb = im[..., :3]; os.remove(tmp)
# bleed leaf colour into the empty parts so distant cards get no dark fringe
acc, w = rgb * a, a.copy(); full, fwt = acc.copy(), w.copy(); lv_ = []
A, B = acc, w
while A.shape[0] > 4: lv_.append((A, B)); A = A.reshape(A.shape[0] // 2, 2, -1, 2, 3).mean((1, 3)); B = B.reshape(B.shape[0] // 2, 2, -1, 2, 1).mean((1, 3))
fill = A / np.maximum(B, 1e-4)
for A, B in reversed(lv_):
    fill = fill.repeat(2, 0).repeat(2, 1); own = A / np.maximum(B, 1e-4); k = np.clip(B * 4, 0, 1); fill = own * k + fill * (1 - k)
Image.fromarray(np.dstack([np.clip(fill, 0, 255), im[..., 3]]).astype(np.uint8)).save(os.path.join(out, name + '.webp'), quality=84, alpha_quality=80, method=6)

# --- trunk
tr = mesh('trunk', lv[sel(trunk_mat)], uv[sel(trunk_mat)], co, M[trunk_mat]); bpy.context.view_layer.objects.active = tr
md = tr.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / len(tr.data.polygons)); tm = tr.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); tm.calc_loop_triangles()
pos, nor, tuv = [], [], []; N = tm.corner_normals
for t in tm.loop_triangles:
    for l, v in zip(t.loops, t.vertices): pos.append(tm.vertices[v].co[:]); nor.append(N[l].vector[:]); tuv.append(tm.uv_layers[0].data[l].uv[:])
key = {}; idx = []; vp, vn, vt = [], [], []
for p, n_, t in zip(pos, nor, tuv):
    k = (*[round(x, 4) for x in p], *[round(x, 1) for x in n_], *[round(x, 3) for x in t])
    if k not in key: key[k] = len(vp); vp.append(p); vn.append(n_); vt.append(t)
    idx.append(key[k])
bark = next(n for n in M[trunk_mat].node_tree.nodes if n.type == 'EMISSION').inputs[0].links[0].from_node
while bark.type != 'TEX_IMAGE': bark = next(i for i in bark.inputs if i.links).links[0].from_node
p = bpy.path.abspath(bark.image.filepath); Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(out, name + '-bark.webp'), quality=82, method=6)
yup = lambda q: [round(float(v) * scale, 3) for v in (q[0], q[2], -q[1])]; nup = lambda q: [round(float(v), 2) for v in (q[0], q[2], -q[1])]; flat = lambda L: [x for q in L for x in q]
crown = mid.mean(0)
json.dump({'name': name, 'height': round(float(H) * scale, 2), 'crown': yup(crown), 'crownR': round(float(np.percentile(np.linalg.norm(mid - crown, axis=1), 95)) * scale, 2), 'farHalf': round(float(half) * scale, 3), 'far': far,
    'cards': [{'p': [yup(q) for q in c], 'uv': [round(x, 5) for x in t], 'c': yup(m)} for c, t, m in cards],
    'trunk': {'p': flat(map(yup, vp)), 'n': flat(map(nup, vn)), 'uv': [round(x, 3) for x in flat(vt)], 'i': idx}}, open(os.path.join(out, name + '.json'), 'w'), separators=(',', ':'))
print('done', name, 'trunk tris', len(idx) // 3, 'cards', len(cards))
