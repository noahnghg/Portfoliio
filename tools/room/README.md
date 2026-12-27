# The room behind the hero

The pictures in `public/room` come from Blender. The page stacks them by distance and moves a camera through them (`app/_components/room`).

- `kit.py` has the shapes, materials, light and camera the rest share.
- `room.py` models the desk, everything on it and the window, and renders one layer at a time.
- `city.py` models Toronto and the offices outside.
- `gloves.py` models the laced gloves and the handwraps. The padding is one roll that curls round the knuckles into the palm, and the leather puckers along every seam.
- `pack.py` writes the WebP files and `plan.json`, which says where every screen's corners are.

```bash
pip install bpy numpy scipy scikit-image pillow
mkdir -p /tmp/rm
for l in wide tall; do for p in outside desk wall; do python room.py $l $p 1320 64; done; for p in shine panes; do python room.py $l $p 900 32; done; done
python room.py wide gloves 1100 80
python pack.py
```

`wide` is for landscape screens and `tall` for upright ones. Render `outside` first, because its light and reflections are used in the room. After changing `VIEW` in `room.py`, set `--horizon` and `--aspect` in `globals.css` to match, and the depth of the gloves in `Room.tsx`.

## How it is made to look real

- **Sizes and edges:** objects have their real sizes in metres, and `slab` rounds every edge.
- **Materials:** `surface` gives fine grain, uneven gloss, worn edges and dust. Wood, leather, glaze, cloth, glass and liquids have their own.
- **Light:** an HDR environment that ships with Blender, the city itself through the window, the desk lamp as the main light, and a soft return from the room.
- **Camera:** a 40 mm lens on wide screens and 30 mm on upright ones, focused on the monitors. `pack.py` adds a little glow and a trace of barrel distortion, and the page adds the grain.
- **Reflections:** `shine` is what the screens mirror and `panes` what the window does. The page lays them over the live screens and the view.

Look at the models from other sides before a full render, to catch anything that floats or clips:

```bash
for a in hero close left right seam; do python room.py wide angle:$a 640 48; done
for a in left right below close; do python room.py wide gloves:$a 640 24; done
```

`sights.json` says where the named buildings stand. `logos` and `screens` hold the pictures put on the signs and the monitors. The logos come from [gilbarbara/logos](https://github.com/gilbarbara/logos), and Amazon from [Simple Icons](https://github.com/simple-icons/simple-icons). They are trademarks of their companies.
