"""Pack downloaded surfaces and a sky picture for the game.
  python ground.py surfaces <out> <name=diff.jpg,normal.jpg,rough.jpg> ...    -> <name>.webp (colour), <name>-n.webp (normal x, normal y, roughness)
  python ground.py sky <in.hdr> <out.webp> <wanted sun height in degrees>     -> the upper half of the sky, 4096 x 1024
The sky is stored as c = (L*k)/(1 + L*k), which the game turns back into real brightness for reflections. The sun's height is moved by stretching the picture. Reading .hdr files needs opencv-python-headless."""
import sys, os, numpy as np
from PIL import Image
if sys.argv[1] == 'surfaces':
    out = sys.argv[2]
    for a in sys.argv[3:]:
        n, f = a.split('='); d, nr, ro = f.split(','); op = lambda p: Image.open(p).convert('RGB').resize((1024, 1024), Image.LANCZOS)
        op(d).save(f'{out}/{n}.webp', quality=82, method=6); x = np.asarray(op(nr)).copy(); x[..., 2] = np.asarray(op(ro))[..., 0]; Image.fromarray(x).save(f'{out}/{n}-n.webp', quality=86, method=6)
        print(n, np.asarray(op(d)).mean((0, 1)).round())
else:
    import cv2; src, out, want = sys.argv[2], sys.argv[3], float(sys.argv[4])
    a = cv2.imread(src, cv2.IMREAD_UNCHANGED)[::-1, :, ::-1]; h, w = a.shape[:2]; a = a[h // 2:].astype(np.float32)   # row 0 is the horizon
    L = a.sum(2); y, x = np.unravel_index(L.argmax(), L.shape); sun = (y + .5) / len(a) * 90; k = .5 / np.median(L / 3) if len(sys.argv) < 6 else .5 / np.median(L / 3) * float(sys.argv[5])
    e = (np.arange(1024) + .5) / 1024 * 90; s = np.interp(e, [0, want, 90], [0, sun, 90]) * .5 + np.interp(e, [0, want * .9, want * 1.1, 90], [0, sun * .9, sun * 1.1, 90]) * .5   # pull the sun down to where it is wanted
    r = np.clip(s / 90 * len(a) - .5, 0, len(a) - 1); i = np.floor(r).astype(int); j = np.minimum(i + 1, len(a) - 1); f = (r - i)[:, None, None]; b = a[i] * (1 - f) + a[j] * f; b *= k; c = b / (1 + b)
    if b.shape[1] != 4096: c = np.asarray(Image.fromarray((c * 255).astype(np.uint8)).resize((4096, 1024)), float) / 255
    Image.fromarray((np.clip(c[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(out, quality=88, method=6); print('sun was at', round(sun, 1), 'sun column', round((x + .5) / w, 5), 'k', k, 'horizon', b[:30].mean((0, 1)), 'mean', b.mean((0, 1)), 'zenith', b[-60:].mean((0, 1)))
