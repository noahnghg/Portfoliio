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

`wide` is for landscape screens and `tall` for upright ones. After changing `VIEW` in `room.py`, set `--horizon` and `--aspect` in `globals.css` to match. After changing `SIGHTS`, move `.sign` in the same file: the Google logo is laid over the office there. It comes from [gilbarbara/logos](https://github.com/gilbarbara/logos).
