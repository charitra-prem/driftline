"""The car for the camera-like picture (?ultra=1): the outline of car.py, but the bodywork is a thin skin that is open at the back, with wheels, suspension, gearbox and exhausts inside it.
The car's shape, written as smooth solids that melt into each other (signed distances), then turned into triangles.
  python car_near.py <out folder> [body triangles]
With LIGHT=1: the same car for the Quest and phones, with far fewer triangles and one picture. It is made in the way of assets/car, so js/carmodel.js can draw it with its own materials.
Writes car.bin: a line of JSON (parts and their array sizes), then the arrays. x is right, y up, the nose points to -z, metres.
Wheel positions must stay where js/physics.js and js/carmodel.js put them. Needs: pip install bpy scikit-image."""
import bpy, sys, json, os, numpy as np
from skimage.measure import marching_cubes

out = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else 0
LIGHT = bool(os.environ.get('LIGHT')); TRIS = TRIS or (15000 if LIGHT else 64000); few = lambda n, least=5: max(least, round(n * .42)) if LIGHT else n
FW, RW = (.87, -.13, -1.42), (.91, -.13, 1.30)  # wheel centres, right side
smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
smax = lambda a, b, k: -smin(-a, -b, k)

def curve(z, pts):
    """Smooth curve through (z, value) points, flat outside them."""
    from scipy.interpolate import PchipInterpolator
    p = np.array(pts, float); return PchipInterpolator(p[:, 0], p[:, 1])(np.clip(z, p[0, 0], p[-1, 0]))

def loft(x, y, z, x0, w, bot, top, n, ends):
    """A long body whose half width, bottom and top change along z. n is how square its section is."""
    W, B, T = curve(z, w), curve(z, bot), curve(z, top); X0 = curve(z, x0) if isinstance(x0, list) else x0
    h, c = (T - B) / 2, (T + B) / 2; u, v = np.abs(x - X0) / W, np.abs(y - c) / h
    d = ((u ** n + v ** n) ** (1 / n) - 1) * np.minimum(W, h)
    return smax(d, np.maximum(ends[0] - z, z - ends[1]), .05)

def rbox(x, y, z, c, h, r):
    q = [np.abs(a - b) - e + r for a, b, e in zip((x, y, z), c, h)]
    return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r

TAIL = 2.6   # the skins run on past the tail and are then cut off
def skin_(x, y, z):
    x = np.abs(x)
    tub = loft(x, y, z, 0, [(-2.3, .16), (-2.0, .27), (-1.4, .36), (-.7, .52), (0, .66), (.8, .62), (1.5, .44), (2.2, .26)],
               [(-2.3, -.33), (-1.8, -.36), (2.2, -.36)], [(-2.3, -.21), (-2.0, -.10), (-1.4, .09), (-.8, .235), (-.2, .30), (.8, .33), (1.5, .27), (2.2, .16)], 3.2, (-2.32, TAIL))
    # front fenders: a long arch over the wheel, dropping to a blade in front and washing out into the door
    ff = loft(x, y, z, [(-2.25, .78), (-1.4, .835), (-.5, .82), (.2, .80)], [(-2.25, .19), (-1.95, .23), (-1.42, .25), (-.9, .22), (-.3, .15), (.2, .10)],
              [(-2.25, -.33), (.2, -.33)], [(-2.25, -.17), (-2.05, -.03), (-1.75, .25), (-1.42, .385), (-1.05, .325), (-.6, .16), (-.1, .03), (.2, -.05)], 3.6, (-2.27, .2))
    # side pod with a tucked waist, then the rear haunch
    pod = loft(x, y, z, [(-.55, .70), (.2, .74), (1.0, .76)], [(-.55, .20), (0, .25), (.6, .26), (1.0, .24)], [(-.55, -.33), (1.0, -.33)], [(-.55, .08), (-.2, .15), (.5, .21), (1.0, .27)], 3.4, (-.5, 1.1))
    rf = loft(x, y, z, [(.1, .74), (.7, .83), (1.3, .865), (2.2, .84)], [(.1, .10), (.7, .19), (1.3, .245), (1.8, .22), (2.2, .17)], [(.1, -.30), (1.5, -.33), (2.2, -.08)],
              [(.1, .06), (.6, .25), (1.0, .40), (1.35, .455), (1.75, .40), (2.2, .27)], 3.9, (.12, TAIL))
    can = loft(x, y, z, 0, [(-1.05, .22), (-.75, .36), (-.3, .455), (.2, .475), (.7, .40), (1.3, .20), (2.1, .06)], [(-1.05, -.1), (2.1, -.1)],
               [(-1.05, .10), (-.8, .27), (-.45, .47), (-.1, .575), (.25, .60), (.7, .55), (1.3, .42), (2.1, .22)], 2.45, (-1.05, TAIL))
    # shoulders of the cabin lean inwards
    can = smax(can, (x - .47) * .93 + (y - .20) * .42, .06)
    d = smin(tub, ff, .10); d = smin(d, pod, .07); d = smin(d, rf, .095); d = smin(d, can, .035)
    # bridge between nose and fenders at the front, and a flat tail
    d = smin(d, rbox(x, y, z, (0, .14, 1.55), (.80, .055, .62), .05), .09); d = smin(d, rbox(x, y + (z + 2.0) * .06, z, (0, -.275, -1.99), (.78, .024, .25), .022), .03)
    return d

def body(x, y, z):
    x = np.abs(x); s_ = skin_(x, y, z); d = s_
    edge = 2.185 - .11 * x ** 2 - .10 * np.maximum(y - .16, 0)          # where the skin ends: swept forward to the outside and upwards
    d = smax(d, z - edge, .006)
    # hollow behind the bulkhead, and open below
    d = smax(d, -np.maximum(s_ + .015, 1.05 - z), .006); d = smax(d, -np.maximum.reduce([1.12 - z, y - .055, x - .958]), .006)
    d = smax(d, -np.maximum.reduce([1.62 - z, y - (-.02 + (z - 1.7) * .10), x - 1.3]), .008)
    # a beam across the tail that carries the lamps
    d = np.minimum(d, np.maximum.reduce([s_ + .004, z - edge + .004, edge - .070 - z, .088 - y]))
    d = np.minimum(d, rbox(x, y, z, (0, .137, 2.135), (.72, .047, .034), .008))
    # carve: wheel wells, waist, channel beside the nose, air intakes, floor, tail
    for (wx, wy, wz), r in ((FW, .432), (RW, .442)):
        cyl = np.sqrt((y - wy) ** 2 + (z - wz) ** 2) - r; d = smax(d, -np.maximum(cyl, .60 - x), .014)
    d = smax(d, -rbox(x, y, z, (1.06, -.12, -.10), (.13, .13, .62), .12), .06)
    d = smax(d, -rbox(x, y, z, (.70, -.04, -.62), (.105, .085, .34), .04), .012)          # side intake
    d = smax(d, -rbox(x, y - (z + 1.75) * .18, z, (.0, .055, -1.66), (.17, .05, .11), .025), .01)  # nose outlet
    for k in range(4): d = smax(d, -rbox(x, y, z, (.835, .385 - k * .012, -1.50 + k * .07), (.12, .034, .015), .012), .006)  # louvres over the front wheel
    d = smax(d, -rbox(x, y, z, (.80, .02, -2.12), (.135, .038, .14), .02), .008)            # lamp slot
    return smax(d, -.345 - y, .03)

G = .007
xs, ys, zs = np.arange(-.03, 1.13, G), np.arange(-.40, .68, G), np.arange(-2.40, 2.30, G)
ONLY = os.environ.get('ONLY', '')   # ONLY=shape or ONLY=paint makes just that half
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); D = np.concatenate([body(*(np.asarray(a[:, :, k:k + 40], np.float32) for a in (X, Y, Z))).astype(np.float32) for k in range(0, len(zs), 40)], 2)
v, f, _, _ = marching_cubes(D, 0); v = v * G + [xs[0], ys[0], zs[0]]
print('raw', len(f))
def grad(p, e=.004):
    I = np.eye(3) * e; g = np.stack([body(*(p + I[i]).T) - body(*(p - I[i]).T) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

bpy.ops.wm.read_factory_settings(use_empty=True)
def reduce(v, f, n, w=None):
    m = bpy.data.meshes.new('b'); m.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('b', m); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(f)
    if w is not None:   # w: 1 keeps the triangles, 0 gives them up first
        g = o.vertex_groups.new(name='w'); [g.add(np.nonzero(np.round(w * 10) == k)[0].tolist(), k / 10, 'REPLACE') for k in range(11)]; d.vertex_group = 'w'; d.vertex_group_factor = 1; d.invert_vertex_group = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    return np.array([q.co[:] for q in e.vertices]), np.array([t.vertices[:] for t in e.loop_triangles])
keep = (v[f][:, :, 0] > 0).any(1); f = f[keep]; v[:, 0] = np.where(v[:, 0] < 0, 0, v[:, 0])  # one half; the game mirrors it
v, f = reduce(v, f, TRIS // 2, np.where(v[:, 1] < -.30, .3, np.where(skin_(*v.T) < -.008, .35, .9)))
n = grad(v + 0); n[v[:, 0] < 1e-3, 0] = 0; n /= np.linalg.norm(n, axis=1, keepdims=True)
# how open each point is: walk outwards and see how fast the body falls away, plus the ground below
ao = np.ones(len(v)); w = .5
for s in (.03, .08, .18, .35):
    p = v + n * s; ao -= w * np.clip(1 - np.maximum(np.minimum(body(*p.T), p[:, 1] + .52), 0) / s, 0, 1); w *= .62
ao = np.clip(ao, .08, 1)
# bare carbon: under the floor and the cut-off tail (the game's shader finds the wheel wells itself, with a cleaner edge)
X_, Y_, Z_ = v.T; bare = (Y_ < -.325) | ((n[:, 1] < -.55) & (Y_ < -.12)) | (skin_(X_, Y_, Z_) < -.005) & (Z_ > 1.0) 
# outward winding
c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); flip = (c * n[f].mean(1)).sum(1) < 0; f[flip] = f[flip][:, ::-1]
print('body', len(f) * 2, 'triangles')
parts, blob = [], b''
def put(name, **arr):
    global blob; e = {'name': name}
    for k, a in arr.items(): a = np.asarray(a); e[k] = [len(blob), a.size, a.dtype.name]; blob += a.tobytes(); blob += b'\0' * (-len(blob) % 4)
    parts.append(e)
put('body', p=np.round(v * 8000).astype(np.int16), n=np.round(n * 127).astype(np.int8), ao=np.round(ao * 255).astype(np.uint8), b=(bare * 255).astype(np.uint8), i=f.astype(np.uint16 if LIGHT else np.uint32))
# --- the parts bolted on: hard edged, so built from plain shapes. Colour, then (gloss, reflectance, glow)
class Trim:
    def __init__(s): s.p, s.n, s.c, s.m, s.i = [], [], [], [], []
    def poly(s, pts, col, mat, nor=None):
        k = len(s.p); pts = np.array(pts, float); q = np.cross(pts[1] - pts[0], pts[2] - pts[0]); q /= max(np.linalg.norm(q), 1e-9)
        for j, a in enumerate(pts): s.p.append(a); s.n.append(q if nor is None else nor[j]); s.c.append(col); s.m.append(mat)
        for j in range(2, len(pts)): s.i.append([k, k + j - 1, k + j])
    def box(s, c, h, col, mat, rx=0, ry=0, rz=0):
        from scipy.spatial.transform import Rotation as Ro
        R = Ro.from_euler('xyz', [rx, ry, rz], degrees=True).as_matrix(); q = lambda a: np.array(c) + R @ (np.array(a) * h)
        for a, b, d, e in (((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)), ((1, -1, -1), (-1, -1, -1), (-1, 1, -1), (1, 1, -1)), ((1, -1, 1), (1, -1, -1), (1, 1, -1), (1, 1, 1)), ((-1, -1, -1), (-1, -1, 1), (-1, 1, 1), (-1, 1, -1)), ((-1, 1, 1), (1, 1, 1), (1, 1, -1), (-1, 1, -1)), ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1))): s.poly([q(a), q(b), q(d), q(e)], col, mat)
    def plate(s, pts, x0, x1, col, mat):
        """Side outline (z, y) pushed from x0 to x1. Goes round so that it faces out."""
        A = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])); pts = pts if A < 0 else pts[::-1]
        q = np.array(pts); lo, hi = q.min(0), q.max(0); bow = lambda z, y, side: (lambda v: v / np.linalg.norm(v))(np.array((side, .22 * (2 * (y - lo[1]) / (hi[1] - lo[1]) - 1), .30 * (2 * (z - lo[0]) / (hi[0] - lo[0]) - 1))))  # as if slightly rounded, so that the sky runs over it
        s.poly([(x1, y, z) for z, y in pts], col, mat, [bow(z, y, 1) for z, y in pts] if x1 - x0 < .1 else None); s.poly([(x0, y, z) for z, y in pts[::-1]], col, mat, [bow(z, y, -1) for z, y in pts[::-1]] if x1 - x0 < .1 else None)
        for (z0, y0), (z1, y1) in zip(pts, pts[1:] + pts[:1]): s.poly([(x0, y0, z0), (x0, y1, z1), (x1, y1, z1), (x1, y0, z0)], col, mat)
    def sheet(s, pts, x0, x1, col, mat, r=.02, edge=None, seg=5):
        """Like plate, with its corners rounded off and a fine bevel along the rim, which is what catches the light."""
        seg = 3 if LIGHT else seg
        q = [np.array(a, float) for a in pts]; out = []
        for a, b, c in zip(q[-1:] + q[:-1], q, q[1:] + q[:1]):
            u, w = a - b, c - b; k = min(r, np.linalg.norm(u) * .45, np.linalg.norm(w) * .45); u = b + u / np.linalg.norm(u) * k; w = b + w / np.linalg.norm(w) * k
            out += [(1 - t) ** 2 * u + 2 * t * (1 - t) * b + t * t * w for t in np.linspace(0, 1, seg)]
        A = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(out, out[1:] + out[:1])); out = out if A < 0 else out[::-1]; e = min(.0022, abs(x1 - x0) * .3); n_ = len(out)
        N = [(lambda t: np.array((-t[1], t[0])) / max(np.linalg.norm(t), 1e-9))(out[(i + 1) % n_] - out[i - 1]) for i in range(n_)]; inn = [p_ - m_ * e * np.sign((p_ - np.mean(out, 0)) @ m_ or 1) for p_, m_ in zip(out, N)]; N = [m_ * np.sign((p_ - np.mean(out, 0)) @ m_ or 1) for p_, m_ in zip(out, N)]
        s.poly([(x1, y, z) for z, y in inn], col, mat, [(1, 0, 0)] * n_); s.poly([(x0, y, z) for z, y in inn], col, mat, [(-1, 0, 0)] * n_); ce, me = (edge or (col, mat))
        R = [[(x1, y, z) for z, y in inn], [(x1 - e, y, z) for z, y in out], [(x0 + e, y, z) for z, y in out], [(x0, y, z) for z, y in inn]]; M = [[(k_, m_[1], m_[0]) for m_ in N] for k_ in (.8, .25, -.25, -.8)]
        s.grid([r_ + r_[:1] for r_ in R], [r_ + r_[:1] for r_ in M], ce, me)
    def bar(s, a, b, r, col, mat, flat=1, seg=10):
        """A rod between two points, thicker at the joints: a ball and a nut at each end."""
        a, b = np.array(a, float), np.array(b, float); d_ = b - a; s.tube([a, a + d_ * .04, a + d_ * .10, a + d_ * .9, a + d_ * .96, b], (r * .7, r * .8, r, r, r * .8, r * .7), col, mat, seg, flat) if not LIGHT else s.tube([a, b], r, col, mat, 6, flat)
        if LIGHT: return
        for e, w in ((a, d_), (b, -d_)): w = w / np.linalg.norm(w); s.tube([e - w * .012, e + w * .002, e + w * .016], (r * .5, r * .95, r * .55), (.34, .34, .35), (.76, .5, 0), 8)
    def lathe(s, prof, seg, cx=0):
        """Profile (x, radius, colour, material) turned about the x axis."""
        P = np.array([a[:2] for a in prof]); T = np.gradient(P, axis=0); N = np.c_[T[:, 1], -T[:, 0]]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); m = len(prof); k = len(s.p)
        for i in range(seg + 1):
            a = i / seg * 2 * np.pi; c, q = np.cos(a), np.sin(a)
            for (x, r, col, mat), nn in zip(prof, -N): s.p.append((cx + x, r * c, r * q)); s.n.append((nn[0], nn[1] * c, nn[1] * q)); s.c.append(col); s.m.append(mat)
        for i in range(seg):
            for j in range(m - 1): a = k + i * m + j; s.i += [[a, a + m, a + 1], [a + 1, a + m, a + m + 1]]
    def skin(s, P, col, mat, wrap=True, face=None):
        """Rings of points (rings, points, 3) joined into a smooth skin. It faces away from its middle, or towards face: a direction, or -1 for inwards."""
        P = np.array(P, float); a = np.gradient(P, axis=0); b = (np.roll(P, -1, 1) - np.roll(P, 1, 1)) if wrap else np.gradient(P, axis=1); N = np.cross(a, b); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
        c = P.mean(1, keepdims=True); N *= np.sign((N * (P - c if face is None or np.isscalar(face) else np.array(face))).sum() * (-1 if np.isscalar(face) else 1)) or 1; k = len(s.p); m, n_ = P.shape[:2]
        for i in range(m):
            for j in range(n_): s.p.append(P[i, j]); s.n.append(N[i, j]); s.c.append(col); s.m.append(mat)
        for i in range(m - 1):
            for j in range(n_ if wrap else n_ - 1): a, b = k + i * n_ + j, k + i * n_ + (j + 1) % n_; s.i += [[a, b, a + n_], [b, b + n_, a + n_]]
    def tube(s, pts, r, col, mat, seg=8, flat=1):
        """A pipe through the points; r is one radius or one for each point, flat squashes it upwards."""
        seg = few(seg, 4); pts = np.array(pts, float); r = np.broadcast_to(r, len(pts)); T = np.gradient(pts, axis=0); out = []
        for p, t, q in zip(pts, T, r):
            t = t / np.linalg.norm(t); up = np.array((0, 1, 0)) if abs(t[1]) < .9 else np.array((0, 0, 1)); u = np.cross(up, t); u /= np.linalg.norm(u); v = np.cross(t, u); out.append([p + (u * np.cos(a) + v * np.sin(a) * flat) * q for a in np.arange(seg) / seg * 2 * np.pi])
        s.skin(out, col, mat)
    def grid(s, P, N, col, mat):
        """A sheet through rows of points with their normals."""
        k = len(s.p); m, n_ = len(P), len(P[0])
        for a, b in zip(P, N):
            for q, w in zip(a, b): s.p.append(q); s.n.append(w); s.c.append(col); s.m.append(mat)
        s.i += [t_ for i in range(m - 1) for j in range(n_ - 1) for a in (k + i * n_ + j,) for t_ in ([a, a + 1, a + n_], [a + 1, a + n_ + 1, a + n_])]
    def word(s, text, size, where, col, mat, res=2):
        """Letters laid on something: where(u, v) gives a point and its normal."""
        if LIGHT and size < .1: return
        q, tri = glyphs(text, size, 1 if LIGHT else res); k = len(s.p)
        for u, v_ in q: a, b = where(u, v_); s.p.append(np.array(a)); s.n.append(np.array(b)); s.c.append(col); s.m.append(mat)
        s.i += [[a + k, b + k, c + k] for a, b, c in tri]
    def disc(s, c, m, r, col, mat, seg=8):
        """A small flat round, such as a bolt."""
        if LIGHT and r < .01: return
        m = np.array(m) / np.linalg.norm(m); u = np.cross(m, (0, 0, 1) if abs(m[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(m, u); s.poly([np.array(c) + (u * np.cos(a) + w * np.sin(a)) * r for a in np.arange(seg) / seg * 2 * np.pi], col, mat, [m] * seg)
    def save(s, name):
        P, N, I = np.array(s.p), np.array(s.n), np.array(s.i); g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fl = (g * N[I].mean(1)).sum(1) < 0; I[fl] = I[fl][:, ::-1]; print(name, len(I), 'triangles')
        put(name, p=np.round(P * 8000).astype(np.int16), n=np.round(N * 127).astype(np.int8), c=np.round(np.array(s.c) ** (1 / 2.2) * 255).clip(0, 255).astype(np.uint8), m=np.round(np.array(s.m) * 255).astype(np.uint8), i=I.astype(np.uint32 if len(P) > 65535 else np.uint16))
# places on the body, for parts that follow it: how high it is at (x, z), and how far back it reaches at (x, y)
def reach(f_, hi, lo):
    a = np.arange(hi, lo, -.01); ins = f_(a) < 0
    if not ins.any(): return None
    k = int(np.argmax(ins)); q = f_(a[k - 1:k + 1]); return a[k - 1] - .01 * q[0] / (q[0] - q[1]) if k else hi
at = lambda *q: body(*(np.array([float(a)]) for a in q))
height = lambda x, z: reach(lambda a: body(np.full_like(a, x), a, np.full_like(a, z)), .70, -.2)
backz = lambda x, y: reach(lambda a: body(np.full_like(a, x), np.full_like(a, y), a), 2.35, 1.4)
def on(x, z, up=0):
    p = np.array((x, height(x, z), z)); q = np.array((abs(x), p[1], z)); m = grad(q[None])[0]; m[0] *= np.sign(x) or 1; return p + m * up, m
def onback(x, y, out=0):
    z = backz(x, y); q = np.array((abs(x), y, z)); m = grad(q[None], .012)[0]; m[0] *= np.sign(x) or 1; return np.array((x, y, z)) + m * out, m
def glyphs(word, size, res=2):
    """The game's own letters as flat triangles, centred on 0."""
    global FONT
    if FONT is None:
        from fontTools.ttLib import TTFont
        tt = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../vendor/barlow-condensed-latin-800-italic.woff2')); tt.flavor = None; tt.save('/tmp/driftline-font.ttf'); FONT = bpy.data.fonts.load('/tmp/driftline-font.ttf')
    c = bpy.data.curves.new('w', 'FONT'); c.body = word; c.font = FONT; c.size = size; c.resolution_u = res; o = bpy.data.objects.new('w', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); q = np.array([a.co[:2] for a in m.vertices]); return q - (q.min(0) + q.max(0)) / 2, [t.vertices[:] for t in m.loop_triangles]
FONT = None
CARB, PAINT, LAMP, REDL = (.012, .013, .016), (.50, .040, .006), (.85, .93, 1), (1, .02, .015); mC, mP, mL = (.55, .045, 0), (.95, .05, 0), (.5, .05, 1)
t = Trim()
t.plate([(-2.36, -.352), (-1.86, -.352), (-1.86, -.335), (-2.36, -.338)], -.99, .99, CARB, mC)                              # splitter
for sx in (1, -1):
    X = lambda a, b: (min(sx * a, sx * b), max(sx * a, sx * b))
    t.plate([(-2.34, -.35), (-1.90, -.35), (-1.90, -.24), (-2.18, -.20), (-2.34, -.27)], *X(.985, 1.0), PAINT, mP)
    t.plate([(-1.0, -.385), (.85, -.385), (.85, -.35), (-1.0, -.35)], *X(.60, 1.02), CARB, mC); t.plate([(-.92, -.35), (.80, -.35), (.80, -.27), (-.70, -.31)], *X(1.005, 1.018), CARB, mC)  # sill and skirt
    for y in (-.02, .045): t.box((sx * .80, y, -2.075 + .10 * (y + .02)), (.105, .009, .02), LAMP, mL, ry=-sx * 14)                                        # lamps
    t.box((sx * .80, .012, -2.03), (.125, .05, .012), (.02, .02, .025), (.9, .05, 0), ry=-sx * 14)
    t.sheet([(1.70, .80), (1.76, .835), (2.27, .905), (2.30, .88), (2.285, .55), (2.22, .455), (2.10, .43), (1.93, .50), (1.80, .60)], *X(.934, .944), CARB, mC, .022)                     # end plates
    t.sheet([(1.735, .803), (2.275, .885), (2.272, .735), (1.835, .690)], *X(.9445, .9462), PAINT, mP, .03)
    t.sheet([(1.60, .15), (1.92, .15), (1.99, .30), (2.02, .52), (2.075, .70), (2.125, .775), (2.10, .815), (1.99, .845), (1.88, .835), (1.875, .80), (1.99, .775), (1.955, .66), (1.88, .48), (1.76, .30)], *X(.302, .313), CARB, mC, .05)       # swan necks: they reach over the wing and hold it from above
    # mirrors: a rounded pod, open at the back, on a flat blade
    def ring(z, k, h=1.): return [(sx * .735 + .088 * k * np.sign(np.cos(a)) * abs(np.cos(a)) ** .72, .392 + .046 * k * h * np.sign(np.sin(a)) * abs(np.sin(a)) ** .72, z) for a in np.arange(few(32)) / few(32) * 2 * np.pi]
    t.skin([ring(-.630 + .125 * u, (1 - (1 - u) ** 2.3) ** .5 * .999 + .001) for u in ((0, .1, .4, 1) if LIGHT else (0, .03, .1, .22, .4, .65, 1))], PAINT, mP); t.skin([ring(-.505, 1), ring(-.497, .985), ring(-.497, .92), ring(-.507, .89)], (.015, .015, .018), (.62, .04, 0), face=(0, 0, 1)); t.poly(ring(-.506, .90), (.62, .66, .70), (1, .75, 0), [(sx * -.25 + (x - sx * .735) * 1.6, (y - .392) * 1.6, .95) for x, y, z in ring(-.506, .90)])
    t.tube([(sx * .455, .262, -.60), (sx * .53, .292, -.585), (sx * .60, .325, -.57), (sx * .665, .368, -.56)], (.026, .022, .020, .024), CARB, mC, 8, .32)
    for k, y in enumerate((-.225, -.135)): t.tube([(sx * (.965 + .02 * k), y - .03, -2.17 + .05 * k), (sx * (1.0 + .02 * k), y + .005, -2.02 + .05 * k), (sx * (1.01 + .02 * k), y + .055, -1.90 + .05 * k)], (.055, .060, .045), CARB, mC, 8, .10)  # dive planes
    # front suspension, seen through the gap beside the nose
    for y0, y1 in ((.02, .04), (-.20, -.22)):
        for dz in (-.17, .15): t.tube([(sx * .28, y0, -1.42 + dz), (sx * .74, y1, -1.42 + dz * .15)], .016, CARB, mC, 6, .55)
    t.tube([(sx * .26, .06, -1.36), (sx * .70, -.18, -1.40)], .012, (.35, .35, .36), (.7, .4, 0), 6)
K1 = (1, 1, 1)
def wing(z0, y0, c, W, ang, col, mat, t=t):
    a = np.radians(ang); F = [(0, 0), (.012, .017), (.04, .033), (.10, .050), (.20, .061), (.35, .063), (.5, .056), (.65, .044), (.8, .029), (.92, .013), (1, .0035), (1, -.0035), (.85, .002), (.7, .003), (.5, -.006), (.3, -.021), (.15, -.029), (.06, -.024), (.015, -.012)]
    Q = [(z0 + (u * np.cos(a) - v * np.sin(a)) * c, y0 + (u * np.sin(a) + v * np.cos(a)) * c) for u, v in F]; n = len(Q)
    for i in range(n):
        q = [Q[(i + j) % n] for j in (-1, 0, 1, 2)]; nr = [np.array((0, q[k + 1][0] - q[k - 1][0], -(q[k + 1][1] - q[k - 1][1]))) for k in (1, 2)]; nr = [v / np.linalg.norm(v) for v in nr]
        t.poly([(-W, q[1][1], q[1][0]), (W, q[1][1], q[1][0]), (W, q[2][1], q[2][0]), (-W, q[2][1], q[2][0])], *((col, mat) if i < 10 or col == K1 else (CARB, mC)), [nr[0], nr[0], nr[1], nr[1]])
wing(1.78, .735, .355, .934, 5, PAINT, mP); wing(2.095, .778, .185, .934, 33, CARB, mC)
# --- the back of the car, which is what the player looks at
BLK, MET, WHT, GLS = (.012, .012, .015), (.40, .40, .41), (.80, .80, .78), (.010, .010, .013); mB, mM, mW, mG = (.40, .04, 0), (.74, .5, 0), (.80, .04, 0), (.97, .05, 0); mN = (.80, .066, 0); MESH = (.030, .031, .035), (.60, .060, 0)   # MESH: carmodel.js punches six-sided holes in it
a_ = np.radians(5); wingtop = lambda u, v_: ((u, .735 + (.200 - v_) * np.sin(a_) + .0245, 1.78 + (.200 - v_)), (0, np.cos(a_), -np.sin(a_) + .06))
t.word('DRIFTLINE', .165, wingtop, WHT, mN, 5)
b_ = np.radians(33); t.word('DRIFTLINE', .135, lambda u, v_: ((u, .8265 + v_ * np.sin(b_) - .0035, 2.172 + v_ * np.cos(b_) + .0015), (0, -np.cos(b_), np.sin(b_))), WHT, mW, 5)
for sx in (1, -1):
    # louvres on the engine cover and over the rear wheels: a dark opening with lips that open to the back
    for x0, x1, z0, z1, n_, lip, m_ in ((.365, .575, .98, 1.60, 8, CARB, mC), (.775, .955, 1.10, 1.53, 7, PAINT, mP)):
        for e, up, col, mt in ((.016, .003, CARB, mC), (0, .005, (.004, .004, .005), (.2, .02, 0))):
            Q = [[on(sx * x, z, up) for x in np.linspace(x0 - e, x1 + e, 6)] for z in np.linspace(z0 - e, z1 + e, 8)]; t.grid([[q[0] for q in r] for r in Q], [[q[1] for q in r] for r in Q], col, mt)
        for k in range(n_):
            za, zb = z0 + (z1 - z0) * (k + .06) / n_, z0 + (z1 - z0) * (k + .74) / n_; R = [[on(sx * x, z, u) for x in np.linspace(x0, x1, 5)] for z, u in ((za, .005), ((za + zb) / 2, .015), (zb, .021))]
            tilt = lambda m, k_: (lambda q: q / np.linalg.norm(q))(m + np.array((0, 0, -k_))); t.grid([[q[0] for q in r] for r in R], [[tilt(q[1], c) for q in r] for r, c in zip(R, (.45, .30, .05))], lip, m_)
            t.grid([[q[0] for q in R[2]], [q[0] - q[1] * .005 for q in R[2]]], [[np.array((0, .3, .95))] * 5] * 2, lip, m_)
        for x in (x0 - .008, x1 + .008):
            for z in np.linspace(z0 - .008, z1 + .008, 4): q, m = on(sx * x, z, .005); t.disc(q, m, .0055, MET, mM, 6)
    # tail lamp: smoked glass over the corner, three blades of small lights that hook down on the outside
    ys_ = np.linspace(.100, .236, 6); Q = [[onback(sx * x, y, .004) for x in np.linspace(.690, .985, 8)] for j, y in enumerate(ys_)]; t.grid([[q[0] for q in r] for r in Q], [[q[1] for q in r] for r in Q], GLS, mG)
    def led(x0, x1, y0, y1, out=.009):
        q = [onback(sx * x, y, out)[0] for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; b_ = [onback(sx * x, y, .003)[0] for x, y in ((x0, y1), (x1, y1))]; t.poly(q[::sx], REDL, mL); t.poly([q[3], q[2], b_[1], b_[0]][::sx], REDL, mL)
    for k, (y, xi) in enumerate(((.213, .705), (.170, .735), (.127, .765))):
        N_ = int(round((.958 - xi) / .0235)); xs_ = np.linspace(xi, .958, N_ + 1)
        for a, b in zip(xs_, xs_[1:]): led(a + .0022, b - .0022, y - .0095, y + .0095)
    for y in (.1915, .1485): led(.940, .956, y - .0105, y + .0105)
    # exhaust: a wide pipe, blued by the heat, in a ring of its own, with a second wall inside
    ex = sx * .205; P = lambda r, z: [(ex + r * np.cos(a), -.030 + r * np.sin(a), z) for a in np.arange(few(40)) / few(40) * 2 * np.pi]
    t.skin([P(.066, 1.52), P(.074, 1.72), P(.079, 2.05)], (.20, .15, .11), (.62, .45, 0))
    for (r0, z0), (r1, z1), col in (((.080, 2.05), (.084, 2.13), (.30, .25, .17)), ((.084, 2.13), (.086, 2.175), (.34, .20, .10)), ((.086, 2.175), (.087, 2.205), (.20, .12, .26)), ((.087, 2.205), (.088, 2.230), (.12, .18, .36)), ((.088, 2.230), (.088, 2.248), (.32, .36, .42))): t.skin([P(r0, z0), P(r1, z1)], col, (.80, .55, 0))
    t.skin([P(.088, 2.248), P(.085, 2.254), P(.079, 2.250)], (.50, .48, .46), (.88, .65, 0), face=(0, 0, 1)); t.skin([P(.079, 2.250), P(.076, 2.12)], (.10, .075, .06), (.5, .3, 0), face=-1)
    t.skin([P(.058, 2.115), P(.056, 2.165), P(.050, 2.165)], (.24, .20, .17), (.7, .5, 0)); t.poly(P(.077, 2.12), (.010, .009, .009), (.2, .03, 0)); t.poly(P(.050, 2.150), (.05, .013, .005), (.2, .03, .02))
    for z in (1.70, 1.96) if not LIGHT else (): t.skin([P(.083, z), P(.088, z + .004), P(.088, z + .016), P(.083, z + .020)], (.40, .40, .41), (.78, .5, 0)); t.box((ex + sx * .092, -.030, z + .010), (.012, .010, .010), MET, mM)   # clamps
    for k in range(7): a = k * np.pi * 2 / 7; t.disc((ex + .068 * np.cos(a), -.030 + .068 * np.sin(a), 2.19), (0, 0, 1), .0035, MET, mM, 6)
    # wing: slots high in the end plate, a foot and bolts where the necks hold it
    for k in range(5): t.box((sx * .9465, .655 - k * .026, 2.150 - .010 * k), (.0022, .006, .075), BLK, mB)
    for y, z in ((.795, 1.80), (.850, 2.225), (.545, 2.13), (.545, 1.96)): t.disc((sx * .9452, y, z), (sx, 0, 0), .007, MET, mM, 8)
    t.box((sx * .309, .188, 1.80), (.028, .010, .16), CARB, mC, rx=5)
    for z in (1.70, 1.90): t.disc((sx * .330, .206 - (z - 1.8) * .09, z), (0, 1, 0), .007, MET, mM, 6); t.disc((sx * .288, .206 - (z - 1.8) * .09, z), (0, 1, 0), .007, MET, mM, 6)
    for z in np.linspace(.75, 1.90, 7): q, m = on(sx * .590, z, .002); t.disc(q, m, .0075, MET, mM, 8)                               # quarter-turn bolts along the engine cover
    t.word('27', .17, lambda u, v_: ((sx * .0085, .560 + v_, 1.75 - sx * u), (sx, 0, 0)), WHT, mN)
    t.tube([(sx * .13, .55, .30), (sx * .135, .70, .36)], (.004, .002), BLK, mB, 5)                                               # aerials
q, m = on(-.66, .92, .003); t.disc(q, m, .052, MET, mM, 20); t.disc(q + m * .002, m, .044, BLK, mB, 20); t.box(q + m * .006, (.030, .005, .007), MET, mM)   # fuel filler
# across the middle: a dark band with one thin line of light and the name
t.box((0, .1785, 2.170), (.70, .0045, .003), REDL, mL)
# --- inside: gearbox, crash box, suspension, drive shafts, brakes. Aluminium, steel and carbon, all a little dirty
ALU, STL, CST, HOSE = (.36, .36, .37), (.30, .29, .285), (.155, .155, .16), (.018, .018, .020); mA, mS_, mK_, mH = (.55, .42, 0), (.72, .5, 0), (.34, .22, 0), (.42, .04, 0)
sq = lambda w_, h_, y, z, p_=.45, n_=20: [(w_ * np.sign(np.cos(a)) * abs(np.cos(a)) ** p_, y + h_ * np.sign(np.sin(a)) * abs(np.sin(a)) ** p_, z) for a in (np.arange(few(n_, 8)) + .5) / few(n_, 8) * 2 * np.pi]
t.skin([sq(.27, .20, -.12, 1.04), sq(.265, .195, -.12, 1.16), sq(.20, .165, -.125, 1.20), sq(.165, .150, -.125, 1.32), sq(.135, .135, -.13, 1.62), sq(.120, .125, -.13, 1.86), sq(.118, .122, -.13, 1.90)], CST, mK_); t.poly(sq(.118, .122, -.13, 1.90), CST, mK_)
for z, w_, h_, y in ((1.20, .215, .178, -.125), (1.60, .150, .150, -.13), (1.885, .132, .136, -.13)):   # flanges with their bolts
    t.skin([sq(w_, h_, y, z - .009), sq(w_ + .004, h_ + .004, y, z - .006), sq(w_ + .004, h_ + .004, y, z + .006), sq(w_, h_, y, z + .009)], ALU, mA); t.poly(sq(w_, h_, y, z + .009), ALU, mA)
    for q in sq(w_ - .010, h_ - .010, y, z + .010, .6, 14): t.disc(q, (0, 0, 1), .0055, STL, mS_, 6)
for k in range(6): t.box((0, -.13, 1.36 + k * .042), (.158 - k * .0035, .150 - k * .002, .0035), CST, mK_)                    # ribs
for sx in (1, -1): t.box((sx * .10, .012, 1.72), (.018, .012, .06), ALU, mA); t.tube([(sx * .06, .02, 1.12), (sx * .085, .045, 1.35), (sx * .07, .03, 1.62), (sx * .05, .0, 1.80)], .009, HOSE, mH, 8)
t.tube([(-.20, .03, 1.08), (-.17, .055, 1.40), (-.12, .045, 1.75), (-.04, .01, 1.87)], .006, (.45, .30, .05), (.4, .05, 0), 6); t.tube([(.19, .05, 1.08), (.15, .06, 1.5), (.02, .02, 1.84)], .007, (.05, .10, .24), (.45, .05, 0), 6)
t.skin([sq(.095, .080, -.105, 1.89), sq(.088, .075, -.105, 2.02), sq(.072, .064, -.110, 2.20), sq(.058, .055, -.114, 2.31), sq(.052, .049, -.114, 2.317)], CARB, mC); t.poly(sq(.052, .049, -.114, 2.317), BLK, mB)   # crash box
for j in range(5):
    for i in range(3): t.box(((i - 1) * .0285, -.114 + (j - 2) * .0165, 2.3185), (.0118, .0064, .002), REDL, (.5, .05, .996))     # rain light, blinks when it is wet
t.tube([(.115 + .030 * np.cos(a), -.215 + .030 * np.sin(a), 2.17) for a in np.linspace(0, 2 * np.pi, 19)], .0065, (.55, .52, .01), (.6, .05, 0), 8); t.box((.115, -.205, 2.05), (.008, .012, .11), STL, mS_)
t.box((0, .055, 2.150), (.040, .020, .022), BLK, mB); t.disc((0, .055, 2.1725), (0, 0, 1), .014, MET, mM, 14); t.disc((0, .055, 2.1730), (0, 0, 1), .008, BLK, mB, 10)
for sx in (1, -1):
    q = lambda x, y, z: (sx * x, y, z)
    # upright, brake duct and the drum around the brake, just inside the wheel
    t.sheet([(1.18, .06), (1.27, .13), (1.35, .13), (1.42, .05), (1.44, -.20), (1.38, -.36), (1.24, -.36), (1.17, -.22)], *sorted((sx * .640, sx * .668)), ALU, mA, .03)
    k = len(t.p); t.lathe([(.655, .185, CARB, mC), (.660, .205, CARB, mC), (.735, .212, CARB, mC), (.742, .205, CARB, mC)], few(32))
    for j in range(k, len(t.p)): t.p[j] = (sx * t.p[j][0], t.p[j][1] - .13, t.p[j][2] + 1.30); t.n[j] = (sx * t.n[j][0], *t.n[j][1:])
    t.tube([q(.50, .17, 1.10), q(.58, .15, 1.18), q(.645, .08, 1.24)], (.045, .05, .055), CARB, mC, 14, .7)
    # arms: upper and lower pair, the rod to the damper, the track rod, the shaft
    for a, b, r_, c_, m_, fl in (((.150, .010, 1.22), (.655, .085, 1.300), .017, CARB, mC, .45), ((.130, .010, 1.66), (.655, .080, 1.325), .017, CARB, mC, .45), ((.170, -.250, 1.24), (.655, -.330, 1.290), .019, CARB, mC, .45), ((.130, -.245, 1.74), (.655, -.330, 1.330), .019, CARB, mC, .45), ((.120, -.070, 1.80), (.655, -.095, 1.420), .013, STL, mS_, 1), ((.150, .040, 1.42), (.640, -.260, 1.345), .013, ALU, mA, 1)): t.bar(q(*a), q(*b), r_, c_, m_, fl)
    t.tube([q(.13, -.125, 1.345), q(.19, -.125, 1.342), q(.20, -.126, 1.341), q(.58, -.130, 1.305), q(.59, -.130, 1.304), q(.66, -.130, 1.30)], (.046, .046, .021, .021, .046, .046), STL, mS_, 16)
    for j in range(0 if LIGHT else 5): a_z = 1.342 - j * .0008; t.tube([q(.20 + j * .013, -.1258, a_z), q(.206 + j * .013, -.1258, a_z), q(.212 + j * .013, -.1258, a_z)], (.034 - j * .002, .042 - j * .0025, .034 - j * .002), HOSE, mH, 14)   # rubber boot
    t.tube([q(.21, -.01, 1.15), q(.36, .03, 1.30), q(.52, .03, 1.30), q(.65, .00, 1.27)], .006, HOSE, mH, 6)                  # brake line
    # damper with its spring, lying on the gearbox
    t.tube([q(.115, .075, 1.22), q(.115, .068, 1.42)], .019, (.28, .20, .04), (.7, .45, 0), 12)
    if not LIGHT: t.tube([(sx * .115 + .030 * np.cos(a), .072 + .030 * np.sin(a), 1.235 + a / 44 * .16) for a in np.arange(0, 44, .5)], .0045, (.34, .035, .02), (.6, .05, 0), 5)
    # cooler behind the wheel's inner side: a core of thin fins in a frame, standing at an angle
    for k in range(0, 16, 4 if LIGHT else 1): t.box(q(.40 + k * .0135, .015 - k * .001, 1.075 + k * .001), (.0012 if not LIGHT else .02, .075, .012), ALU, mA)
    t.box(q(.50, .095, 1.08), (.115, .006, .018), STL, mS_); t.box(q(.50, -.063, 1.08), (.115, .006, .018), STL, mS_)
    # inner lining of the tail and stays that hold the lamp beam
    for x in (.40, .66): t.bar(q(x * .5, -.04, 1.88), q(x, .10, 2.10), .008, STL, mS_)
    t.box(q(.845, .060, 2.085), (.085, .024, .022), BLK, mB, ry=-sx * 10)
    # the wheel arch ends in a lip with a row of rivets
    for a in np.linspace(.15, 2.75, 15): y_, z_ = -.13 + .462 * np.sin(a), 1.30 + .462 * np.cos(a); X0 = reach(lambda e: body(e, np.full_like(e, y_), np.full_like(e, z_)), 1.2, .8); t.disc(q(X0 + .0008, y_, z_), (sx, .12, 0), .0045, MET, mM, 6) if X0 else None
for sx in (1, -1): t.word('27', .055, lambda u, v_: ((sx * .54 + u, .137 + v_, 2.1705), (0, 0, 1)), WHT, mW)
# diffuser: rises out of the floor in three tunnels
D0, D1 = (1.52, -.352), (2.30, -.150); lift = lambda x: -.012 * np.clip((.30 - abs(x)) / .10, 0, 1) ** 2 * (3 - 2 * np.clip((.30 - abs(x)) / .10, 0, 1)) - .035 * np.clip((abs(x) - .45) / .35, 0, 1) ** 2
bend = [(D0[0] + (D1[0] - D0[0]) * u, D0[1] + (D1[1] - D0[1]) * u ** 1.6, u) for u in np.linspace(0, 1, 13)]; xd = (-.80, -.62, -.45, -.30, -.25, -.20, 0, .20, .25, .30, .45, .62, .80)
for up in (0, .012): t.grid([[(x, y + up + lift(x) * u, z) for x in xd] for z, y, u in bend], [[(0, 1 if up else -1, .3 if up else -.3)] * len(xd) for _ in bend], CARB, mC)
for a, b in zip(xd, xd[1:]):   # rolled edge with a thin painted line
    e = [(x, D1[1] + lift(x), D1[0]) for x in (a, b)]; f0 = np.array((0, 0, .012)); q = np.array(e)
    t.poly([q[0] + f0, q[1] + f0, q[1] + f0 + (0, .026, 0), q[0] + f0 + (0, .026, 0)], CARB, mC, [(0, .1, 1)] * 4); t.poly([q[0] + f0 + (0, .026, 0), q[1] + f0 + (0, .026, 0), q[1] + (0, .026, -.02), q[0] + (0, .026, -.02)], PAINT, mP, [(0, 1, .2)] * 4); t.poly([q[0] + f0 + (0, .017, .001), q[1] + f0 + (0, .017, .001), q[1] + f0 + (0, .026, .001), q[0] + f0 + (0, .026, .001)], PAINT, mP, [(0, .2, 1)] * 4)
for x in (-.79, -.60, -.42, -.25, -.085, .085, .25, .42, .60, .79):
    o_ = abs(x) > .7; low = -.372 if o_ else -.362; t.sheet([(1.62, low), (2.12, low + .004), (2.26, low + (.030 if o_ else .045)), (2.335, low + (.085 if o_ else .11))] + [(z + (.03 if z > 2.29 else 0), y + .004 + lift(x) * u) for z, y, u in bend[::-1][:-1]], x - .0035, x + .0035, CARB, mC, .03); t.box((x, low + .004, 1.98), (.0065, .005, .20), MET, mM, rx=-1.2)
for sx in (1, -1): t.box((sx * .335, -.232, 2.245), (.080, .0045, .030), CARB, mC, rx=22); t.box((sx * .51, -.250, 2.235), (.085, .0045, .030), CARB, mC, rx=22)
for sx in (1, -1): t.box((sx * .36, -.352, -.1), (.012, .014, 1.35), (.02, .02, .022), mC)                                      # skids and the plank under the floor
t.box((0, -.354, -.15), (.17, .010, 1.55), (.075, .052, .030), (.2, .04, 0))
top = [(z, .597 + .145 * u - .03 * np.sin(u * 3.14159)) for u, z in zip(np.linspace(0, 1, 6) ** 1.4, np.linspace(.42, 1.86, 6))]
t.sheet(top + [(1.99, .70), (2.06, .40), (2.09, .19), (1.60, .30), (1.2, .42), (.8, .52)], -.005, .005, PAINT, mP, .03)               # fin, running from the roof to the tail
t.save('trim')
# one wheel, outside towards +x
def wheel(w, seg=36 if LIGHT else 72):
    T, S, RIM, DK = (.010, .010, .011), (.014, .014, .015), (.46, .45, .43), (.030, .031, .035); mT, mS, mR, mD = (.16, .035, 0), (.36, .04, 0), (.78, .62, 0), (.6, .05, 0)
    a_ = np.linspace(0, np.pi / 2, 7); sh = [(.112 + .058 * np.sin(q), .327 + .058 * np.cos(q)) for q in a_]   # shoulder, a wide soft curve
    prof = [(-.150, .245, S, mS), (-.166, .258, S, mS), (-.1745, .285, S, mS)] + [(-x, r, S if x > .150 else T, mS if x > .150 else mT) for x, r in sh[::-1]] + [(x, .3853, T, mT) for x in (-.07, 0, .07)] + [(x, r, S if x > .150 else T, mS if x > .150 else mT) for x, r in sh] + [(.1745, .312, S, mS), (.1755, .296, S, mS), (.1745, .285, S, mS), (.166, .262, S, mS), (.152, .257, S, mS)]
    if LIGHT: prof = prof[:3:2] + prof[4:10:2] + [prof[11]] + prof[13:20:2] + prof[21:]
    w.lathe(prof, seg)
    w.lathe([(.150, .2615, PAINT, mP), (.158, .2575, PAINT, mP), (.158, .2515, PAINT, mP), (.150, .2475, PAINT, mP)], seg)                                        # painted lip
    w.lathe([(.150, .2480, RIM, mR), (.138, .2440, RIM, mR), (.118, .2300, DK, mD), (.060, .2220, DK, mD), (-.145, .2250, DK, mD)], seg)                              # barrel
    w.lathe([(.016, .188, (.16, .155, .15), (.72, .5, 0)), (.0165, .108, (.16, .155, .15), (.72, .5, 0)), (.015, .104, DK, mD), (.030, .070, DK, mD), (.030, .02, DK, mD)], few(32))  # brake disc
    w.lathe([(.086, .070, RIM, mR), (.104, .064, RIM, mR), (.106, .046, DK, mD), (.112, .042, PAINT, mP), (.136, .036, PAINT, mP), (.140, .028, PAINT, mP), (.128, .020, DK, mD), (.128, .001, DK, mD)], few(18, 9))      # hub and nut
    for k in range(14):                                                                                                                                              # lettering on the tyre, as two broken bands
        if k % 7 > 2: continue
        q = [(.1742, r_ * np.cos(a), r_ * np.sin(a)) for a0 in (k * .165 + (k // 7) * 1.99,) for r_, a in ((.293, a0), (.293, a0 + .135), (.309, a0 + .135), (.309, a0))]; w.poly(q, (.55, .55, .53), (.3, .04, 0), [(1, 0, 0)] * 4)
    # seven spokes that split in two on the way out, dished towards the hub, with a raised ridge
    pol = lambda r_, a, u, x: np.array((x, r_ * np.cos(a) - u * np.sin(a), r_ * np.sin(a) + u * np.cos(a)))
    for k in range(7):
        a0 = k / 7 * 2 * np.pi
        for sd in (-1, 1):
            rows = []
            for r_, off, wd, x in ((.052, .012, .018, .092), (.100, .015, .0145, .098), (.150, .021, .0130, .110), (.200, .035, .0120, .128), (.2455, .051, .0135, .146)):
                c = sd * off; rows.append([pol(r_, a0, c - wd, x - .020), pol(r_, a0, c - wd, x - .003), pol(r_, a0, c - wd * .45, x + .004), pol(r_, a0, c + wd * .45, x + .004), pol(r_, a0, c + wd, x - .003), pol(r_, a0, c + wd, x - .020)])
            for A, B in zip(rows, rows[1:]):
                mid = (sum(A) + sum(B)) / 12
                for i in range(5):
                    q = np.array([A[i], A[i + 1], B[i + 1], B[i]]); nn = np.cross(q[1] - q[0], q[2] - q[0]); q = q if nn @ (q.mean(0) - mid) > 0 else q[::-1]; w.poly(q, RIM if i in (1, 2, 3) else DK, mR if i in (1, 2, 3) else mD)
w = Trim(); wheel(w); w.save('wheel')
if LIGHT:   # the see-through car stays as it is; the picture is the large one made small, with the dust painted in
    from PIL import Image
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/'); b_ = open(here + 'car/car.bin', 'rb').read(); c_ = b_.index(b'\n') + 1; h_ = json.loads(b_[:c_]); g_ = next(q for q in h_['parts'] if q['name'] == 'ghost')
    put('ghost', **{k: np.frombuffer(b_, q[2], q[1], c_ + q[0]) for k, q in g_.items() if k != 'name'})
    im = np.asarray(Image.open(here + 'near/car.webp').convert('RGBA'), np.float32) / 255; du = np.asarray(Image.open(here + 'near/car-n.webp').convert('RGB'), np.float32)[..., 2:] / 255
    c = im[..., :3] ** 2.2; k = du ** 2 * .5; c = c * (1 - k) + np.array((.105, .090, .074), np.float32) * k; im = np.dstack([c ** (1 / 2.2), im[..., 3:] * (1 - .45 * du)]); im = im.reshape(2048, 2, 2048, 2, 4).mean((1, 3)); im[..., 3] = np.round(im[..., 3] * 24) / 24
    Image.fromarray((im * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(out, 'car.webp'), quality=80, alpha_quality=40, exact=True, method=5)
    h = json.dumps({'scale': 1 / 8000, 'livery': {'z0': -2.40, 'px': 2048 / 4.65, 'top': 1000, 'side': 512, 'size': [2048, 2048], 'y1': .68, 'tail': 1}, 'parts': parts}).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'; open(os.path.join(out, 'car.bin'), 'wb').write(h + blob); print('bytes', len(h) + len(blob)); sys.exit()

if ONLY == 'shape':
    h = json.dumps({'scale': 1 / 8000, 'livery': {'z0': -2.40, 'px': 4096 / 4.65, 'top': 2000, 'side': 1024, 'size': [4096, 4096], 'y1': .68}, 'parts': parts}).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'; open(os.path.join(out, 'car.bin'), 'wb').write(h + blob); sys.exit()
# --- livery: painted in 3D and photographed from above and from each side, so stripes run on over edges
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import map_coordinates
from fontTools.ttLib import TTFont
Z0, Z1 = -2.40, 2.25; LW = 4096; PX = LW / (Z1 - Z0); TH, SH = 2000, 1024   # top strip, then right side, then left side
def canopy(x, y, z): return loft(np.abs(x), y, z, 0, [(-1.05, .22), (-.75, .36), (-.3, .455), (.2, .475), (.7, .40), (1.3, .20), (2.1, .06)], [(-1.05, -.1), (2.1, -.1)], [(-1.05, .10), (-.8, .27), (-.45, .47), (-.1, .575), (.25, .60), (.7, .55), (1.3, .42), (2.1, .22)], 2.45, (-1.05, 2.1))
sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)); E = .0009
def paint(x, y, z, nx):
    ax = np.abs(x); c = np.zeros(x.shape + (4,), np.float32); c[...] = (*PAINT, 1); H = np.zeros(x.shape, np.float32)
    def lay(k, col, g): k = k[..., None]; c[:] = c * (1 - k) + np.array((*col, g), np.float32) * k
    on = lambda d: sm(E, -E, d)           # inside where d is below 0
    BLK, WHT = (.010, .011, .014), (.80, .80, .78)
    # graphite lower half: rises from the front wheel to the tail, with a white pinstripe over it
    edge = -.05 + .13 * sm(-.9, 1.0, z) + .07 * sm(.7, 1.9, z); low = np.where((ax > .45) & (z > -1.05), y - edge, 1); lay(on(low), BLK, .9); lay(on(np.abs(low - .016) - .0055), WHT, 1)
    # twin stripe over the nose, roof and tail, wide then narrow
    lay(on(np.abs(ax - .0) - (.105 + .03 * sm(-2.2, 1.5, z))), BLK, .9); lay(on(np.abs(ax - (.128 + .03 * sm(-2.2, 1.5, z))) - .0065), WHT, 1)
    front = -1.98 + .10 * ax; lay(on(np.maximum(z + 1.70, y + .20)) , BLK, .9)                                                       # dark nose tip
    # glass
    can = canopy(x, y, z) - .016; belt = .275 + .11 * sm(-.1, .75, z) - y; scr = np.maximum.reduce([can, belt, z - (-.20 + .55 * ax ** 2 - .55 * (.47 - ax)*0), -.93 - z + .25 * ax ** 2]); side = np.maximum.reduce([can, belt, -.155 + .55 * ax ** 2 - z, z - .62, .345 - ax])
    gl = np.minimum(scr, side); lay(on(gl - .012), BLK, .35); lay(on(gl), (.006, .008, .011), 1)
    # slashes of the dark colour across the haunches, each thinner than the one before, with a white one among them
    for k_ in range(5):
        q = z - (1.62 - k_ * .115) - .75 * (ax - .84) + .55 * np.maximum(y - .30, -.12) * 0; w_ = .034 - k_ * .0062; lay(on(np.abs(q) - w_) * (ax > .60) * (y > edge + .03), BLK if k_ != 3 else WHT, .95)
    for k_ in range(3):
        q = z + 1.93 - k_ * .085 + .6 * (ax - .80); w_ = .010 + k_ * .006; lay(on(np.abs(q) - w_) * (ax > .60) * (y > -.04), BLK, .95)
    # panel gaps: a dark line in a groove; H carries the groove for the light
    def gap(d, w_):
        nonlocal H; e = np.abs(d); lay(on(e - w_) * .92, (.004, .004, .004), .15); H = np.maximum(H, sm(w_ + .0032, w_ * .5, e))
    rr = lambda dz, dy, r: np.sqrt(np.maximum(dz + r, 0) ** 2 + np.maximum(dy + r, 0) ** 2) + np.minimum(np.maximum(dz, dy) + r, 0) - r   # box with round corners
    door = rr(np.abs(z - .10 - (y - .1) * .25) - .62, np.abs(y - .02) - .25, .07); hood = rr(np.abs(z + 1.45) - .42, ax - (.24 + .12 * sm(-1.9, -1.1, z)), .05); deck = rr(np.abs(z - 1.36) - .64, ax - .585, .05)
    gap(np.where(ax > .5, door, 1), .0016); gap(np.where(y > -.1, hood, 1), .0016); gap(np.where(y > .05, deck, 1), .0018)
    for zz in (-1.02, .66, 1.86): gap(np.where(ax > .60, z - zz - .10 * (ax - .8), 1), .0015)
    gap(np.where((ax > .62) & (z > -2.1) & (z < -1.0), ax - .70 - .05 * z * 0, 1), .0014); gap(np.where((ax > .62) & (z > .66), ax - .715, 1), .0014)
    hx = rr(np.abs(z - .97) - .055, np.abs(y - .205) - .035, .012); gap(np.where(ax > .6, hx, 1), .0013)                                   # flap in the side
    # quarter-turn bolts and rivets
    def dots(px, pz, r, side=False):
        nonlocal H; d = np.hypot((y if side else ax) - px, z - pz); m_ = (ax > .6) if side else (y > -.1); lay(on(d - r) * m_, (.30, .30, .31), .55); lay(on(np.abs(d - r) - .0009) * m_, (.02, .02, .02), .3); H = np.maximum(H, sm(.0022, .0004, np.abs(d - r)) * m_); H = np.maximum(H, on(np.maximum(np.abs(((y if side else ax) - px) * .8 + (z - pz) * .6) - .0012, d - r * .8)) * m_)
    for px, pz in [(.215, -1.83), (.30, -1.08), (.30, -1.30), (.26, -1.60)] + [(.558, z_) for z_ in np.arange(.76, 1.98, .15)] + [(.70 - .022, z_) for z_ in (-1.95, -1.75, -1.15)] + [(.74, z_) for z_ in np.arange(1.0, 2.1, .18)] + [(x_, 1.962) for x_ in (.10, .24, .38, .50)] + [(x_, 1.885) for x_ in (.80, .90)]: dots(px, pz, .0075)
    for py, pz in [(.235, z_) for z_ in (-.42, -.2, .02, .24, .46, .68)] + [(-.20, z_) for z_ in (-.45, -.25, .35, .60)]: dots(py, pz, .0055, True)
    for z_ in np.arange(1.90, 2.12, .022): d = np.hypot(ax - (.905 if 0 else .60), z - z_); k = on(d - .0028) * (y > .02); lay(k, (.33, .33, .34), .5); H = np.maximum(H, k * .7)
    # small print, as on every racing car, comes with the words below
    # wear: dust low down and behind the wheels, rubber and soot at the tail, chips on what faces the wind
    rs = np.random.RandomState(7); N_ = [__import__('scipy.ndimage', fromlist=['x']).gaussian_filter(rs.rand(512, 512), s_, mode='wrap') for s_ in (1.0, 3.5)]; N_ = [(q - q.mean()) / q.std() for q in N_]
    from scipy.ndimage import map_coordinates as mc
    other = np.where(ax > .6, y, x); n1 = mc(N_[0], [other * 260, z * 130], order=1, mode='wrap'); n2 = mc(N_[1], [other * 90, z * 45], order=1, mode='wrap'); fine = mc(N_[0], [other * 900, z * 700], order=1, mode='wrap')
    streak = mc(N_[0], [other * 520, z * 16], order=1, mode='wrap')
    dirt = .70 * sm(.02, -.34, y) + .55 * sm(.35, -.2, y) * (np.exp(-((z + .82) / .28) ** 2) + np.exp(-((z - 1.93) / .22) ** 2)) + .20 * sm(1.4, 2.15, z) + .07; soot = .5 * np.exp(-((ax - .20) / .12) ** 2) * sm(1.6, 2.1, z)
    W = np.clip((dirt + soot) * (1 + .40 * n2 + .10 * streak) + .04 * n1 + .5 * H, 0, 1)
    chip = ((fine > 3.0 - 1.1 * sm(-1.6, -2.2, z)) & (z < -1.3) | (fine > 3.7) & (z > .9)); lay(chip * .8, (.30, .29, .28), .3); W = np.where(chip, 1, W)
    return np.dstack([c, H, W])
    return c
down = lambda a: a.reshape(a.shape[0] // SS, SS, -1, SS, a.shape[-1]).mean((1, 3)); SS = int(os.environ.get('SS', 2))   # SS=1 for a quick look
def one(q): return down(paint(*(np.asarray(a, np.float32) for a in q), 0)).astype(np.float32)
def strips(*a):
    from multiprocessing import get_context
    with get_context('fork').Pool(4) as pool: return np.concatenate(pool.map(one, list(zip(*(np.array_split(b, 8) for b in a)))))
zz = Z0 + (np.arange(LW * SS) + .5) / (PX * SS); gz = (zz - zs[0]) / G
def surface(A, axis, lo):   # last place where the body is solid along an axis, looking from the outside
    ins = A < 0; n_ = A.shape[axis]; k = n_ - 1 - np.argmax(np.flip(ins, axis), axis); none = ~ins.any(axis); k = np.clip(k, 0, n_ - 2)
    a = np.take_along_axis(A, np.expand_dims(k, axis), axis).squeeze(axis); b = np.take_along_axis(A, np.expand_dims(k + 1, axis), axis).squeeze(axis); r = lo + (k + a / np.where(a - b == 0, 1, a - b)) * G; r[none] = -.3; return r
topY, sideX = surface(D, 1, ys[0]), surface(D, 0, xs[0])
xx = (np.arange(TH * SS) + .5) / (PX * SS) - TH / PX / 2; A, B = np.meshgrid(xx, zz, indexing='ij'); Yt = map_coordinates(topY, [(np.abs(A) - xs[0]) / G, (B - zs[0]) / G], order=1, mode='nearest'); top = strips(A, Yt, B)
yy = .68 - (np.arange(SH * SS) + .5) / (PX * SS); A, B = np.meshgrid(yy, zz, indexing='ij'); Xs = map_coordinates(sideX, [(A - ys[0]) / G, (B - zs[0]) / G], order=1, mode='nearest'); side = strips(Xs, A, B)
srgb = lambda a: np.dstack([np.clip(a[..., :3], 0, 1) ** (1 / 2.2), a[..., 3:4]])
f_ = '/tmp/driftline-font.ttf'; tt = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../vendor/barlow-condensed-latin-800-italic.woff2')); tt.flavor = None; tt.save(f_)
def words(img, right):
    im = Image.fromarray((img * 255 + .5).astype(np.uint8), 'RGBA'); d = ImageDraw.Draw(im)
    def put_(t_, z, y, size, col):   # centre of the text; the left side is looked at from the other direction, so its letters are drawn mirrored
        fo = ImageFont.truetype(f_, int(size * PX)); bb = fo.getbbox(t_); L = Image.new('L', (bb[2] + 8, bb[3] + 8)); ImageDraw.Draw(L).text((4, 4), t_, font=fo, fill=255)
        if right: L = L.transpose(Image.FLIP_LEFT_RIGHT)
        im.paste((*col, 255), (int((z - Z0) * PX - L.width / 2), int((.68 - y) * PX - L.height / 2)), L)
    put_('DRIFTLINE', .06, -.225, .15, (232, 232, 229)); put_('27', 1.955, .205, .17, (232, 232, 229)); put_('HOLD THE LINE', -.02, .115, .060, (232, 232, 229)); put_('FULL SEND', 1.905, .045, .042, (232, 232, 229)); put_('LIFT IS FOR WINGS', .02, -.315, .034, (170, 170, 168)); put_('27', -.70, .075, .13, (232, 232, 229)); put_('OPEN', .97, .206, .026, (40, 40, 42)); return im
sheet = Image.new('RGBA', (LW, 4096)); sheet.paste(Image.fromarray((srgb(top) * 255 + .5).astype(np.uint8), 'RGBA'), (0, 0)); sd = srgb(side); sheet.paste(words(sd, True), (0, TH)); sheet.paste(words(sd, False), (0, TH + SH))
sheet.save(os.path.join(out, 'car.webp'), quality=90, alpha_quality=80, exact=True, method=5); sheet.convert('RGB').resize((2048, 2048)).save('/tmp/livery.jpg')
# relief as slopes along z and across, and dirt
def slopes(a): h_ = a[..., 4]; return np.dstack([.5 + np.clip(np.gradient(-h_, axis=1), -.5, .5), .5 + np.clip(np.gradient(-h_, axis=0), -.5, .5), a[..., 5]])
det = np.zeros((LW, LW, 3)); det[..., :2] = .5; S_ = slopes(side); det[:TH] = slopes(top); det[TH:TH + SH] = S_; det[TH + SH:TH + 2 * SH] = S_
Image.fromarray((det * 255 + .5).astype(np.uint8)).save(os.path.join(out, 'car-n.webp'), quality=90, method=5)
meta = {'z0': Z0, 'px': PX, 'top': TH, 'side': SH, 'size': [LW, 4096], 'y1': .68}
h = json.dumps({'scale': 1 / 8000, 'livery': meta, 'parts': parts}).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'
open(os.path.join(out, 'car.bin'), 'wb').write(h + blob); print('bytes', len(h) + len(blob))
