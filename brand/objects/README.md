# The objects

One carved thing per page of tock and Labs, drawn by code so every mark cut into them is one of the language's own
(`site/src/lib/marks.ts`). `kit.py` is the stone, the light and the chisel; `objects.py` has one function per object;
`pack.py` writes the AVIF files the sites serve. `site/DESIGN.md` says which page has which and why.

```sh
uv venv --python 3.13 v && uv pip install --python v/bin/python bpy==5.3.1 pillow numpy scipy
v/bin/python objects.py seal,tally out 1200 32     # names, folder, size in pixels, samples
v/bin/python objects.py bulla@ out 720 16          # the ball, turned: sixty pictures, a degree and a half apart
v/bin/python pack.py out ../../site/public/objects
```

About two minutes an object on four cores. Blender's Cycles, no GPU needed. Blender is GPL; the pictures it makes are ours.
