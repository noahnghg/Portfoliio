"""Shapes, materials, light and camera shared by the room, the city and the gloves. Metres, x right, y away from the camera, z up."""
import bpy, os, numpy as np
from mathutils import Vector

HDRI = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles/studiolights/world')  # CC0, ships with Blender


# ---------- shader nodes ----------
class Nodes:
    """A small shorthand for node trees: call with a node type, settings in `opt`, and inputs by name or number."""
    def __init__(self, tree): self.t = tree
    def __call__(self, kind, *args, opt=None, **inputs):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in (opt or {}).items(): setattr(n, k, v)
        for key, v in [*enumerate(args), *((k.replace('_', ' '), v) for k, v in inputs.items())]:
            if v is None: continue
            socket = n.inputs[key]
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, socket)
            else: socket.default_value = (*v, 1) if socket.type == 'RGBA' and len(v) == 3 else v
        return n
    def math(self, op, *a): return self('Math', *a, opt=dict(operation=op)).outputs[0]
    def ramp(self, x, *stops):
        n = self('ValToRGB', x); e = n.color_ramp.elements
        for i, (p, c) in enumerate(stops):
            s = e[i] if i < 2 else e.new(p); s.position = p; s.color = (*((c,) * 3 if np.isscalar(c) else c), 1)
        return n.outputs[0]
    def noise(self, at, scale, detail=4, rough=.55, distort=0): return self('TexNoise', at, Scale=scale, Detail=detail, Roughness=rough, Distortion=distort).outputs[0]
    def scaled(self, at, s): return self('Mapping', at, Scale=s).outputs[0]
    def mix(self, f, a, b, how='MIX'):
        n = self.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = how
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v if i == 0 else (*v, 1)
        return n.outputs[2]
    def bump(self, height, strength, distance=.001, normal=None): return self('Bump', Height=height, Strength=strength, Distance=distance, Normal=normal).outputs[0]


def shader(name, build):
    """A material from a function that gets the nodes and returns a shader or the inputs of a Principled BSDF."""
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); N = Nodes(m.node_tree); r = build(N)
    if isinstance(r, dict): r = N('BsdfPrincipled', **r).outputs[0]
    N('OutputMaterial', r); return m


def surface(name, color, rough, metal=0, grain=(700, .12), blotch=.10, wear=.0, worn=None, dust=0.0, coat=0, **extra):
    """An everyday surface: fine grain, uneven gloss as if it had been touched, paler worn edges, and dust on what faces up."""
    def build(N):
        at = N('TexCoord').outputs['Object']; c = color; tone = N.noise(at, 6, 5)
        c = N.mix(.35, color, N.mix(tone, tuple(x * .72 for x in color), tuple(min(1, x * 1.28) for x in color)))
        r = N.math('ADD', rough - blotch / 2, N.math('MULTIPLY', N.ramp(N.noise(at, 23, 6, .65, .8), (.35, 0), (.7, 1)), blotch))
        if wear:
            soft = N('Bevel', .0022, opt=dict(samples=4)).outputs[0]; hard = N('NewGeometry').outputs['Normal']
            edge = N.math('SUBTRACT', 1, N('VectorMath', soft, hard, opt=dict(operation='DOT_PRODUCT')).outputs['Value'])
            worn_at = N.math('MULTIPLY', N.ramp(edge, (.02, 0), (.16, 1)), N.ramp(N.noise(at, 60, 6, .7), (.42, 0), (.62, 1)))
            c = N.mix(N.math('MULTIPLY', worn_at, wear), c, worn or tuple(min(1, x * 3 + .05) for x in color))
        if dust:
            up = N.ramp(N('SeparateXYZ', N('NewGeometry').outputs['Normal']).outputs[2], (.6, 0), (.98, 1))
            spots = N.math('ADD', N.math('MULTIPLY', N.ramp(N.noise(at, 520, 2, .8), (.60, 0), (.72, 1)), .8), N.math('MULTIPLY', N.noise(at, 9, 4), .25))
            d = N.math('MULTIPLY', N.math('MULTIPLY', up, spots), dust); c = N.mix(d, c, (.42, .41, .40)); r = N.math('ADD', r, N.math('MULTIPLY', d, .5))
        return dict(Base_Color=c, Roughness=r, Metallic=metal, Coat_Weight=coat, Coat_Roughness=.15, Normal=N.bump(N.noise(at, grain[0], 3), grain[1], .0004), **extra)
    return shader(name, build)


def walnut(name, plank=.17, tone=1.0, gloss=.36):
    """Oiled walnut in staves, the grain running along x, with pores, a few scratches, and gloss rubbed uneven by use."""
    def build(N):
        p = N('TexCoord').outputs['Object']; s = N('SeparateXYZ', p).outputs; row = N.math('FLOOR', N.math('DIVIDE', s[1], plank))
        each = N('TexWhiteNoise', W=row, opt=dict(noise_dimensions='1D')).outputs
        at = N('VectorMath', p, N('VectorMath', each[1], (7, .3, 5), opt=dict(operation='MULTIPLY')).outputs[0]).outputs[0]
        bend = N.noise(N.scaled(at, (1.1, 5, 5)), 1, 3); figure = N.noise(N.scaled(at, (.55, 11, 11)), 1.6, 9, .62, 1.6)
        rings = N.math('FRACT', N.math('MULTIPLY', N.math('ADD', figure, N.math('MULTIPLY', bend, .7)), 7))
        c = N.ramp(figure, (.30, (.030, .014, .007)), (.72, (.150, .078, .038)), (.52, (.078, .038, .018)))
        c = N.mix(N.math('MULTIPLY', N.ramp(rings, (.0, 1), (.32, 0)), .45), c, (.022, .010, .005))
        pores = N.ramp(N.noise(N.scaled(at, (14, 620, 620)), 1, 3, .6), (.60, 0), (.70, 1)); c = N.mix(N.math('MULTIPLY', pores, .55), c, (.012, .006, .003))
        c = N.mix(1, c, N.ramp(each[0], (0, .72 * tone), (1, 1.22 * tone)), 'MULTIPLY')
        gap = N.ramp(N.math('ABSOLUTE', N.math('SUBTRACT', N.math('FRACT', N.math('DIVIDE', s[1], plank)), .5)), (.492, 0), (.498, 1)); c = N.mix(N.math('MULTIPLY', gap, .7), c, (.008, .004, .002))
        rub = N.ramp(N.noise(p, 3.2, 6, .6, 1.2), (.36, 0), (.66, 1)); mark = N.ramp(N.noise(N('Mapping', p, Rotation=(0, 0, .7), Scale=(4, 420, 1)).outputs[0], 1, 2), (.735, 0), (.75, 1))
        fleck = N.math('MULTIPLY', N.ramp(N.noise(p, 460, 2, .8), (.66, 0), (.74, 1)), .30); c = N.mix(fleck, c, (.30, .29, .28))
        r = N.math('ADD', gloss, N.math('ADD', N.math('MULTIPLY', rub, .13), N.math('ADD', N.math('MULTIPLY', mark, .15), N.math('MULTIPLY', fleck, .8))))
        soft = N('Bevel', .003, opt=dict(samples=4)).outputs[0]; edge = N.math('SUBTRACT', 1, N('VectorMath', soft, N('NewGeometry').outputs['Normal'], opt=dict(operation='DOT_PRODUCT')).outputs['Value'])
        c = N.mix(N.math('MULTIPLY', N.ramp(edge, (.02, 0), (.2, 1)), .5), c, (.20, .115, .06))
        h = N.math('SUBTRACT', N.math('MULTIPLY', figure, .3), N.math('ADD', N.math('MULTIPLY', pores, .5), N.math('ADD', gap, N.math('MULTIPLY', mark, .3))))
        return dict(Base_Color=c, Roughness=r, Coat_Weight=.12, Coat_Roughness=.28, Normal=N.bump(h, .35, .0008))
    return shader(name, build)


def felt(name, color):
    def build(N):
        at = N('TexCoord').outputs['Object']; f = N.noise(N.scaled(at, (1, 1.7, 1)), 900, 5, .8, 2.5); big = N.noise(at, 14, 5)
        c = N.mix(f, tuple(x * .55 for x in color), tuple(x * 1.5 for x in color)); c = N.mix(N.math('MULTIPLY', big, .3), c, tuple(x * 1.7 + .01 for x in color))
        return dict(Base_Color=c, Roughness=.95, Sheen_Weight=.06, Sheen_Roughness=.5, Normal=N.bump(f, .8, .0012))
    return shader(name, build)


def glazed(name, color, speck=None, rough=.16):
    """Glazed stoneware: thick, a little uneven, with iron specks."""
    def build(N):
        at = N('TexCoord').outputs['Object']; c = N.mix(N.noise(at, 16, 4), tuple(x * .86 for x in color), color)
        if speck: c = N.mix(N.ramp(N.noise(at, 330, 2, .5), (.695, 0), (.72, 1)), c, speck)
        return dict(Base_Color=c, Roughness=N.math('ADD', rough, N.math('MULTIPLY', N.noise(at, 30, 4), .12)), Coat_Weight=.5, Coat_Roughness=.07, Normal=N.bump(N.noise(at, 38, 2), .10, .003))
    return shader(name, build)


def clear(name, ior, tint=(1, 1, 1), rough=.0):
    """Glass or a liquid. Shadow rays pass, so that it doesn't darken the desk under it."""
    def build(N):
        body = N('BsdfPrincipled', Base_Color=tint, Roughness=rough, IOR=ior, Transmission_Weight=1).outputs[0]
        return N('MixShader', N('LightPath').outputs['Is Shadow Ray'], body, N('BsdfTransparent', tuple(.92 * x for x in tint)).outputs[0]).outputs[0]
    return shader(name, build)


def glow(name, color, power): return shader(name, lambda N: N('Emission', color, power).outputs[0])


def picture(name, path, power, both=False):
    """A picture that gives light, with its alpha kept."""
    def build(N):
        im = bpy.data.images.load(path, check_existing=True); t = N('TexImage', N('TexCoord').outputs['UV'], opt=dict(image=im, extension='EXTEND'))
        return N('MixShader', t.outputs[1], N('BsdfTransparent').outputs[0], N('Emission', t.outputs[0], power).outputs[0]).outputs[0]
    return shader(name, build)


# ---------- shapes ----------
def add(name, data, m=None, at=(0, 0, 0), turn=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, data); bpy.context.collection.objects.link(o); o.location = at; o.rotation_euler = turn; o.parent = parent
    if m: data.materials.append(m)
    return o


def mesh(name, v, f, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, x)) for x in v], [], [tuple(map(int, x)) for x in f]); m.update()
    m.polygons.foreach_set('use_smooth', [smooth] * len(m.polygons)); return m


def outline(w, d, r, n=6):
    """A rounded rectangle, anticlockwise from the right."""
    r = max(1e-5, min(r, w / 2 - 1e-5, d / 2 - 1e-5)); p = []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for a in np.linspace(k * np.pi / 2, (k + 1) * np.pi / 2, n + 1): p.append((sx * (w / 2 - r) + r * np.cos(a), sy * (d / 2 - r) + r * np.sin(a)))
    return p


def slab(name, size, at, m, r=.006, edge=.0015, turn=(0, 0, 0), parent=None, steps=4, taper=0, corner=6):
    """A solid with rounded corners seen from above and softened edges, so nothing is razor sharp. Its middle is at `at`."""
    w, d, h = size; edge = min(edge, h / 2 - 1e-5, r if r > edge else edge); loops = []
    q = [(edge * (1 - np.sin(a)), edge * (1 - np.cos(a))) for a in np.linspace(0, np.pi / 2, steps + 1)]
    for inset, z in q: loops.append((inset, z))
    for inset, z in q[::-1]: loops.append((inset, h - z))
    v = []; n = len(outline(w, d, r, corner))
    for inset, z in loops: s = inset + taper * z / h; v += [(x, y, z - h / 2) for x, y in outline(w - 2 * s, d - 2 * s, max(r - s, 1e-4), corner)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(loops) - 1) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(loops) - 1) * n, len(loops) * n))]
    data = mesh(name, v, f); data.polygons[-1].use_smooth = data.polygons[-2].use_smooth = False; o = add(name, data, m, at, turn, parent)
    k = o.modifiers.new('n', 'WEIGHTED_NORMAL'); k.keep_sharp = False; return o


def upright(name, size, at, m, r=.006, edge=.0015, parent=None, turn=0, **kw):
    """A slab standing up, its rounded outline facing the camera: size is width, depth, height."""
    w, d, h = size; return slab(name, (w, h, d), at, m, r, edge, (np.pi / 2, 0, turn), parent, **kw)


def box(name, size, at, m, turn=(0, 0, 0), bevel=0, parent=None):
    x, y, z = [s / 2 for s in size]; v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    o = add(name, mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], False), m, at, turn, parent)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = min(bevel, min(size) * .45); b.segments = 3; o.data.polygons.foreach_set('use_smooth', [True] * 6); o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def lathe(name, profile, at, m, parent=None, n=72, turn=(0, 0, 0)):
    """Turned on a wheel: (radius, height) from the inside or bottom outwards."""
    v = [(r * np.cos(a), r * np.sin(a), z) for r, z in profile for a in np.linspace(0, 2 * np.pi, n, endpoint=False)]
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(profile) - 1) for j in range(n)]
    return add(name, mesh(name, v, f), m, at, turn, parent)


def curve(p, n=6):
    """Rounds the corners of a profile."""
    p = [np.array(x, float) for x in p]
    for _ in range(3):
        q = [p[0]]
        for a, b in zip(p, p[1:]): q += [a * .75 + b * .25, a * .25 + b * .75]
        p = q + [p[-1]]
    return [tuple(x) for x in p]


def tube(name, pts, r, m, parent=None, res=5):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = 4; s.use_endpoint_u = True; s.resolution_u = 12
    for p, x in zip(s.points, pts): p.co = (*x[:3], 1); p.radius = x[3] if len(x) > 3 else 1
    return add(name, c, m, parent=parent)


def words(text, size, at, m, turn=(0, 0, 0), parent=None, thick=.0002, align='CENTER'):
    t = bpy.data.curves.new('words', 'FONT'); t.body = text; t.size = size; t.align_x = align; t.align_y = 'CENTER'; t.extrude = thick; return add('words', t, m, at, turn, parent)


def sheet(name, w, h, at, m, turn=(np.pi / 2, 0, 0), parent=None):
    """A flat picture, upright and facing the camera."""
    d = mesh(name, [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], False); u = d.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u.data[i].uv = c
    return add(name, d, m, at, turn, parent)


# ---------- light, camera, picture ----------
def area(at, to, power, color, size, glossy=True):
    l = bpy.data.lights.new('light', 'AREA'); l.energy = power; l.color = color; l.shape = 'RECTANGLE'; l.size, l.size_y = size
    o = add('light', l, None, at, (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()); o.visible_camera = False; o.visible_glossy = glossy; return o


def environment(name, power, turn=0, tint=(1, 1, 1)):
    """Light from all around, from a photographed place."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); N = Nodes(w.node_tree)
    at = N('Mapping', N('TexCoord').outputs['Generated'], Rotation=(0, 0, turn)).outputs[0]
    c = N('TexEnvironment', at, opt=dict(image=bpy.data.images.load(f'{HDRI}/{name}.exr'))).outputs[0]
    N('OutputWorld', N('Background', N.mix(1, c, tint, 'MULTIPLY'), power).outputs[0])


def camera(v):
    """`far` and `view` set the lens: how much of the plane of the monitors the picture shows. About 40 mm on a full frame."""
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24; c.angle_y = 2 * np.arctan(v['view'] / 2 / v['far']); c.shift_y = v['horizon'] - .5; c.clip_end = 20000
    c.dof.use_dof = True; c.dof.focus_distance = v['far'] + .04; c.dof.aperture_fstop = c.lens / v['aperture']; c.dof.aperture_blades = 7
    s.camera = add('c', c, None, (0, -v['far'], v['eye']), (np.pi / 2, 0, 0)); return s.camera


def render(path, h, samples, aspect, clear=True, look='AgX - Medium High Contrast', exposure=0, exr=False):
    s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; c = s.cycles; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True
    c.max_bounces = 8; c.transmission_bounces = 8; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 3; c.blur_glossy = .4; c.caustics_refractive = c.caustics_reflective = False
    r.resolution_y = h; r.resolution_x = round(h * aspect / 2) * 2; r.film_transparent = clear; r.use_persistent_data = True
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if clear else 'RGB'; r.filepath = path
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; s.view_settings.exposure = exposure; bpy.ops.render.render(write_still=True)
    if exr: r.image_settings.file_format = 'OPEN_EXR'; bpy.data.images['Render Result'].save_render(path.replace('.png', '.exr'))
