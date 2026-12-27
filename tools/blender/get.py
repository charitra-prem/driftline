"""Fetch models from Poly Haven (all CC0): python tools/blender/get.py <folder> <id>:1k ...
Needs pillow. Where a leaf picture comes without its cut-out shape, the separate alpha picture is added to it."""
import json,sys,os,urllib.request,concurrent.futures as cf
from PIL import Image
OUT=sys.argv[1]
def g(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=300).read()
def one(a):
    i,res=a.split(':'); d=json.loads(g(f'https://api.polyhaven.com/files/{i}'))['gltf']; res=res if res in d else sorted(d)[0]; q=d[res]['gltf']; o=f'{OUT}/{i}'; os.makedirs(o,exist_ok=True)
    fs=[(q['url'],i+'.gltf')]+[(v['url'],k) for k,v in q['include'].items()]; r=[]
    for u,n in fs:
        assert '..' not in n and not n.startswith('/'); p=f'{o}/{n}'; os.makedirs(os.path.dirname(p),exist_ok=True)
        if not os.path.exists(p): open(p,'wb').write(g(u))
        r.append((n,os.path.getsize(p)))
    j=json.load(open(f'{o}/{i}.gltf'))
    for im in j['images']:
        if im['name'].endswith('_alpha') and im['uri'].endswith('.jpg'):
            al=json.loads(g(f'https://api.polyhaven.com/files/{i}'))['Alpha'][res]; a=al.get('png') or al.get('jpg'); f=f'{o}/alpha'; open(f,'wb').write(g(a['url'])); n=im['uri'][:-4]+'_cut.png'; c=Image.open(f'{o}/'+im['uri']).convert('RGB'); m=Image.open(f); m=(m.point(lambda v:v/257).convert('L') if m.mode.startswith('I') else m.convert('L')).resize(c.size); c.putalpha(m); c.save(f'{o}/{n}'); im['uri']=n; im['mimeType']='image/png'
    json.dump(j,open(f'{o}/{i}.gltf','w')); A=j['accessors']
    s=[i,res,str(sum(x[1] for x in r)>>20)+'MB']
    for n in j['nodes']:
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']: a=A[p['attributes']['POSITION']]; s.append(f"  {n['name']} t={[round(x,1) for x in n.get('translation',[0,0,0])]} mat={j['materials'][p['material']]['name']} tris={A[p['indices']]['count']//3} min={[round(x,1) for x in a['min']]} max={[round(x,1) for x in a['max']]}")
    return '\n'.join(s)
with cf.ThreadPoolExecutor(6) as ex:
    for f in [ex.submit(one,a) for a in sys.argv[2:]]:
        try: print(f.result())
        except Exception as e: print('ERR',repr(e))
