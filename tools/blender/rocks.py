"""Three scanned boulders, thinned out, on one picture: python tools/blender/rocks.py <folder with the Poly Haven models> assets/rocks
Models: namaqualand_boulder_02, _03, _04 (tools/blender/get.py fetches them). Writes rocks.webp and rocks.json (metres, y up; a near and a far shape each)."""
import bpy, sys, json, os
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
IDS = ['namaqualand_boulder_02', 'namaqualand_boulder_03', 'namaqualand_boulder_04']
sheet = Image.new('RGB', (1024, 1024)); rocks = []
for k, i in enumerate(IDS):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{src}/{i}/{i}.gltf')
    ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH'); bpy.context.view_layer.objects.active = ob; x, y = k % 2, k // 2
    im = next(n.image for n in ob.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'diff' in n.image.filepath); sheet.paste(Image.open(bpy.path.abspath(im.filepath)).convert('RGB').resize((512, 512), Image.LANCZOS), (x * 512, y * 512))
    md = ob.modifiers.new('d', 'DECIMATE'); lods = []
    for tris in (420, 90):
        md.ratio = tris / len(ob.data.polygons); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); N = me.corner_normals; uv = me.uv_layers[0].data; key, P, Nn, T, I = {}, [], [], [], []
        for t in me.loop_triangles:
            for l, v in zip(t.loops, t.vertices):
                c, n, u = me.vertices[v].co, N[l].vector, uv[l].uv; q = (v, round(n[0], 1), round(n[1], 1), round(n[2], 1), round(u[0], 3), round(u[1], 3))
                if q not in key: key[q] = len(P) // 3; P += [round(c[0], 3), round(c[2], 3), round(-c[1], 3)]; Nn += [round(n[0], 2), round(n[2], 2), round(-n[1], 2)]; T += [round((x + min(max(u[0], .004), .996)) / 2, 4), round((1 - y + min(max(u[1], .004), .996)) / 2, 4)]
                I.append(key[q])
        lods.append({'p': P, 'n': Nn, 'uv': T, 'i': I}); print(i, len(I) // 3, 'triangles')
    rocks.append(lods)
sheet.save(f'{out}/rocks.webp', quality=84, method=6); json.dump(rocks, open(f'{out}/rocks.json', 'w'), separators=(',', ':'))
