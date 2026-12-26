# The room behind the hero

The pictures in `public/room` come from Blender. The page stacks them by distance and moves a camera through them (`app/_components/room`).

- `room.py` models the desk, the monitors, the window and Toronto outside, and renders one layer at a time.
- `gloves.py` models the laced gloves and the handwraps.
- `pack.py` writes the WebP files and `plan.json`, which says where every screen's corners are.

```bash
pip install bpy numpy scipy scikit-image pillow
mkdir -p /tmp/rm
for l in wide tall; do for p in outside wall desk; do python room.py $l $p 1240 32; done; done
python room.py wide gloves 1100 32
python pack.py
```

`wide` is for landscape screens and `tall` for upright ones. After changing `VIEW` in `room.py`, set `--horizon` and `--aspect` in `globals.css` to match. `sights.json` says where the named buildings stand; run `pack.py` after changing it, and the page lays the logos over them. The logos come from [gilbarbara/logos](https://github.com/gilbarbara/logos), and Amazon from [Simple Icons](https://github.com/simple-icons/simple-icons).
