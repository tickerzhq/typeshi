"""The objects of tock and Labs: one carved thing per page, rendered with Blender's Cycles.
The marks cut into them are the language's own eight strokes (site/src/lib/marks.ts), pressed as height, never drawn on top."""
import math, sys, numpy as np, bpy
from PIL import Image, ImageDraw, ImageFilter

T = math.pi
STROKES = [(-.62, .02, .60, -T/2, 0), (.02, .74, .56, 0, 0), (.62, .02, .60, -T/2, 0), (.02, -.74, .56, 0, 0),
           (.04, .20, .38, -T/5, 0), (-.02, -.26, .38, T+T/5, 0), (.86, .80, .17, .2, 1), (-.86, -.80, .17, .2, 1)]
WEDGE = [(-.86, 0), (-1, .34), (-.45, .17), (1, .05), (1, -.05), (-.45, -.17), (-1, -.34)]
ROUND = [(.62*math.cos(i*T/8), .62*math.sin(i*T/8)) for i in range(16)]
ANSWERS = ["⠘⠯", "⠝⢾", "⣩⣌", "⡐⢈", "⡠⠘⠯", "⢾⣩⣌", "⠝⡠⢈", "⣩⠸⡊", "⡐⣩⠸⡊", "⠘⡊⡐⠯", "⢾⣩⣌⠘", "⣌⡊⡠⠘⠯"]
CELLS = [ord(g) - 0x2800 for a in ANSWERS for g in a]

def stamp(d, cx, cy, s, bits, fill=255):
    for i, (x, y, r, a, rnd) in enumerate(STROKES):
        if bits >> i & 1:
            pts = [(cx + s*(x + r*(u*math.cos(a) - v*math.sin(a))), cy - s*(y + r*(u*math.sin(a) + v*math.cos(a)))) for u, v in (ROUND if rnd else WEDGE)]
            d.polygon(pts, fill=fill)

def pressed(w, h, marks, soft=.004):
    """A height map: 0 untouched, 1 deepest. A pressed wedge is a valley, so its depth follows the distance from its edge."""
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    im = Image.new("L", (w, h)); d = ImageDraw.Draw(im)
    size = 1
    for x, y, s, bits in marks:
        stamp(d, x*w, y*h, s*w, bits); size = max(size, s*w)
    dist = distance_transform_edt(np.asarray(im) > 127)
    k = np.clip(dist/(size*.13), 0, 1)
    return gaussian_filter(k, soft*size*2+.8).astype(np.float32)

def picture(name, a):
    h, w = a.shape
    img = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True)
    px = np.ones((h, w, 4), np.float32); px[..., :3] = a[::-1, :, None]
    img.pixels.foreach_set(px.ravel()); img.pack(); return img

def reset(w, h, samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"
    s.cycles.samples = samples; s.render.threads_mode = "FIXED"; s.render.threads = int(__import__("os").environ.get("THREADS", 4)); s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .06
    s.cycles.max_bounces = 3; s.render.resolution_x, s.render.resolution_y = w, h
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    s.world = bpy.data.worlds.new("w"); return s

def ground(scene, color, strength=1):
    n = scene.world; n.use_nodes = True; b = n.node_tree.nodes["Background"]; b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = strength

def lamp(loc, target, power, size, color=(1, 1, 1)):
    l = bpy.data.lights.new("l", "AREA"); l.energy = power; l.size = size; l.color = color
    o = bpy.data.objects.new("l", l); bpy.context.collection.objects.link(o); o.location = loc; aim(o, target); return o

def aim(o, target):
    from mathutils import Vector
    o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat("-Z", "Y").to_euler()

def camera(loc, target, lens=70, fstop=None):
    c = bpy.data.cameras.new("c"); c.lens = lens; o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    o.location = loc; aim(o, target); bpy.context.scene.camera = o
    if fstop:
        from mathutils import Vector
        c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(target)-Vector(loc)).length
    return o

STONES = {  # ground colour, vein colour, roughness, how much light passes through
    "bone": ((.62, .50, .35), (.24, .15, .08), .42, .12), "clay": ((.33, .145, .07), (.13, .05, .025), .72, .02),
    "basalt": ((.028, .027, .027), (.10, .095, .09), .5, 0), "chalk": ((.72, .69, .63), (.42, .37, .30), .8, .05),
    "copper": ((.10, .26, .21), (.32, .12, .05), .55, 0)}

def stone(kind, height=None, depth=.05, scale=1.0, uv=True, stain=.8):
    base, vein, rough, through = STONES[kind]
    m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links
    p = N["Principled BSDF"]; p.inputs["Roughness"].default_value = rough
    p.inputs["Subsurface Weight"].default_value = through; p.inputs["Subsurface Radius"].default_value = (.12, .06, .03); p.inputs["Subsurface Scale"].default_value = .3
    co = N.new("ShaderNodeTexCoord")
    def noise(s, d, r=.6):
        n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = s*scale; n.inputs["Detail"].default_value = d; n.inputs["Roughness"].default_value = r; L.new(co.outputs["Object"], n.inputs["Vector"]); return n.outputs["Fac"]
    def math_(op, a, b):
        n = N.new("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def mix(f, a, b):
        n = N.new("ShaderNodeMix"); n.data_type = "RGBA"
        if isinstance(f, (int, float)): n.inputs[0].default_value = f
        else: L.new(f, n.inputs[0])
        for i, v in ((6, a), (7, b)):
            if isinstance(v, tuple): n.inputs[i].default_value = (*v, 1)
            else: L.new(v, n.inputs[i])
        return n.outputs[2]
    big, mid, fine = noise(1.6, 6), noise(9, 8, .7), noise(70, 5, .7)
    ramp = N.new("ShaderNodeMapRange"); ramp.inputs[1].default_value = .42; ramp.inputs[2].default_value = .72; L.new(big, ramp.inputs[0])
    speck = N.new("ShaderNodeMapRange"); speck.inputs[1].default_value = .55; speck.inputs[2].default_value = .75; L.new(mid, speck.inputs[0])
    col = mix(math_("MULTIPLY", ramp.outputs[0], .45), base, vein); col = mix(math_("MULTIPLY", speck.outputs[0], .35), col, vein)
    bumpy = math_("ADD", math_("MULTIPLY", mid, .5), math_("MULTIPLY", fine, .18))
    b = N.new("ShaderNodeBump"); b.inputs["Strength"].default_value = .55; b.inputs["Distance"].default_value = .03; L.new(bumpy, b.inputs["Height"])
    L.new(b.outputs[0], p.inputs["Normal"])
    if height is not None:
        tex = N.new("ShaderNodeTexImage"); tex.image = height; tex.interpolation = "Cubic"; tex.extension = "EXTEND"
        if uv: L.new(co.outputs["UV"], tex.inputs["Vector"])
        dark = tuple(c*.32 for c in vein) if kind != "basalt" else (.55, .42, .26)
        col = mix(math_("MULTIPLY", tex.outputs[0], stain), col, dark)
        d = N.new("ShaderNodeDisplacement"); d.inputs["Midlevel"].default_value = 0; d.inputs["Scale"].default_value = -depth; L.new(tex.outputs[0], d.inputs["Height"])
        L.new(d.outputs[0], N["Material Output"].inputs["Displacement"]); m.displacement_method = "BOTH"
    L.new(col, p.inputs["Base Color"]); return m

def lump(o, amount=.05, size=1.2, seed=0):
    """Nothing a hand made is a perfect solid."""
    t = bpy.data.textures.new("lump", "CLOUDS"); t.noise_scale = size; t.noise_depth = 2
    e = bpy.data.objects.new("seed", None); bpy.context.collection.objects.link(e); e.location = (seed*3.1, seed*1.7, seed)
    d = o.modifiers.new("lump", "DISPLACE"); d.texture = t; d.strength = amount; d.texture_coords = "OBJECT"; d.texture_coords_object = e; return o

def smooth(o):
    for f in o.data.polygons: f.use_smooth = True
    return o

def shoot(path, transparent=False):
    s = bpy.context.scene; s.render.film_transparent = transparent; s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"; s.render.filepath = path; bpy.ops.render.render(write_still=True)
