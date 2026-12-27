# Where the pictures and shapes come from

Only put files here that are free to use without conditions (CC0) or that we made ourselves. Add a line for every new one.

| File | Source | Licence |
|---|---|---|
| `assets/ground/asphalt*` | Poly Haven, [asphalt_pit_lane](https://polyhaven.com/a/asphalt_pit_lane) | CC0 |
| `assets/ground/grass*` | Poly Haven, [forrest_ground_01](https://polyhaven.com/a/forrest_ground_01) | CC0 |
| `assets/ground/dirt*` | Poly Haven, [brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) | CC0 |
| `assets/ground/rock*` | Poly Haven, [rock_face_03](https://polyhaven.com/a/rock_face_03) | CC0 |
| `assets/ground/sand*` | Poly Haven, [coast_sand_01](https://polyhaven.com/a/coast_sand_01) | CC0 |
| `assets/sky/afternoon.webp` | Poly Haven, [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), sun lowered | CC0 |
| `assets/trees/oak*` | Poly Haven, [island_tree_02](https://polyhaven.com/a/island_tree_02), reduced with `tools/blender/tree.py` | CC0 |
| `assets/trees/ash*` | Poly Haven, [tree_small_02](https://polyhaven.com/a/tree_small_02), reduced with `tools/blender/tree.py` | CC0 |
| `assets/car/*` | our own, made by `tools/blender/car.py` | ours |

## Making them again

`python3 -m venv bl && bl/bin/pip install bpy scipy pillow scikit-image fonttools brotli` gives Blender as a Python module. Each script in `tools/blender/` says at its top how to run it. It needs no graphics card. Run only one tree at a time, because each takes several gigabytes of memory.
