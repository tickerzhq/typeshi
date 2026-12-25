"""python objects.py <name|all> <out folder> [size] [samples]. One object per page. docs: brand/objects/README.md"""
import sys, os, random; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from mathutils import noise as mnoise, Vector

def add(o, mat): smooth(o); o.data.materials.append(mat); return o
def key(power=420, side=-1, cool=130):
    lamp((side*3.4, -2.4, 3.4), (0, 0, 0), power, 1.1, (1, .93, .82)); lamp((-side*3.6, 1.6, .6), (0, 0, 0), cool, 1.6, (.66, .79, 1))
def seq(n, start=0): return [CELLS[(start+i) % len(CELLS)] for i in range(n)]

def slab(w, h, d, n=300, r=.06, seed=0, rough=.02, edge=None):
    """A worn slab lying in the picture plane, face toward the camera, its face uv 0 to 1."""
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=int(n*max(1, w/h)), y_subdivisions=int(n*max(1, h/w)), size=1)
    o = bpy.context.object; import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); uv = bm.loops.layers.uv.verify()
    for v in bm.verts:
        x, y = v.co.x, v.co.y
        k = min(.5-abs(x), (.5-abs(y))*h/w)*w  # distance to the edge
        wob = 1 + rough*mnoise.noise(Vector((x*3+seed, y*3, seed)))*1.1
        z = d/2 - (r - math.sqrt(max(0, r*r-(r-min(k, r))**2))) + rough*mnoise.noise(Vector((x*w*2, y*h*2, seed+5)))
        v.co = Vector((x*w*wob, y*h*wob, z))
    rim = [e for e in bm.edges if e.is_boundary]
    g = bmesh.ops.extrude_edge_only(bm, edges=rim); vs = [e for e in g["geom"] if isinstance(e, bmesh.types.BMVert)]
    for v in vs: v.co.z = -d/2
    bm.to_mesh(o.data); bm.free(); o.rotation_euler = (T/2, 0, 0); return smooth(o)

def ball(seg=520, r=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=int(seg*.62), radius=r); return smooth(bpy.context.object)

def pebble(loc, r, kind, bits, seed, flat=.55, depth=.05, spin=0, res=700, seg=200, tilt=(0, 0)):
    """A stone with one mark on top."""
    o = ball(seg); m = o.data; uv = m.uv_layers.active.data; co = m.vertices
    for l in m.loops:  # the mark is projected from above
        p = co[l.vertex_index].co; uv[l.index].uv = (p.x*.5+.5, p.y*.5+.5) if p.z > 0 else (0, 0)
    mat = stone(kind, picture("p", pressed(res, res, [(.5, .5, .27, bits)])), depth, stain=.9); o.data.materials.append(mat)
    lump(o, .22, 1.3, seed); o.scale = (r, r*(.86+.12*math.sin(seed*2.3)), r*flat); o.location = loc; o.rotation_euler = (tilt[0], tilt[1], spin); return o

# ---------------------------------------------------------------- tock
def bulla():
    o = ball(700); marks = []; rows = 6; k = 0
    for r in range(rows):
        lat = (r-(rows-1)/2)*.40; n = int(15*math.cos(lat))
        for i in range(n): marks.append(((i+.5*(r % 2))/n, .5+lat/T, .024/max(.6, math.cos(lat)), CELLS[k % len(CELLS)])); k += 1
    o.data.materials.append(stone("bone", picture("h", pressed(4600, 2300, marks)), .06)); lump(o, .09, 1.1, 2)
    o.rotation_mode = "ZXY"; o.rotation_euler = (.16, .14, .4); key(); camera((0, -6.4, .3), (0, 0, 0), 92)

def seal():  # genesis: a carved cylinder rolls its rule out in clay
    W, H = 96, 66; row = [0]*W; row[W//2] = 1; rows = []
    for _ in range(H): rows.append(row); row = [row[(i-1) % W] ^ (row[i] | row[(i+1) % W]) for i in range(W)]
    from scipy.ndimage import zoom, gaussian_filter
    a = np.array(rows, np.float32); big = np.kron(a, np.ones((22, 22), np.float32)); big = gaussian_filter(big, 3.2)
    s = slab(2.5, 3.0, .16, 420, .05, 3, .02); s.data.materials.append(stone("clay", picture("r", big), .035, stain=.55)); s.rotation_euler = (0, 0, 0); s.location = (0, -.9, -.5)
    bpy.ops.mesh.primitive_cylinder_add(vertices=512, radius=.46, depth=2.2); c = bpy.context.object
    import bmesh; bm = bmesh.new(); bm.from_mesh(c.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1)); bm.to_mesh(c.data); bm.free()
    v = c.modifiers.new("b", "BEVEL"); v.width = .05; v.segments = 4
    # the grid that takes the height
    bpy.data.objects.remove(c); bpy.ops.mesh.primitive_grid_add(x_subdivisions=700, y_subdivisions=520, size=1); c = bpy.context.object
    for p in c.data.vertices:
        th, z = p.co.x*2*T, p.co.y; e = min(.5-abs(z), .04)/.04; rr = .52*(.9+.1*math.sqrt(max(0, 1-(1-e)**2)))
        p.co = Vector((z*2.7, rr*math.cos(th), rr*math.sin(th)))
    add(c, stone("basalt", picture("c", np.rot90(np.roll(big[:, 300:1800], 500, 0)).copy()), .03, stain=.35)); c.location = (0, .78, .06); c.rotation_euler = (.6, 0, .0)
    for x in (-1.34, 1.34):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=.468); e = add(bpy.context.object, stone("basalt")); e.scale.x = .12; e.location = (x, .78, .06)
    key(520, -1, 160); camera((0.5, -5.2, 5.4), (0, -.35, -.2), 72)

def contact():  # world: two peoples of stones meet
    random.seed(4); i = 0
    for r in range(9):
        for c in range(7):
            x = (c-3)*.62+(r % 2)*.31+random.uniform(-.06, .06); y = (r-4)*.54+random.uniform(-.06, .06)
            mine = y + .5*math.sin(x*1.7) < 0
            pebble((x, y, 0), .285+random.uniform(-.03, .03), "bone" if mine else "basalt", CELLS[(i*5+(0 if mine else 3)) % len(CELLS)], i, spin=random.uniform(-.3, .3), res=360, seg=110, depth=.05); i += 1
    key(620, -1, 200); camera((0, -2.2, 9), (0, 0, 0), 84)

def inlay():  # lab: eight places, some filled with copper
    s = slab(2.0, 2.2, .5, 420, .12, 8, .03); bits = 0b01011101
    s.data.materials.append(stone("basalt", picture("h", pressed(1800, 1980, [(.5, .5, .36, 255)])), .13, stain=.18))
    m = bpy.data.materials.new("cu"); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (.85, .36, .17, 1); p.inputs["Metallic"].default_value = 1; p.inputs["Roughness"].default_value = .28
    for i, (x, y, r, a, rnd) in enumerate(STROKES):
        if not bits >> i & 1: continue
        pts = [((x+r*.93*(u*math.cos(a)-v*math.sin(a)))*.72, (y+r*.93*(u*math.sin(a)+v*math.cos(a)))*.72) for u, v in (ROUND if rnd else WEDGE)]
        me = bpy.data.meshes.new("i"); me.from_pydata([(q[0], q[1], 0) for q in pts], [], [list(range(len(pts)))][::1]); o = bpy.data.objects.new("i", me); bpy.context.collection.objects.link(o)
        so = o.modifiers.new("s", "SOLIDIFY"); so.thickness = .1; so.offset = 0; b = o.modifiers.new("b", "BEVEL"); b.width = .018; b.segments = 3
        o.data.materials.append(m); o.location = (0, -.23, 0); o.rotation_euler = (T/2, 0, 0)
    for o in bpy.context.scene.objects:
        pass
    piv = bpy.data.objects.new("piv", None); bpy.context.collection.objects.link(piv)
    for o in list(bpy.context.scene.objects):
        if o != piv: o.parent = piv
    piv.rotation_euler = (-.22, .06, .42); key(520, -1, 260); lamp((0, -5, 4), (0, 0, 0), 60, 4); camera((0, -6.6, 0), (0, 0, 0), 84)

def tally():  # live: one bone split in two, so only the right halves agree
    from scipy.ndimage import gaussian_filter
    notch = pressed(700, 2800, [(.5, .055+i*.0985, .30, b) for i, b in enumerate(seq(10, 5))])
    for k, side in enumerate((-1, 1)):
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=240, y_subdivisions=900, size=1); o = bpy.context.object; uv = o.data.uv_layers.active.data
        for l in o.data.loops:
            p = o.data.vertices[l.vertex_index].co; uv[l.index].uv = (.5+side*(.0+(p.x+.5)*.5), p.y+.5)
        for v in o.data.vertices:
            u, y = v.co.x+.5, v.co.y; th = u*T*.5; e = max(0, 1-((abs(y)-.44)/.06 if abs(y) > .44 else 0)**2)**.5
            v.co = Vector((side*(.52*math.sin(th)*e), y*4.3, .36*math.cos(th)*e*(1+.0*y)))
        s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = .34; s.offset = -1 if side > 0 else 1
        add(o, stone("bone" if side < 0 else "clay", picture("n", notch), .05)); o.rotation_euler = (T/2, 0, 0)
        bend = .10*side; o.location = (side*.17, -.0, side*.16); o.rotation_euler = (T/2, side*.045, 0)
    piv = bpy.data.objects.new("piv", None); bpy.context.collection.objects.link(piv)
    for o in list(bpy.context.scene.objects):
        if o != piv: o.parent = piv
    piv.rotation_euler = (0, .5, .1); key(480, -1, 170); camera((0, -7.6, 0), (0, 0, 0), 80)

def halves(kind, w, h, d, pic, depth, gap, crack):
    """A slab broken along a jagged line; two pieces that still fit."""
    for side in (-1, 1):
        n = 460; bpy.ops.mesh.primitive_grid_add(x_subdivisions=n, y_subdivisions=int(n*h/w), size=1); o = bpy.context.object
        import bmesh; bm = bmesh.new(); bm.from_mesh(o.data)
        kill = [f for f in bm.faces if (f.calc_center_median().y - crack(f.calc_center_median().x))*side < 0]; bmesh.ops.delete(bm, geom=kill, context="FACES")
        for v in bm.verts:
            x, y = v.co.x, v.co.y; k = min((.5-abs(x))*w, (.5-abs(y))*h); r = .1
            z = d/2-(r-math.sqrt(max(0, r*r-(r-min(k, r))**2)))+.02*mnoise.noise(Vector((x*5, y*5, 1)))
            j = 1+.05*mnoise.noise(Vector((x*2.5, y*2.5, 9))); v.co = Vector((x*w*j, y*h*j, z))
        g = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary])
        for v in [e for e in g["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.z = -d/2+.05*mnoise.noise(v.co*4)
        bm.to_mesh(o.data); bm.free(); add(o, stone(kind, pic, depth)); o.rotation_euler = (T/2, side*gap*.45, 0); o.location = (side*gap*.25, side*-.05, side*gap)

def broken():  # exploits
    pic = picture("h", pressed(1900, 2400, [(.17+c*.22, .13+r*.185, .095, CELLS[(r*4+c) % len(CELLS)]) for r in range(5) for c in range(4)]))
    halves("clay", 2.1, 2.65, .34, pic, .06, .13, lambda x: .02+.12*math.sin(x*4+1)+.05*math.sin(x*17)+.03*math.sin(x*41)); key(520, -1, 220)
    for o in bpy.context.scene.objects:
        if o.type == "MESH": o.rotation_euler.z = .22
    camera((0, -6.8, .5), (0, 0, 0), 78)

def coin():  # history
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=720, y_subdivisions=240, size=1); o = bpy.context.object; uv = o.data.uv_layers.active.data; tmp = {}
    R = 1.2
    for v in o.data.vertices:
        th, q = v.co.x*2*T, v.co.y+.5; r = R*min(1, q/.92)
        z = .1+.045*math.exp(-((r/R-.95)/.035)**2)+.012*mnoise.noise(Vector((r*math.cos(th)*3, r*math.sin(th)*3, 0)))
        if q > .92: z = .1-(q-.92)/.08*.2+.0; r = R*(1+.006*math.sin(th*5)+.004*math.sin(th*13)+.02*math.sin((q-.92)/.08*T))
        v.co = Vector((r*math.cos(th), r*math.sin(th), z)); tmp[v.index] = (v.co.x/2.5+.5, v.co.y/2.5+.5)
    for l in o.data.loops: uv[l.index].uv = tmp[l.vertex_index]
    im = [(.5, .5, .15, 0b01110111)]+[(.5+.33*math.cos(i*T/8), .5+.33*math.sin(i*T/8), .05, b) for i, b in enumerate(seq(16, 2))]
    m = stone("copper", picture("h", pressed(2200, 2200, im)), .05, stain=.7); p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Metallic"].default_value = .55; p.inputs["Roughness"].default_value = .5
    add(o, m); lump(o, .03, 1.1, 4); o.rotation_euler = (T/2-.35, 0, .5); key(560, -1, 260); camera((0, -6.4, 0), (0, 0, 0), 80)

def stamp_seal():  # opinions: the heavy stamp that says no
    prof = [(0, 1.45), (.20, 1.43), (.32, 1.33), (.36, 1.18), (.30, 1.02), (.20, .88), (.17, .70), (.20, .45), (.32, .15), (.55, -.15), (.80, -.42), (.92, -.62), (.95, -.80), (.95, -1.02), (.90, -1.10), (0, -1.10)]
    from scipy.interpolate import PchipInterpolator
    t = np.linspace(0, 1, len(prof)); P = np.array(prof); q = np.linspace(0, 1, 420); xs, zs = PchipInterpolator(t, P[:, 0])(q), PchipInterpolator(t, P[:, 1])(q)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=600, y_subdivisions=419, size=1); o = bpy.context.object
    for v in o.data.vertices:
        i = min(419, max(0, round((.5-v.co.y)*419))); th = v.co.x*2*T; v.co = Vector((xs[i]*math.cos(th), xs[i]*math.sin(th), zs[i]))
    marks = [((i+.5)/11, .70, .042, b) for i, b in enumerate(seq(11, 9))]
    add(o, stone("basalt", picture("h", pressed(4200, 3000, marks)), .045, stain=.6)); lump(o, .03, .6, 3); o.rotation_euler = (.12, -.16, .3)
    key(900, -1, 700); camera((0, -7.2, 1.2), (0, 0, .12), 74)

def tray():  # keywords: a type case of small tablets
    random.seed(2); pic = {}
    for r in range(8):
        for c in range(6):
            s = slab(.5, .5, .16, 90, .05, r*7+c, .02); b = CELLS[(r*6+c) % len(CELLS)]; kind = random.choice(("bone", "bone", "clay", "basalt", "bone", "copper"))
            s.data.materials.append(stone(kind, picture("k", pressed(300, 300, [(.5, .5, .30, b)])), .03)); s.rotation_euler = (random.uniform(-.04, .04), random.uniform(-.04, .04), random.uniform(-.05, .05)); s.location = ((c-2.5)*.6, (r-3.5)*.6, random.uniform(-.03, .03))
    key(620, -1, 200); camera((0, -2.6, 9), (0, 0, 0), 80)

def arch():  # built: stones that only stand together
    n = 9
    for i in range(n):
        a0, a1 = T*i/n+.012, T*(i+1)/n-.012; bpy.ops.mesh.primitive_grid_add(x_subdivisions=130, y_subdivisions=130, size=1); o = bpy.context.object
        import bmesh; bm = bmesh.new(); bm.from_mesh(o.data)
        for v in bm.verts:
            u, w = v.co.x+.5, v.co.y+.5; e = min(u, 1-u, w, 1-w); z = .3-.05*(1-math.sqrt(max(0, 1-(1-min(e, .08)/.08)**2))); th = T-(a0+(a1-a0)*u); r = .86+.62*w+(.10 if i == 4 else 0)*w
            v.co = Vector((r*math.cos(th), -z+.012*mnoise.noise(Vector((u*2, w*2, i))), r*math.sin(th)-.55))
        g = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary])
        for v in [e for e in g["geom"] if isinstance(e, bmesh.types.BMVert)]: v.co.y = .3
        bm.to_mesh(o.data); bm.free(); add(o, stone("clay" if i == 4 else "bone", picture("k", pressed(420, 480, [(.5, .5, .24, CELLS[(i*3+1) % len(CELLS)])])), .05))
    for x in (-1, 1):
        for j in range(2):
            s = slab(.62, .5, .6, 100, .05, j+x*3, .02); s.data.materials.append(stone("bone", picture("k", pressed(420, 340, [(.5, .5, .24, CELLS[(j*2+int(x)+6) % len(CELLS)])])), .05)); s.location = (x*1.17, 0, -.82-j*.53)
    piv = bpy.data.objects.new("piv", None); bpy.context.collection.objects.link(piv)
    for o in list(bpy.context.scene.objects):
        if o != piv: o.parent = piv
    piv.rotation_euler = (0, 0, .42); piv.location.z = .2; key(560, -1, 200); camera((0, -7.6, .9), (0, 0, 0), 78)

def menhir(x, y, h, w, kind, start, seed):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; b = o.modifiers.new("b", "BEVEL"); b.width = .16; b.segments = 6
    for m in [o]:
        bpy.context.view_layer.objects.active = m; bpy.ops.object.modifier_apply(modifier="b")
    s = o.modifiers.new("s", "SUBSURF"); s.subdivision_type = "SIMPLE"; s.levels = s.render_levels = 4; bpy.ops.object.modifier_apply(modifier="s")
    for v in o.data.vertices: v.co.x *= 1-.28*(v.co.z+.5); v.co.y *= 1-.25*(v.co.z+.5)
    uv = o.data.uv_layers.active.data
    for l in o.data.loops:
        p = o.data.vertices[l.vertex_index].co; nr = o.data.vertices[l.vertex_index].normal; uv[l.index].uv = (p.x+.5, p.z+.5) if nr.y < -.35 else (0, 0)
    n = 5; add(o, stone(kind, picture("k", pressed(500, int(500*h/w), [(.5, .17+i*.165, .22, q) for i, q in enumerate(seq(n, start))])), .05)); lump(o, .16, .9, seed); o.scale = (w, w*.55, h); o.location = (x, y, h/2); return o

def horizon():  # roadmap: five standing stones, five years to forty
    for i, (x, y, h) in enumerate([(-.95, 0, 2.5), (.75, 1.8, 2.5), (-.55, 4.2, 2.5), (.95, 7.4, 2.5), (.05, 12, 2.5)]): menhir(x, y, h, 1.0, "bone", i*5, i).rotation_euler = (0, 0, (-1)**i*.22)
    bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(stone("basalt"))
    lamp((-5, -1.5, 4), (0, 2, 1), 900, 1.2, (1, .9, .76)); lamp((5, 9, 5), (0, 8, 1), 700, 2, (.66, .79, 1)); camera((0, -5.6, 1.15), (0, 2, 1.38), 56)

def pillars(vals=(98.28, .35, 20.47, 98.28)):  # scoreboard: partners, strangers, four random examples, four chosen ones
    for i, v in enumerate(vals):
        h = max(.05, 3.0*v/100); w = .66; n = int(h/w); pic = picture("k", pressed(420, max(60, int(420*h/w)), [(.5, (j+.5)/n, .28, CELLS[(i*4+j) % len(CELLS)]) for j in range(n)])) if n else None
        s = slab(w, h, .56, 170, .05 if n else .012, i, .015); s.data.materials.append(stone("clay" if i in (1, 2) else "bone", pic, .045)); s.location = ((i-1.5)*.76, 0, h/2-1.5); s.rotation_euler = (T/2, 0, .32)
    key(560, -1, 200); camera((0, -8, .9), (0, 0, 0), 80)

def joint():  # lean: two pieces cut to fit, nothing holding them but the cut
    pic = picture("h", pressed(1500, 1900, [(.28+c*.44, .15+r*.235, .15, CELLS[(r*2+c+4) % len(CELLS)]) for r in range(4) for c in range(2)]))
    def key_(x): return .13 if abs(x) < .17 else -.05
    halves("bone", 1.75, 2.2, .5, pic, .055, .17, key_); 
    for o in bpy.context.scene.objects:
        if o.type == "MESH": o.rotation_euler.y = 0; o.rotation_euler.z = -.38; o.location.x = 0
    key(520, -1, 200); camera((0, -6.6, .9), (0, 0, 0), 82)

def tiles():  # tour: one tablet a lesson, 21 of them, a sheet the page cuts up
    for i in range(21):
        c, r = i % 3, i//3; s = slab(.94, .94, .3, 180, .07, i, .02); b = CELLS[(i*3+1) % len(CELLS)]
        s.data.materials.append(stone(("bone", "clay", "basalt")[(c+r) % 3], picture("k", pressed(520, 520, [(.5, .5, .33, b)])), .06)); s.rotation_euler = (0, 0, 0); s.location = (c-1, 3-r, 0)
    lamp((-3.6, 5, 5), (0, 0, 0), 1500, 1.4, (1, .93, .82)); lamp((4, -4, 4), (0, 0, 0), 420, 2, (.66, .79, 1)); c = camera((0, 0, 10), (0, 0, 0), 50); c.data.type = "ORTHO"; c.data.ortho_scale = 7

def blank():  # three empty tablets the pages press live marks into: bone, clay, stone
    for i, k in enumerate(("bone", "clay", "basalt")):
        s = slab(.95, .95, .3, 220, .07, i+40, .02); s.data.materials.append(stone(k)); s.rotation_euler = (0, 0, 0); s.location = (i-1, 0, 0)
    lamp((-3.6, 5, 5), (0, 0, 0), 1300, 1.4, (1, .93, .82)); lamp((4, -4, 4), (0, 0, 0), 420, 2, (.66, .79, 1)); c = camera((0, 0, 10), (0, 0, 0), 50); c.data.type = "ORTHO"; c.data.ortho_scale = 3

# ---------------------------------------------------------------- labs, on pale ground
def daylight(): lamp((-3.6, -2.6, 5), (0, 0, 0), 420, 1.6, (1, .96, .9)); ground(bpy.context.scene, (.75, .73, .70), .55)
def catcher(z):
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, z)); bpy.context.object.is_shadow_catcher = True
def circle():  # labs home: a ring of stones that found a language alone
    kinds = ("basalt", "clay", "bone", "copper")
    for i in range(12):
        a = i*T/6+.13; pebble((1.65*math.cos(a), 1.65*math.sin(a), 0), .37, kinds[(i*7) % 4], CELLS[(i*3) % len(CELLS)], i+2, spin=a-T/2, res=520, seg=170)
    daylight(); catcher(-.2); camera((0, -3.0, 8.2), (0, -.05, 0), 74)
def line_():  # inheritance: one mark handed down, a little lost each time
    b = 0b11111111; keep = [255, 255, 0b11110111, 0b01110111, 0b01100101]; x = -1.86
    for i, r in enumerate((.56, .47, .39, .32, .26)):
        pebble((x+r, .72-i*.36, 0), r, ("basalt", "basalt", "clay", "clay", "bone")[i], keep[i], i*2+1, spin=.1*i, res=620, seg=220); x += r*2*.86
    daylight(); catcher(-.3); camera((0, -3.4, 8.4), (-.05, 0, 0), 74)
def drilled():  # proven: every byte a hole
    from scipy.ndimage import gaussian_filter
    random.seed(9); im = Image.new("L", (1800, 1800)); d = ImageDraw.Draw(im); n = 16
    for r in range(n):
        for c in range(n):
            q = random.random() < .62; x, y, k = (c+1.25)/(n+1.5)*1800, (r+1.25)/(n+1.5)*1800, 34 if q else 12; d.ellipse((x-k, y-k, x+k, y+k), fill=255)
    h = gaussian_filter(np.asarray(im, np.float32)/255, 4); s = slab(2.4, 2.4, .42, 560, .1, 5, .02); s.data.materials.append(stone("clay", picture("h", h), .14)); s.rotation_euler = (0, 0, .32); daylight(); catcher(-.21); camera((0, -4.4, 7.4), (0, 0, 0), 76)
def weights():  # quant: a set of weights
    x = -1.72
    for i, r in enumerate((.52, .40, .30, .22, .15)):
        o = pebble((x+r, 0, r*.62), r, "basalt", (119, 173, 214, 109, 238)[i], i+1, flat=.72, res=620, seg=220); x += 2*r+.1
    daylight(); catcher(.0); camera((0, -3.6, 8.4), (0, 0, .1), 74)
def tools():  # methods: the styluses
    for i, (l, r) in enumerate(((2.9, .13), (2.5, .17), (2.75, .10), (2.2, .2))):
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=160, y_subdivisions=500, size=1); o = bpy.context.object
        for v in o.data.vertices:
            th, y = v.co.x*2*T, v.co.y+.5; k = r*(1 if y > .28 else .12+.88*(y/.28)**.8)*(1 if y < .97 else math.sqrt(max(0, 1-((y-.97)/.03)**2))); sq = 1 if y > .3 else .35+.65*y/.3
            v.co = Vector((k*math.cos(th), (y-.5)*l, k*math.sin(th)*sq))
        marks = [(q, .16+.12*j, .17, CELLS[(i*3+j) % len(CELLS)]) for j in range(3) for q in (.25,)]
        add(o, stone(("bone", "basalt", "copper", "clay")[i], picture("k", pressed(500, 1600, marks)), .02)); lump(o, .02, .5, i); o.location = ((i-1.5)*.62, .06*(-1)**i, r); o.rotation_euler = (0, 0, .28+.05*(-1)**i)
    daylight(); catcher(0); camera((0, -3.2, 8.2), (0, 0, 0), 76)

PLATES = {f.__name__.strip("_"): f for f in (bulla, seal, contact, inlay, tally, broken, coin, stamp_seal, tray, arch, horizon, pillars, joint, tiles, circle, line_, drilled, weights, tools, blank)}
if __name__ == "__main__":
    names, out = sys.argv[1].split(","), sys.argv[2]; size = int(sys.argv[3]) if len(sys.argv) > 3 else 1500; samples = int(sys.argv[4]) if len(sys.argv) > 4 else 72
    for n in (PLATES if names == ["all"] else names):
        n, _, turn = n.partition("@"); h = int(size*7/3) if n == "tiles" else size  # bulla@ turns it: sixty pictures, a degree and a half apart
        s = reset(size, h, samples); ground(s, (.02, .018, .016), .5); PLATES[n]()
        if not _: shoot(f"{out}/{n}.png", n != "horizon"); print("made", n, flush=True); continue
        s.render.use_persistent_data = True; ball_ = next(o for o in s.objects if o.type == "MESH"); at = ball_.rotation_euler.z
        for i in (range(60) if not turn else [int(turn)]):
            if os.path.exists(f"{out}/{n}-{i}.png"): continue
            ball_.rotation_euler.z = at + (i-30)*T/120; shoot(f"{out}/{n}-{i}.png", True); print("made", n, i, flush=True)
