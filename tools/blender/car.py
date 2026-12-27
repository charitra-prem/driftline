"""The car's shape, written as smooth solids that melt into each other (signed distances), then turned into triangles.
  python car.py <out folder> [body triangles]
Writes car.bin: a line of JSON (parts and their array sizes), then the arrays. x is right, y up, the nose points to -z, metres.
Wheel positions must stay where js/physics.js and js/carmodel.js put them. Needs: pip install bpy scikit-image."""
import bpy, sys, json, os, numpy as np
from skimage.measure import marching_cubes

out = sys.argv[1]; TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else 15000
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

def body(x, y, z):
    x = np.abs(x)
    tub = loft(x, y, z, 0, [(-2.3, .16), (-2.0, .27), (-1.4, .36), (-.7, .52), (0, .66), (.8, .62), (1.5, .44), (2.2, .26)],
               [(-2.3, -.33), (-1.8, -.36), (2.2, -.36)], [(-2.3, -.21), (-2.0, -.10), (-1.4, .09), (-.8, .235), (-.2, .30), (.8, .33), (1.5, .27), (2.2, .16)], 3.2, (-2.32, 2.18))
    # front fenders: a long arch over the wheel, dropping to a blade in front and washing out into the door
    ff = loft(x, y, z, [(-2.25, .78), (-1.4, .835), (-.5, .82), (.2, .80)], [(-2.25, .19), (-1.95, .23), (-1.42, .25), (-.9, .22), (-.3, .15), (.2, .10)],
              [(-2.25, -.33), (.2, -.33)], [(-2.25, -.17), (-2.05, -.03), (-1.75, .25), (-1.42, .385), (-1.05, .325), (-.6, .16), (-.1, .03), (.2, -.05)], 3.6, (-2.27, .2))
    # side pod with a tucked waist, then the rear haunch
    pod = loft(x, y, z, [(-.55, .70), (.2, .74), (1.0, .76)], [(-.55, .20), (0, .25), (.6, .26), (1.0, .24)], [(-.55, -.33), (1.0, -.33)], [(-.55, .08), (-.2, .15), (.5, .21), (1.0, .27)], 3.4, (-.5, 1.1))
    rf = loft(x, y, z, [(.1, .74), (.7, .83), (1.3, .865), (2.2, .84)], [(.1, .10), (.7, .19), (1.3, .245), (1.8, .22), (2.2, .17)], [(.1, -.30), (1.5, -.33), (2.2, -.08)],
              [(.1, .06), (.6, .25), (1.0, .40), (1.35, .455), (1.75, .40), (2.2, .27)], 3.5, (.12, 2.2))
    can = loft(x, y, z, 0, [(-1.05, .22), (-.75, .36), (-.3, .455), (.2, .475), (.7, .40), (1.3, .20), (2.1, .06)], [(-1.05, -.1), (2.1, -.1)],
               [(-1.05, .10), (-.8, .27), (-.45, .47), (-.1, .575), (.25, .60), (.7, .55), (1.3, .42), (2.1, .22)], 2.45, (-1.05, 2.1))
    # shoulders of the cabin lean inwards
    can = smax(can, (x - .47) * .93 + (y - .20) * .42, .06)
    d = smin(tub, ff, .13); d = smin(d, pod, .10); d = smin(d, rf, .15); d = smin(d, can, .055)
    # bridge between nose and fenders at the front, and a flat tail
    d = smin(d, rbox(x, y, z, (0, .14, 1.55), (.80, .055, .62), .05), .09); d = smin(d, rbox(x, y + (z + 2.0) * .06, z, (0, -.275, -1.99), (.78, .024, .25), .022), .03)
    # carve: wheel wells, waist, channel beside the nose, air intakes, floor, tail
    for (wx, wy, wz), r in ((FW, .435), (RW, .445)):
        cyl = np.sqrt((y - wy) ** 2 + (z - wz) ** 2) - r; d = smax(d, -np.maximum(cyl, .60 - x), .014)
    d = smax(d, -rbox(x, y, z, (1.06, -.12, -.10), (.13, .13, .62), .12), .06)
    d = smax(d, -rbox(x, y, z, (.70, -.04, -.62), (.105, .085, .34), .04), .012)          # side intake
    d = smax(d, -rbox(x, y - (z + 1.75) * .18, z, (.0, .055, -1.66), (.17, .05, .11), .025), .01)  # nose outlet
    for k in range(4): d = smax(d, -rbox(x, y, z, (.835, .385 - k * .012, -1.50 + k * .07), (.12, .034, .015), .012), .006)  # louvres over the front wheel
    d = smax(d, -rbox(x, y, z, (.80, .02, -2.12), (.135, .038, .14), .02), .008)            # lamp slot
    d = smax(d, -rbox(x, y, z, (0, -.16, 2.16), (.80, .20, .26), .04), .015)                 # open tail above the diffuser
    return smax(d, -.345 - y, .03)

G = .0125
xs, ys, zs = np.arange(-.03, 1.13, G), np.arange(-.40, .68, G), np.arange(-2.40, 2.30, G)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); D = body(X, Y, Z).astype(np.float32)
v, f, _, _ = marching_cubes(D, 0); v = v * G + [xs[0], ys[0], zs[0]]
print('raw', len(f))
def grad(p, e=.004):
    I = np.eye(3) * e; g = np.stack([body(*(p + I[i]).T) - body(*(p - I[i]).T) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

bpy.ops.wm.read_factory_settings(use_empty=True)
def reduce(v, f, n):
    m = bpy.data.meshes.new('b'); m.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('b', m); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(f); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    return np.array([q.co[:] for q in e.vertices]), np.array([t.vertices[:] for t in e.loop_triangles])
keep = (v[f][:, :, 0] > 0).any(1); f = f[keep]; v[:, 0] = np.where(v[:, 0] < 0, 0, v[:, 0])  # one half; the game mirrors it
v, f = reduce(v, f, TRIS // 2)
n = grad(v + 0); n[v[:, 0] < 1e-3, 0] = 0; n /= np.linalg.norm(n, axis=1, keepdims=True)
# how open each point is: walk outwards and see how fast the body falls away, plus the ground below
ao = np.ones(len(v)); w = .5
for s in (.03, .08, .18, .35):
    p = v + n * s; ao -= w * np.clip(1 - np.maximum(np.minimum(body(*p.T), p[:, 1] + .52), 0) / s, 0, 1); w *= .62
ao = np.clip(ao, .08, 1)
# bare carbon: under the floor and the cut-off tail (the game's shader finds the wheel wells itself, with a cleaner edge)
X_, Y_, Z_ = v.T; bare = (Y_ < -.325) | ((n[:, 2] > .72) & (Z_ > 1.8)) | ((Z_ > 1.88) & (Y_ < .06) & (X_ < .80) & (n[:, 0] < .5))
# outward winding
c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); flip = (c * n[f].mean(1)).sum(1) < 0; f[flip] = f[flip][:, ::-1]
print('body', len(f) * 2, 'triangles')
parts, blob = [], b''
def put(name, **arr):
    global blob; e = {'name': name}
    for k, a in arr.items(): a = np.asarray(a); e[k] = [len(blob), a.size, a.dtype.name]; blob += a.tobytes(); blob += b'\0' * (-len(blob) % 4)
    parts.append(e)
put('body', p=np.round(v * 8000).astype(np.int16), n=np.round(n * 127).astype(np.int8), ao=np.round(ao * 255).astype(np.uint8), b=(bare * 255).astype(np.uint8), i=f.astype(np.uint16))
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
        s.poly([(x1, y, z) for z, y in pts], col, mat); s.poly([(x0, y, z) for z, y in pts[::-1]], col, mat)
        for (z0, y0), (z1, y1) in zip(pts, pts[1:] + pts[:1]): s.poly([(x0, y0, z0), (x0, y1, z1), (x1, y1, z1), (x1, y0, z0)], col, mat)
    def lathe(s, prof, seg, cx=0):
        """Profile (x, radius, colour, material) turned about the x axis."""
        P = np.array([a[:2] for a in prof]); T = np.gradient(P, axis=0); N = np.c_[T[:, 1], -T[:, 0]]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); m = len(prof); k = len(s.p)
        for i in range(seg + 1):
            a = i / seg * 2 * np.pi; c, q = np.cos(a), np.sin(a)
            for (x, r, col, mat), nn in zip(prof, -N): s.p.append((cx + x, r * c, r * q)); s.n.append((nn[0], nn[1] * c, nn[1] * q)); s.c.append(col); s.m.append(mat)
        for i in range(seg):
            for j in range(m - 1): a = k + i * m + j; s.i += [[a, a + m, a + 1], [a + 1, a + m, a + m + 1]]
    def save(s, name):
        P, N, I = np.array(s.p), np.array(s.n), np.array(s.i); g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fl = (g * N[I].mean(1)).sum(1) < 0; I[fl] = I[fl][:, ::-1]; print(name, len(I), 'triangles')
        put(name, p=np.round(P * 8000).astype(np.int16), n=np.round(N * 127).astype(np.int8), c=np.round(np.array(s.c) ** (1 / 2.2) * 255).clip(0, 255).astype(np.uint8), m=np.round(np.array(s.m) * 255).astype(np.uint8), i=I.astype(np.uint16))
CARB, PAINT, LAMP, REDL = (.012, .013, .016), (.50, .040, .006), (.85, .93, 1), (1, .02, .015); mC, mP, mL = (.55, .045, 0), (.95, .05, 0), (.5, .05, 1)
t = Trim()
t.plate([(-2.36, -.352), (-1.86, -.352), (-1.86, -.335), (-2.36, -.338)], -.99, .99, CARB, mC)                              # splitter
for sx in (1, -1):
    X = lambda a, b: (min(sx * a, sx * b), max(sx * a, sx * b))
    t.plate([(-2.34, -.35), (-1.90, -.35), (-1.90, -.24), (-2.18, -.20), (-2.34, -.27)], *X(.985, 1.0), PAINT, mP)
    t.plate([(-1.0, -.385), (.85, -.385), (.85, -.35), (-1.0, -.35)], *X(.60, 1.02), CARB, mC); t.plate([(-.92, -.35), (.80, -.35), (.80, -.27), (-.70, -.31)], *X(1.005, 1.018), CARB, mC)  # sill and skirt
    for y in (-.02, .045): t.box((sx * .80, y, -2.075 + .10 * (y + .02)), (.105, .009, .02), LAMP, mL, ry=-sx * 14)                                        # lamps
    t.box((sx * .80, .012, -2.03), (.125, .05, .012), (.02, .02, .025), (.9, .05, 0), ry=-sx * 14)
    t.plate([(1.72, .82), (2.27, .82), (2.27, .52), (2.16, .46), (1.90, .56)], *X(.93, .945), CARB, mC)                     # end plates
    t.plate([(1.74, .815), (2.25, .815), (2.25, .775), (1.78, .775)], *X(.945, .949), PAINT, mP)
    t.plate([(1.62, .16), (1.98, .16), (2.10, .62), (2.20, .74), (2.06, .775), (1.96, .66)], *X(.30, .318), CARB, mC)       # swan necks
    t.box((sx * .575, .30, -.52), (.145, .009, .022), CARB, mC, rz=sx * 22); t.box((sx * .715, .372, -.52), (.082, .040, .034), PAINT, mP, ry=sx * 8); t.box((sx * .720, .372, -.485), (.072, .032, .002), (.5, .55, .6), (1, .6, 0), ry=sx * 8)  # mirrors
def wing(z0, y0, c, W, ang, col, mat):
    a = np.radians(ang); F = [(0, 0), (.04, .035), (.2, .062), (.5, .055), (.8, .030), (1, .004), (1, -.004), (.7, -.012), (.3, -.03), (.06, -.022)]
    Q = [(z0 + (u * np.cos(a) - v * np.sin(a)) * c, y0 + (u * np.sin(a) + v * np.cos(a)) * c) for u, v in F]; n = len(Q)
    for i in range(n):
        q = [Q[(i + j) % n] for j in (-1, 0, 1, 2)]; nr = [np.array((0, q[k + 1][0] - q[k - 1][0], -(q[k + 1][1] - q[k - 1][1]))) for k in (1, 2)]; nr = [v / np.linalg.norm(v) for v in nr]
        t.poly([(-W, q[1][1], q[1][0]), (W, q[1][1], q[1][0]), (W, q[2][1], q[2][0]), (-W, q[2][1], q[2][0])], col, mat, [nr[0], nr[0], nr[1], nr[1]])
wing(1.78, .735, .36, .93, 5, CARB, mC); wing(2.10, .775, .15, .93, 24, PAINT, mP)
t.box((0, .175, 2.165), (.70, .012, .02), REDL, mL)
for sx in (1, -1): t.box((sx * .84, .175, 2.165), (.11, .012, .02), REDL, mL, ry=sx * 16); t.box((sx * .95, .115, 2.13), (.010, .07, .015), REDL, mL)
t.poly([(-.78, -.35, 1.72), (-.78, -.17, 2.30), (.78, -.17, 2.30), (.78, -.35, 1.72)], CARB, mC); t.poly([(-.78, -.345, 1.72), (.78, -.345, 1.72), (.78, -.165, 2.30), (-.78, -.165, 2.30)], CARB, mC)  # diffuser
for k in range(-4, 5): t.plate([(1.72, -.36), (2.32, -.30), (2.32, -.165), (1.72, -.345)], k * .19 - .005, k * .19 + .005, CARB, mC)
t.plate([(.45, .55), (.9, .60), (1.85, .60), (2.0, .52), (2.0, .20), (1.2, .38), (.7, .53)], -.007, .007, PAINT, mP)               # fin
t.plate([(1.0, .575), (1.78, .575), (1.86, .545), (1.86, .50), (1.2, .52)], -.0085, .0085, CARB, mC)
t.box((0, -.02, 2.02), (.14, .05, .03), (.02, .02, .02), mC); t.save('trim')
# one wheel, outside towards +x
w = Trim(); T, S, RIM = (.010, .010, .011), (.013, .013, .014), (.42, .40, .37); mT, mS, mR = (.18, .035, 0), (.38, .04, 0), (.72, .60, 0)
w.lathe([(-.165, .24, S, mS), (-.168, .30, S, mS), (-.160, .352, S, mS), (-.140, .378, T, mT), (-.08, .385, T, mT), (.08, .385, T, mT), (.140, .378, T, mT), (.160, .352, S, mS), (.168, .315, S, mS), (.166, .272, S, mS), (.158, .255, S, mS)], 40)
w.lathe([(.158, .258, PAINT, mP), (.164, .252, PAINT, mP), (.160, .244, RIM, mR), (.120, .236, RIM, mR), (-.150, .232, (.01, .01, .01), mC)], 40)
w.lathe([(.02, .165, (.10, .095, .09), (.7, .4, 0)), (.022, .09, (.10, .095, .09), (.7, .4, 0)), (.021, .02, (.02, .02, .02), mC)], 28)                    # brake disc
w.lathe([(.105, .062, RIM, mR), (.135, .056, RIM, mR), (.140, .036, (.5, .035, .006), mP), (.150, .030, (.5, .035, .006), mP), (.152, .001, (.5, .035, .006), mP)], 18)
for k in range(7):
    for off in (-.10, .10):
        a0, a1 = k / 7 * 2 * np.pi, k / 7 * 2 * np.pi + off * 1.55; R0, R1 = .045, .243; P = lambda r, a, u, x: np.array((x, r * np.cos(a) - u * np.sin(a), r * np.sin(a) + u * np.cos(a)))
        A = [P(R0, a0 + off, u, x) for u, x in ((-.009, .128), (.009, .128), (.012, .085), (-.012, .085))]; B = [P(R1, a1, u, x) for u, x in ((-.010, .150), (.010, .150), (.012, .105), (-.012, .105))]
        mid = (sum(A) + sum(B)) / 8
        for i in range(4):
            j = (i + 1) % 4; q = np.array([A[i], A[j], B[j], B[i]]); nn = np.cross(q[1] - q[0], q[2] - q[0]); q = q if nn @ (q.mean(0) - mid) > 0 else q[::-1]; w.poly(q, RIM, mR)
w.save('wheel')

# --- livery: painted in 3D and photographed from above and from each side, so stripes run on over edges
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import map_coordinates
from fontTools.ttLib import TTFont
Z0, Z1 = -2.40, 2.25; LW = 2048; PX = LW / (Z1 - Z0); TH, SH = 1000, 512   # top strip, then right side, then left side
def canopy(x, y, z): return loft(np.abs(x), y, z, 0, [(-1.05, .22), (-.75, .36), (-.3, .455), (.2, .475), (.7, .40), (1.3, .20), (2.1, .06)], [(-1.05, -.1), (2.1, -.1)], [(-1.05, .10), (-.8, .27), (-.45, .47), (-.1, .575), (.25, .60), (.7, .55), (1.3, .42), (2.1, .22)], 2.45, (-1.05, 2.1))
sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)); E = .0022
def paint(x, y, z, nx):
    ax = np.abs(x); c = np.zeros(x.shape + (4,), np.float32); c[...] = (*PAINT, 1)
    def lay(k, col, g): k = k[..., None]; c[:] = c * (1 - k) + np.array((*col, g), np.float32) * k
    on = lambda d: sm(E, -E, d)           # inside where d is below 0
    BLK, WHT = (.010, .011, .014), (.80, .80, .78)
    # graphite lower half: rises from the front wheel to the tail, with a white pinstripe over it
    edge = -.05 + .13 * sm(-.9, 1.0, z) + .19 * sm(.7, 1.9, z); low = np.where((ax > .45) & (z > -1.05), y - edge, 1); lay(on(low), BLK, .9); lay(on(np.abs(low - .016) - .0055), WHT, 1)
    # twin stripe over the nose, roof and tail, wide then narrow
    lay(on(np.abs(ax - .0) - (.105 + .03 * sm(-2.2, 1.5, z))), BLK, .9); lay(on(np.abs(ax - (.128 + .03 * sm(-2.2, 1.5, z))) - .0065), WHT, 1)
    front = -1.98 + .10 * ax; lay(on(np.maximum(z + 1.70, y + .20)) , BLK, .9)                                                       # dark nose tip
    # glass
    can = canopy(x, y, z) - .016; belt = .275 + .11 * sm(-.1, .75, z) - y; scr = np.maximum.reduce([can, belt, z - (-.20 + .55 * ax ** 2 - .55 * (.47 - ax)*0), -.93 - z + .25 * ax ** 2]); side = np.maximum.reduce([can, belt, -.155 + .55 * ax ** 2 - z, z - .62, .345 - ax])
    gl = np.minimum(scr, side); lay(on(gl - .012), BLK, .35); lay(on(gl), (.006, .008, .011), 1)
    # panel gaps
    door = np.maximum(np.abs(z - .10 - (y - .1) * .25) - .62, np.abs(y - .02) - .25); hood = np.maximum(np.abs(z + 1.45) - .42, ax - (.24 + .12 * sm(-1.9, -1.1, z))); deck = np.maximum(np.abs(z - 1.42) - .55, ax - .52)
    for d, w_ in ((np.where(ax > .5, door, 1), .0028), (np.where(y > -.1, hood, 1), .0028), (np.where(y > .05, deck, 1), .0028)): lay(on(np.abs(d) - w_) * .85, (.004, .004, .004), .2)
    for zz in (-1.02, .72): lay(on(np.abs(z - zz) - .0026) * (ax > .55) * .85, (.004, .004, .004), .2)
    for px, pz in ((.20, -1.80), (.30, -1.10), (.46, .95), (.46, 1.90)): lay(on(np.hypot(ax - px, z - pz) - .011) * (y > -.1), (.35, .36, .38), .6)   # fasteners
    return c
SS = 2; zz = Z0 + (np.arange(LW * SS) + .5) / (PX * SS); gz = (zz - zs[0]) / G
def surface(A, axis, lo):   # last place where the body is solid along an axis, looking from the outside
    ins = A < 0; n_ = A.shape[axis]; k = n_ - 1 - np.argmax(np.flip(ins, axis), axis); none = ~ins.any(axis); k = np.clip(k, 0, n_ - 2)
    a = np.take_along_axis(A, np.expand_dims(k, axis), axis).squeeze(axis); b = np.take_along_axis(A, np.expand_dims(k + 1, axis), axis).squeeze(axis); r = lo + (k + a / np.where(a - b == 0, 1, a - b)) * G; r[none] = -.3; return r
topY, sideX = surface(D, 1, ys[0]), surface(D, 0, xs[0])
xx = (np.arange(TH * SS) + .5) / (PX * SS) - TH / PX / 2; A, B = np.meshgrid(xx, zz, indexing='ij'); Yt = map_coordinates(topY, [(np.abs(A) - xs[0]) / G, (B - zs[0]) / G], order=1, mode='nearest'); top = paint(A, Yt, B, 0)
yy = .68 - (np.arange(SH * SS) + .5) / (PX * SS); A, B = np.meshgrid(yy, zz, indexing='ij'); Xs = map_coordinates(sideX, [(A - ys[0]) / G, (B - zs[0]) / G], order=1, mode='nearest'); side = paint(Xs, A, B, 1)
down = lambda a: a.reshape(a.shape[0] // SS, SS, -1, SS, 4).mean((1, 3)); srgb = lambda a: np.dstack([np.clip(a[..., :3], 0, 1) ** (1 / 2.2), a[..., 3:]])
f_ = '/tmp/driftline-font.ttf'; tt = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../vendor/barlow-condensed-latin-800-italic.woff2')); tt.flavor = None; tt.save(f_)
def words(img, right):
    im = Image.fromarray((img * 255 + .5).astype(np.uint8), 'RGBA'); d = ImageDraw.Draw(im)
    def put_(t_, z, y, size, col):   # centre of the text; the left side is looked at from the other direction, so its letters are drawn mirrored
        fo = ImageFont.truetype(f_, int(size * PX)); bb = fo.getbbox(t_); L = Image.new('L', (bb[2] + 8, bb[3] + 8)); ImageDraw.Draw(L).text((4, 4), t_, font=fo, fill=255)
        if right: L = L.transpose(Image.FLIP_LEFT_RIGHT)
        im.paste((*col, 255), (int((z - Z0) * PX - L.width / 2), int((.68 - y) * PX - L.height / 2)), L)
    put_('DRIFTLINE', .06, -.225, .15, (240, 240, 238)); put_('27', 1.93, .20, .20, (240, 240, 238)); return im
sheet = Image.new('RGBA', (LW, 2048)); sheet.paste(Image.fromarray((srgb(down(top)) * 255 + .5).astype(np.uint8), 'RGBA'), (0, 0)); sd = srgb(down(side)); sheet.paste(words(sd, True), (0, TH)); sheet.paste(words(sd, False), (0, TH + SH))
sheet.save(os.path.join(out, 'car.webp'), quality=88, alpha_quality=80, exact=True, method=5); sheet.convert('RGB').resize((1024, 1024)).save('/tmp/out/livery.jpg')
meta = {'z0': Z0, 'px': PX, 'top': TH, 'side': SH, 'size': [LW, 2048], 'y1': .68}
h = json.dumps({'scale': 1 / 8000, 'livery': meta, 'parts': parts}).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'
open(os.path.join(out, 'car.bin'), 'wb').write(h + blob); print('bytes', len(h) + len(blob))
