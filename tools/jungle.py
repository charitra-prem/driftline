"""Draws the leaves and the palm bark of the otherworldly jungle: python tools/jungle.py <folder with fern_02 from tools/blender/get.py> <palm bark photo>
assets/jungle/leaves.webp, 2048 x 2048: two palm fronds (rows 0 and 1, 640 high), four fern fronds (row 2, 384 high, side by side in pairs), two broad leaves (the rest). Every leaf lies along x with its stem on the left. js/world/jungle.js cuts them out."""
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S = 2; W = 2048 * S; rnd = random.Random(4)
sheet = Image.new('RGBA', (W, W), (58, 88, 52, 0)); d = ImageDraw.Draw(sheet)
def poly(p, c): d.polygon([(x * S, y * S) for x, y in p], fill=tuple(int(max(0, min(255, v))) for v in c) + (255,))
def frond(y0, h, seed):
    r = random.Random(seed); mid = y0 + h / 2; L = 2010
    axis = lambda t: (18 + L * t, mid + 16 * math.sin(t * 3 + seed))
    items = []
    n = 92
    for i in range(n):
        t = .10 + .895 * i / (n - 1)
        for s in (-1, 1):
            if r.random() < .035: continue  # torn off
            full = math.sin(min(1, (t - .06) / .34) * math.pi / 2) ** .8 * (1 - max(0, t - .45) / .55 * .72)
            ln = (h / 2 - 14) * full * r.uniform(.86, 1.02); ang = math.radians(62 - 38 * t + r.uniform(-5, 5)); x, y = axis(t); sag = r.uniform(.02, .16); w = r.uniform(8.5, 12.5) * (1 - .35 * t)
            pts = []
            for k in range(9): q = k / 8; a = ang - sag * 2.4 * q; pts.append((x + math.cos(a) * ln * q * 1.10, y + s * min(h / 2 - 5, math.sin(a) * ln * q * 1.05)))
            items.append((r.random(), pts, w, r.uniform(-14, 14), s, t))
    items.sort(key=lambda q: q[0])
    for _, pts, w, v, s, t in items:
        base = np.array([66 + v * .8 + 22 * t, 112 + v * 1.4 + 16 * t, 52 + v * .5])
        half = lambda q: w * (math.sin(min(1, q * 5 + .35) * math.pi / 2)) * (1 - q ** 2.4) * .5 + .35
        for side, k in ((-1, .80), (1, 1.10)):  # a folded blade: one half lighter
            for j in range(8):
                a, b = pts[j], pts[j + 1]; l = math.hypot(b[0] - a[0], b[1] - a[1]) + 1e-6; n_ = (-(b[1] - a[1]) / l * side, (b[0] - a[0]) / l * side); h0, h1 = half(j / 8), half((j + 1) / 8); f = k * (1 - .12 * (j / 8)); c = base * f + np.array([46, 34, 4]) * max(0, j / 8 - .72) * 1.6
                poly([a, b, (b[0] + n_[0] * h1, b[1] + n_[1] * h1), (a[0] + n_[0] * h0, a[1] + n_[1] * h0)], c)
        d.line([(x * S, y * S) for x, y in pts[:7]], fill=(142, 160, 104, 255), width=S)
    P = [axis(i / 60) for i in range(61)]
    for i in range(60):
        w = 15 * (1 - i / 60) ** .8 + 2; a, b = P[i], P[i + 1]; poly([(a[0], a[1] - w / 2), (b[0], b[1] - w / 2), (b[0], b[1]), (a[0], a[1])], (150, 158, 104)); poly([(a[0], a[1]), (b[0], b[1]), (b[0], b[1] + w / 2), (a[0], a[1] + w / 2)], (104, 116, 70))
def broad(x0, y0, L, h, seed):
    r = random.Random(seed); mid = y0 + h / 2; n = 64; cuts = {(i, s) for i in range(12, 58) for s in (-1, 1) if r.random() < .10}
    wide = lambda t: (h / 2 - 8) * math.sin(math.pi * min(1, max(0, t)) ** .82) ** .62
    X = lambda t: x0 + 60 + (L - 76) * t
    for s in (-1, 1):
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n; g = 1 + .16 * math.sin(i * 1.9) + r.uniform(-.05, .05); sl = .07; gap = .012 if (i, s) in cuts else 0
            a, b = (X(t0), mid), (X(t1), mid); c, e = (X(min(1, t1 + sl * (1 - t1) * 1.5) - gap), mid + s * wide(t1 + sl * .4)), (X(min(1, t0 + sl * (1 - t0) * 1.5) + gap), mid + s * wide(t0 + sl * .4))
            q = np.array([58, 112, 58]) * g * (1.06 if s > 0 else .9); poly([a, b, c, e], q); d.line([(a[0] * S, a[1] * S), (e[0] * S, e[1] * S)], fill=(92, 142, 84, 255), width=S)
    for i in range(60): w = 13 * (1 - i / 60) + 3; a = x0 + 4 + (L - 20) * i / 60; b = x0 + 4 + (L - 20) * (i + 1) / 60; poly([(a, mid - w / 2), (b, mid - w / 2), (b, mid + w / 2), (a, mid + w / 2)], (150, 176, 118))
frond(0, 640, 1); frond(640, 640, 2); broad(0, 1664, 1020, 384, 5); broad(1028, 1664, 1020, 384, 8)
sheet = sheet.resize((2048, 2048), Image.LANCZOS)
fern = Image.open(sys.argv[1] + '/fern_02/textures/fern_02_diff_1k_cut.png').convert('RGBA'); F = np.asarray(fern).copy()
for i, (x0, x1, y0, y1) in enumerate(((85, 235, 95, 890), (335, 440, 25, 790), (485, 660, 30, 500), (520, 625, 505, 960))):
    c = Image.fromarray(F[y0:y1, x0:x1]).rotate(-90, expand=True).resize((1012, 184), Image.LANCZOS); sheet.paste(c, (6 + 1024 * (i % 2), 1284 + 192 * (i // 2)))
im = np.asarray(sheet).astype(np.float32); a = im[..., 3:] / 255; rgb = im[..., :3]  # leaf colour runs on into the empty parts, so far leaves get no dark fringe
lv = []; A, B = rgb * a, a
while A.shape[0] > 4: lv.append((A, B)); A = A.reshape(A.shape[0] // 2, 2, -1, 2, 3).mean((1, 3)); B = B.reshape(B.shape[0] // 2, 2, -1, 2, 1).mean((1, 3))
f = A / np.maximum(B, 1e-4)
for A, B in reversed(lv): f = f.repeat(2, 0).repeat(2, 1); k = np.clip(B * 4, 0, 1); f = A / np.maximum(B, 1e-4) * k + f * (1 - k)
Image.fromarray(np.dstack([np.clip(f, 0, 255), im[..., 3]]).astype(np.uint8)).save('assets/jungle/leaves.webp', quality=84, alpha_quality=85, method=6)
Image.open(sys.argv[2]).convert('RGB').resize((512, 512), Image.LANCZOS).save('assets/jungle/palm-bark.webp', quality=82, method=6)
