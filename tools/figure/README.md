# The 3D figure

These scripts build the files in `public/figure/`. The site does not need them to run.

- `model.py` shapes the figure and both outfits, attaches them to the skeleton, and writes `raw.glb`.
- `face.py` paints the face, with eyes open and shut.
- `pack.mjs` reduces `raw.glb` and writes `public/figure/noah.glb`.

```bash
cd tools/figure
pip install numpy scipy scikit-image pillow
python model.py && python face.py
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node pack.mjs .5
```

`smash.webp` and `jab.webp` are still pictures of the same model. The poses and the opening are in `app/_components/stage/`.
