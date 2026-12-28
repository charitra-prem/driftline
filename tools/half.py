# Makes the half-size pictures that phones load (js/quality.js, js/assets.js): python3 tools/half.py
# Run it again whenever a picture in assets/ground, rocks or car changes. Sky and leaves are loaded whole by phones too; near and ultra are for ?ultra=1, and so are the half-size trees. `--check` only says which are out of date.
import hashlib, json, os, sys
from pathlib import Path
from PIL import Image
os.chdir(Path(__file__).resolve().parent.parent / 'assets'); LIST = Path('half/list.json'); old = json.loads(LIST.read_text()) if LIST.exists() else {}; new = {}; stale = []
for f in sorted(p for d in ('ground', 'rocks', 'car', 'near', 'ultra', 'ultra/props', 'trees') for p in Path(d).glob('*.webp')):
    if f.stem.endswith('-bark') or (str(f.parent) == 'ultra' and f.stem != 'sky'): continue  # small already, or not loaded by phones
    new[str(f)] = h = hashlib.sha1(f.read_bytes()).hexdigest()[:12]; out = Path('half') / f
    if old.get(str(f)) == h and out.exists(): continue
    stale.append(str(f))
    if '--check' in sys.argv: continue
    im = Image.open(f); size = (im.width // 2, im.height // 2); parts = [b.resize(size, Image.BOX) for b in im.split()]  # colour and alpha apart, so no dark rims round the leaves
    out.parent.mkdir(parents=True, exist_ok=True); Image.merge(im.mode, parts).save(out, quality=82, method=6, exact=True)
if '--check' in sys.argv: print('half-size pictures: ' + ('out of date, run python3 tools/half.py: ' + ', '.join(stale) if stale else 'up to date')); sys.exit(bool(stale))
LIST.write_text(json.dumps(new, indent=1) + '\n'); print(len(stale), 'made')
