"""A pair of laced boxing gloves and two handwraps on a hook. The padding, thumb and cuff are distance fields, meshed once; the seams are traced on them, and the leather puckers along each seam."""
import bpy, numpy as np
from mathutils import Vector, Matrix, noise
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from kit import *

# Glove space: z up the wrist, the knuckles below, y out of the back of the hand, x towards the thumb. One unit is 11 cm.
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cap(q, a, b, ra, rb, flat=1):
    a, b = np.array(a, float), np.array(b, float); ab = b - a; t = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1); d = q - a - t[..., None] * ab
    return np.sqrt((d[..., 0] / flat) ** 2 + d[..., 1] ** 2 + d[..., 2] ** 2) - (ra + (rb - ra) * t)
def through(rows, n): rows = np.array(rows, float); return CubicSpline(np.linspace(0, 1, len(rows)), rows)(np.linspace(0, 1, n))

# The padding is one thick roll: from the wrist over the back of the hand, round the knuckles, and curled in to the palm. y, z, half its thickness, half its width
PAD = through([(.07, .20, .25, .41), (.15, -.12, .33, .49), (.19, -.46, .385, .575), (.13, -.80, .40, .625), (-.10, -1.01, .37, .625), (-.36, -.95, .31, .585), (-.47, -.70, .225, .50)], 56)
THUMB = through([(.26, -.08, .10, .17), (.52, -.17, -.18, .215), (.665, -.30, -.52, .235), (.56, -.45, -.88, .20)], 26)
END, WRIST = 1.18, .20

def pad(q):
    x, y, z = (np.abs(q[..., 0]), q[..., 1], q[..., 2]); best = np.full(x.shape, 1e9); size = np.full(x.shape, .3)
    for cy, cz, r, w in PAD:
        f = ((x / w) ** 2.7 + (((y - cy) ** 2 + (z - cz) ** 2) / (r * r)) ** 1.35) ** (1 / 2.7); near = f < best; best = np.where(near, f, best); size = np.where(near, r, size)
    return (best - 1) * size
def palm(q): return cap(q, (0, -.05, -.45), (0, -.01, .40), .33, .35, 1.22)
def hand(q): return smin(pad(q), palm(q), .07)
def thumb(q):
    d = np.full(q.shape[:-1], 1e9)
    for x, y, z, r in THUMB: d = np.minimum(d, np.sqrt((q[..., 0] - x) ** 2 + (q[..., 1] - y) ** 2 + (q[..., 2] - z) ** 2) - r)
    return d
def across(z): return .435 + .075 * np.clip((z - WRIST) / (END - WRIST), 0, 1) ** 1.4
def tube_(q): return (np.sqrt((q[..., 0] / across(q[..., 2])) ** 2 + (q[..., 1] / (across(q[..., 2]) * .80)) ** 2) - 1) * .40
def cuff(q):
    """The long wrist, a little out of round, with the stitched facing the laces go through and the opening between."""
    x, y, z = q[..., 0], q[..., 1], q[..., 2]; r = tube_(q) + .012 * np.sin(z * 5 + 1.2 * np.sin(x * 3)) * np.clip((z - .3) * 2, 0, 1)
    r = r - .016 * (np.clip((.25 - np.abs(x)) / .02, 0, 1) * (y < 0) * np.clip((z - .33) / .03, 0, 1)); d = smax(r, np.abs(z - (END + .1) / 2) - (END - .1) / 2, .04)
    return smax(d, -smax(smax(np.abs(x) - .05 - .035 * np.clip(z - .4, 0, 1), y + .10, .02), .40 - z, .02), .025)
def shell(q): return smin(smin(hand(q), thumb(q), .025), cuff(q), .022)

def trace(f, at, way, far=1.3):
    """Where rays from inside, along `way`, leave the shape for good."""
    at, way = np.atleast_2d(at).astype(float), np.atleast_2d(way).astype(float); way = way / np.linalg.norm(way, axis=1, keepdims=True); t = np.linspace(far, 0, 500); d = f(at[:, None] + t[None, :, None] * way[:, None]); i = np.maximum((d < 0).argmax(1), 1); k = np.arange(len(at)); a, b = d[k, i - 1], d[k, i]
    return at + (t[i] + (t[i - 1] - t[i]) * (-b / np.maximum(a - b, 1e-9)))[:, None] * way
def normal(f, p, e=.012): g = np.stack([f(p + np.eye(3)[i] * e) - f(p - np.eye(3)[i] * e) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
def even(p, step):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, s[-1], max(2, int(s[-1] / step))); return np.stack([np.interp(t, s, p[:, i]) for i in range(3)], 1)

def seams():
    """Where the panels are sewn together: both edges of the back panel, across the end of the curl, along the thumb, and round the wrist."""
    out = {}; c = PAD; d = np.gradient(c[:, :2], axis=0); side = np.stack([d[:, 1], -d[:, 0]], 1); side /= np.linalg.norm(side, axis=1, keepdims=True); side *= -1 if side[10, 0] < 0 else 1; k = np.arange(2, 56)
    for name, s in (('left', -1), ('right', 1)):
        at = np.stack([0 * k, c[k, 0], c[k, 1]], 1); w = np.radians(56 + 10 * np.sin(k / 56 * np.pi)); way = np.stack([s * np.sin(w) * c[k, 3], np.cos(w) * side[k, 0] * c[k, 2], np.cos(w) * side[k, 1] * c[k, 2]], 1); out[name] = trace(pad, at, way)
    t = THUMB[3:, :3]; dt = np.gradient(t, axis=0); way = np.cross(dt, (-.45, 1, .1)); way *= np.sign(way[:, :1]); out['thumb'] = trace(thumb, t, way)
    a = np.linspace(0, 2 * np.pi, 97); z = WRIST + .035 * np.sin(a); out['wrist'] = trace(shell, np.stack([0 * a, 0 * a, z], 1), np.stack([np.cos(a), np.sin(a) * .8, 0 * a], 1))
    return {k: even(p, .02) for k, p in out.items()}

def leather_shape(S, h):
    """The mesh: grooves and puckers beside the seams, folds where the wrist bends and the thumb joins, and soft dents from use."""
    lo, hi = np.array((-.80, -.86, -1.52)), np.array((1.02, .74, 1.30)); n = np.ceil((hi - lo) / h).astype(int); G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).astype(np.float32)
    v, t, _, _ = marching_cubes(shell(G), 0, spacing=(h,) * 3); v = v + lo; nr = normal(shell, v); move = np.zeros(len(v))
    for name, p in S.items():
        d, i = cKDTree(p).query(v); along = i * .02; amp = .6 if name == 'wrist' else 1; near = np.exp(-(d / .10) ** 2)
        wave = np.sin(along * 46 + 2.2 * np.sin(along * 7.3)) * (.6 + .4 * np.sin(along * 11 + 1)); move += amp * (.0085 * wave * near - .030 * np.exp(-(d / .030) ** 2) + .010 * np.exp(-((d - .10) / .055) ** 2))
    x, y, z = v.T; bend = np.exp(-((z - .02) / .20) ** 2) * (z < WRIST + .02) + .8 * np.exp(-((z + .22) / .20) ** 2) * (y < -.15) + .9 * np.exp(-((x - .40) / .16) ** 2 - ((z + .12) / .28) ** 2) * (y < .15); top = np.clip((z - .3) / .3, 0, 1)
    N = lambda s, off=0: np.array([noise.noise(Vector(q)) for q in (v * s + off)]); warp = N((2.2, 2.2, 2.2)); fold = N((2.6, 2.6, 8.5), 3) + .5 * N((5, 5, 17), 9)
    move += bend * (.050 * -np.abs(fold) + .012) + .018 * warp + .010 * top * N((3, 3, 7), 5)
    m = mesh('glove', v + nr * move[:, None], t[:, ::-1]); return m, cKDTree(np.array([q.co for q in m.vertices]))

def leather(N):
    """Red cowhide, polished by use: fine pebbles, hairline creases, dirt in the folds, colour worn thin over the knuckles."""
    at = N('TexCoord').outputs['Object']; z = N('SeparateXYZ', at).outputs[2]; loose = N('VectorMath', at, N('VectorMath', N('TexNoise', at, Scale=9, Detail=3).outputs[1], (.05, .05, .05), opt=dict(operation='MULTIPLY')).outputs[0]).outputs[0]
    pebble = N('TexVoronoi', loose, Scale=64, opt=dict(feature='DISTANCE_TO_EDGE')).outputs[0]; pebble = N.ramp(pebble, (0, 0), (.22, 1)); line = N('TexVoronoi', loose, Scale=11, opt=dict(feature='DISTANCE_TO_EDGE')).outputs[0]
    lines = N.math('MULTIPLY', N.ramp(line, (0, 1), (.028, 0)), N.ramp(N.noise(at, 3, 4), (.52, 0), (.70, .7))); blotch = N.noise(at, 2.4, 6, .6, .4)
    c = N.mix(blotch, (.23, .006, .008), (.42, .013, .012)); c = N.mix(N.math('MULTIPLY', lines, .5), c, (.10, .003, .004))
    hollow = N('AmbientOcclusion', Distance=.022, opt=dict(samples=8)).outputs[1]; c = N.mix(N.ramp(hollow, (.45, .85), (.92, 0)), c, (.055, .003, .004))
    low = N('MapRange', z, From_Min=-.70, From_Max=-1.35).outputs[0]; scuff = N.math('MULTIPLY', N.ramp(N.noise(N.scaled(at, (7, 7, 15)), 1, 8, .74), (.54, 0), (.70, 1)), N.math('ADD', N.math('MULTIPLY', low, .7), .06)); c = N.mix(N.math('MULTIPLY', scuff, .5), c, (.55, .17, .13))
    rough = N.math('ADD', N.math('ADD', .27, N.math('MULTIPLY', N.ramp(N.noise(at, 6, 6, .65), (.35, 0), (.7, 1)), .15)), N.math('MULTIPLY', scuff, .3))
    return dict(Base_Color=c, Roughness=rough, Specular_IOR_Level=.55, Coat_Weight=.20, Coat_Roughness=.24, Normal=N.bump(N.math('ADD', N.math('MULTIPLY', pebble, .24), N.math('MULTIPLY', lines, -.45)), .45, .0007))

def cotton(N):
    """Woven tape with a stitched edge, a little grey from use."""
    uv = N('SeparateXYZ', N('TexCoord').outputs['UV']).outputs; at = N('TexCoord').outputs['Object']; a, b = N.math('MULTIPLY', uv[0], 120), N.math('MULTIPLY', uv[1], 950)
    weave = N.math('MULTIPLY', N.math('SINE', N.math('ADD', a, b)), N.math('SINE', N.math('SUBTRACT', a, b))); edge = N.ramp(N.math('ABSOLUTE', N.math('SUBTRACT', N.math('ABSOLUTE', N.math('SUBTRACT', uv[0], .5)), .42)), (0, 1), (.02, 0))
    c = N.mix(N.noise(at, 14, 6, .6), (.62, .54, .42), (.86, .79, .66)); c = N.mix(N.math('MULTIPLY', edge, .4), c, (.34, .30, .24)); n = N.bump(N.math('ADD', N.math('MULTIPLY', weave, .5), N.math('MULTIPLY', edge, -1)), 1, .0012)
    return N('MixShader', .22, N('BsdfPrincipled', Base_Color=c, Roughness=.95, Sheen_Weight=.25, Normal=n).outputs[0], N('BsdfTranslucent', c, Normal=n).outputs[0]).outputs[0]

def stitches(p, off, m, parent, step=.046, r=.0058):
    """Thread in and out of the leather, `off` to the side of a seam."""
    p = even(p, step / 6); n = normal(shell, p); way = np.gradient(p, axis=0); b = np.cross(way, n); b /= np.maximum(np.linalg.norm(b, axis=1, keepdims=True), 1e-9); q = p + b * off
    for _ in range(3): q = q - normal(shell, q) * shell(q)[:, None]
    c = bpy.data.curves.new('stitches', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; c.use_fill_caps = True; n = normal(shell, q)
    for i in range(0, len(q) - 5, 6):
        s = c.splines.new('NURBS'); s.points.add(3); s.order_u = 3; s.use_endpoint_u = True; s.resolution_u = 4
        for w, k, up in zip(s.points, (0, 1, 3, 4), (-.004, .010, .010, -.004)): w.co = (*(q[i + k] + n[i + k] * up), 1)
    return add('stitches', c, m, parent=parent)

def name(text, turn, size, m, parent, mirrored, z0=.74):
    """His name, laid on the cuff round the angle `turn`."""
    import bmesh; t = bpy.data.curves.new('name', 'FONT'); t.body = text; t.size = size; t.align_x = t.align_y = 'CENTER'; t.space_character = 1.12; t.resolution_u = 6; t.extrude = .02; o = add('tmp', t)
    bpy.context.view_layer.update(); d = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(d); bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(6):
        long = [e for e in bm.edges if e.calc_length() > .035]
        if not long: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1); bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(d); bm.free(); v = np.array([q.co for q in d.vertices]); a = np.radians(turn) + v[:, 0] * (1 if mirrored else -1) / .44; way = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    p = trace(cuff, np.stack([0 * a, 0 * a, z0 + v[:, 1]], 1), way) + way * (.010 + np.maximum(0, v[:, 2:]) * .4)
    for q, c in zip(d.vertices, p): q.co = c
    return add('name', d, m, parent=parent)

def build(hook, scale=.112, fine=.0125):
    red = shader('leather', leather); white = surface('cuff text', (.72, .70, .64), .45, grain=(60, .3)); lace = surface('lace', (.74, .71, .63), .85, grain=(300, .8), blotch=.05); wrap = shader('wrap', cotton); bead = surface('welt', (.16, .005, .007), .34, grain=(60, .3))
    metal = surface('eyelet', (.62, .58, .50), .25, 1, blotch=.2); lining = surface('lining', (.045, .040, .036), .95, grain=(200, .8)); edge = surface('binding', (.66, .63, .56), .5, grain=(90, .4)); thread = surface('thread', (.50, .45, .37), .85)
    root = add('gloves', None, None, hook); S = seams(); data, _ = leather_shape(S, fine); data.materials.append(red)
    for side, yaw, lean, drop, x, y in POSE:
        M = Matrix.Translation(Vector((x, y, -drop)) * scale) @ Matrix.Rotation(np.radians(lean), 4, 'Y') @ Matrix.Rotation(np.radians(yaw), 4, 'Z') @ Matrix.Scale(scale, 4) @ Matrix.Scale(side, 4, (1, 0, 0))
        g = bpy.data.objects.new('glove', data); bpy.context.collection.objects.link(g); g.parent = root; g.matrix_local = M
        for k, p in S.items():
            if k != 'wrist': w = p[::3] - normal(shell, p[::3]) * .012; n = np.arange(len(w)); tube('welt', np.c_[w, np.clip((np.minimum(n, n[::-1]) + .4) / 4, .1, 1)], .019, bead, g)
            for off in (-.055, .055) if k != 'thumb' else (-.05,): stitches(p, off, thread, g)
        # the lining inside the cuff and the binding round its mouth
        a = np.linspace(-np.pi / 2 + .22, 1.5 * np.pi - .22, 60); w = across(END); tube('binding', [(w * np.cos(t), w * .80 * np.sin(t), END - .010 + .014 * np.sin(2 * t)) for t in a], .024, edge, g)
        a = np.linspace(0, 2 * np.pi, 64, endpoint=False); add('mouth', mesh('mouth', [(w * .93 * np.cos(t), w * .74 * np.sin(t), END + .004) for t in a], [tuple(range(64))]), lining, parent=g)
        # laces: eyelets down both sides of the opening, crossed over a tongue, and pulled up to the hook
        rows = np.linspace(.46, END - .11, 6); E = {s: [Vector(trace(cuff, (s * (.135 + .02 * (z - .4)), 0, z), (0, -1, 0))[0]) for z in rows] for s in (-1, 1)}; Lf, R = E[-1], E[1]
        add('tongue', mesh('tongue', [(u, -.30 - .03 * np.cos(u * 9) - .02 * z, z) for z in np.linspace(.36, END - .02, 12) for u in np.linspace(-.14, .14, 9)], [(i * 9 + j, i * 9 + j + 1, i * 9 + j + 10, i * 9 + j + 9) for i in range(11) for j in range(8)]), bead, parent=g)
        for p in Lf + R:
            bpy.ops.mesh.primitive_torus_add(major_radius=.030, minor_radius=.011, major_segments=24, minor_segments=10); e = bpy.context.object; e.parent = g; e.location = p + Vector((0, -.004, 0)); e.rotation_euler = (np.pi / 2, 0, np.radians(18) * np.sign(p.x)); e.data.materials.append(metal); e.data.polygons.foreach_set('use_smooth', [True] * len(e.data.polygons))
        up = lambda k: Vector((0, -k, 0))
        for i in range(5):
            for a, b, h in ((Lf[i], R[i + 1], .035), (R[i], Lf[i + 1], .066)): tube('lace', [a + up(-.02), a + up(.028), (a + b) / 2 + up(h + .012), b + up(.028), b + up(-.02)], .019, lace, g)
        tube('lace', [Lf[0] + up(-.02), Lf[0] + up(.03), (Lf[0] + R[0]) / 2 + up(.045), R[0] + up(.03), R[0] + up(-.02)], .019, lace, g); inv = M.inverted()
        for p, off in ((Lf[-1], -.05), (R[-1], .05)):
            top = inv @ Vector((off * scale, -.02 * scale, 0)); tube('lace', [p + up(-.02), p + up(.05) + Vector((0, 0, .05)), (p + top) / 2 + Vector((off * .8, -.05, -.05)), top + Vector((0, 0, -.25)), top], .019, lace, g)
        if side == NAMED[0]: name('NOAH', NAMED[1], .24, white, g, side > 0)
    # handwraps: long strips over the hook
    def strip(x0, l, sway, ph, y, twist):
        """One end of a wrap: gathered where it goes over the hook, then falling open, turning as it hangs and curling at the end."""
        k, W = 90, .205; v = []; uv = []
        for i in range(k + 1):
            t = i / k; w = W * (.30 + .70 * min(1, t * 2.6) ** .7); cx = x0 * (1 - np.exp(-t * 5.5)) + sway * np.sin(t * 6 + ph) * t; cy = y * min(1, t * 5) + .12 * np.sin(t * 5.2 + ph * 2) * t + .16 * max(0, t - .86) ** 1.2 * 7; cz = .10 * np.sqrt(max(0, 1 - (t * 14) ** 2)) - l * t; tw = twist * (.5 * np.sin(t * 3.4 + ph) + .5 * t)
            for j in range(13):
                a = j / 12 * 2 - 1; fold = (.055 * np.sin(a * 5 + ph + t * 3) + .018 * np.sin(a * 11 + t * 9)) * (1 - .72 * min(1, t * 1.8)) + .006 * np.sin(t * 70 + a * 3); q = Vector((a * 1.1 + ph, t * 5.5 + ph * 3, ph)); fold += (.075 * noise.noise(q * 1.3) + .035 * noise.noise(q * 3.1)) * min(1, t * 3); cup = .05 * (a * a - .4) * np.sin(t * 7 + ph)
                v.append(((cx + a * w * np.cos(tw) - (fold + cup) * np.sin(tw)) * scale, (cy + a * w * np.sin(tw) + (fold + cup) * np.cos(tw)) * scale, (cz + .10 * a * max(0, t - .9) * 5 + .012 * np.sin(a * 3 + t * 11)) * scale)); uv.append((j / 12, t * l / 5))
        m = mesh('wrap', v, [(i * 13 + j, i * 13 + j + 1, i * 13 + j + 14, i * 13 + j + 13) for i in range(k) for j in range(12)]); u = m.uv_layers.new()
        for q in m.loops: u.data[q.index].uv = uv[q.vertex_index]
        o = add('wrap', m, wrap, parent=root); o.modifiers.new('t', 'SOLIDIFY').thickness = .0011; o.modifiers.new('s', 'SUBSURF').render_levels = 1
    for s in WRAPS: strip(*s)
    for kind, kw, at, turn in (('cylinder', dict(radius=.007, depth=.16), (0, .05, .004), (np.pi / 2, 0, 0)), ('uv_sphere', dict(radius=.013), (0, -.03, .004), (0, 0, 0))):
        getattr(bpy.ops.mesh, f'primitive_{kind}_add')(**kw); h = bpy.context.object; h.parent = root; h.location = at; h.rotation_euler = turn; h.data.materials.append(metal); h.data.polygons.foreach_set('use_smooth', [True] * len(h.data.polygons))
    return root

# which hand (1 is a left glove, -1 a right one), how far it is turned and leans, how far it hangs below the hook, and where
POSE = ((1, -130, -8, 2.16, -.69, 0), (-1, 35, 9, 2.46, .71, -.28))
NAMED = (1, 45)
WRAPS = ((-.95, 4.4, .16, .4, .55, 4.6), (-.22, 5.2, .26, 2.6, .80, -5.2), (1.02, 4.7, .24, 1.3, .65, 4.2))
