"""
Renders the room behind the hero. Each layer is one depth, so the page can move a camera through them:
  outside  Toronto and the sky      wall  the window, its curtains and the floor      desk  the desk and all on it      gloves
  panes, shine   what the window and the screens reflect, for the page to lay over them
Run: python room.py <wide|tall> <layer> [height] [samples]. Render outside first: the room is lit by it.
The corners of every screen go to <layout>.json. To check the models from other sides: python room.py <wide|tall> angle:<name>, or gloves:<name>.
"""
import bpy, json, os, sys, random, numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as project
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gloves as G
from kit import *
OUT = '/tmp/rm'
# eye height, distance to the monitors, height of the view there, where the horizon sits, width over height, and how wide the lens is open
VIEW = dict(wide=dict(eye=1.45, far=2.9, view=1.74, horizon=.42, aspect=2.5, aperture=5.5), tall=dict(eye=1.62, far=2.9, view=2.35, horizon=.33, aspect=.84, aperture=5.5))
# name, centre x y z, width, height, turned by, stand
SCREENS = dict(
    wide=[('agents', 0, 0, 1.065, .71, .411, 0, 'arm'), ('code', -.645, -.085, 1.055, .57, .363, 24, 'arm'), ('trade', .645, -.085, 1.055, .57, .363, -24, 'arm'), ('book', 1.055, -.27, 1.03, .255, .425, -38, 'arm'), ('commits', -1.07, -.33, .868, .33, .215, 34, 'laptop')],
    tall=[('agents', 0, .02, 1.235, .80, .49, 0, 'arm'), ('code', -.226, -.16, .883, .375, .245, 4, 'laptop'), ('trade', .226, -.16, .883, .375, .245, -4, 'laptop')])
WALL, TOP = 1.3, .735
ANGLES = {'hero': ((-1.5, -2.2, 1.75), (0, -.05, .95), 38), 'close': ((-.42, -1.18, 1.10), (-.12, -.38, .76), 50), 'right': ((1.55, -1.45, 1.22), (.80, -.28, .82), 45), 'left': ((-.75, -1.55, 1.15), (-1.20, -.2, .90), 45), 'seam': ((.30, -1.02, .80), (.55, -.10, .78), 45)}

GLOVES = {'left': ((-1.9, -1.6, -.2), (0, 0, -.27), .62), 'right': ((1.9, -1.6, -.2), (0, 0, -.27), .62), 'below': ((.3, -1.7, -1.3), (0, 0, -.30), .60), 'close': ((-.1, -1.2, -.25), (-.035, 0, -.30), .20)}

def materials():
    return dict(
        shell=surface('monitor shell', (.018, .019, .022), .48, grain=(1500, .35), blotch=.12, wear=.35, dust=.5), rim=surface('screen edge', (.006, .006, .008), .22, blotch=.08),
        steel=surface('powder steel', (.055, .058, .065), .42, .85, grain=(1100, .25), blotch=.14, wear=.55, worn=(.35, .36, .38), dust=.45), alu=surface('aluminium', (.30, .31, .33), .34, 1, grain=(2200, .10), blotch=.10, wear=.25, worn=(.7, .7, .72), dust=.25),
        frame=surface('window frame', (.030, .033, .040), .40, .6, grain=(1300, .2), blotch=.16, wear=.4, worn=(.22, .23, .25), dust=.4), rubber=surface('rubber', (.010, .010, .011), .75, grain=(900, .3), dust=.4),
        keys=surface('keycaps', (.020, .022, .028), .50, grain=(1800, .3), blotch=.22, wear=.2, dust=.18), keys2=surface('keycaps, darker', (.055, .062, .078), .52, grain=(1800, .3), blotch=.2, dust=.18), keysky=surface('keycap, blue', (.10, .34, .58), .5, grain=(1800, .3), blotch=.15), print=surface('print', (.55, .58, .62), .6),
        wood=walnut('walnut'), oak=walnut('shelf', .24, 1.5, .5), felt=felt('desk mat', (.028, .034, .048)), stitch=surface('stitching', (.16, .20, .27), .9),
        china=glazed('mug', (.62, .60, .55), (.07, .045, .03)), pot=glazed('pot', (.30, .29, .27), (.03, .025, .02), .45), coffee=clear('coffee', 1.33, (.16, .055, .018)), glass=clear('glass', 1.45), water=clear('water', 1.33, (.97, .99, 1)), cork=surface('cork', (.30, .18, .095), .92, grain=(420, .9), blotch=.05),
        paper=surface('paper', (.66, .63, .56), .9, grain=(500, .15)), cloth=surface('book cloth', (.022, .040, .095), .78, grain=(1600, .7), wear=.7, worn=(.22, .25, .32), dust=.3), brass=surface('brass', (.55, .36, .13), .26, 1, blotch=.2), soil=surface('soil', (.018, .012, .008), 1, grain=(160, 1)),
        leather=surface('leather', (.020, .017, .016), .46, grain=(520, .55), blotch=.18, wear=.3), foam=surface('foam', (.012, .012, .013), .95, grain=(1400, .6)), screen=surface('phone glass', (.004, .004, .006), .07, blotch=.16, dust=.12))


def lid(name, parent, w, h, M):
    """The light of a screen: what the page draws on it, so the desk and the city's glass see the right colours."""
    sheet('screen ' + name, w, h, (0, -.0004, 0), picture('screen ' + name, f'{HERE}/screens/{name}.jpg', 3.0), parent=parent)


def monitor(name, x, y, z, w, h, turn, stand, M):
    t = np.radians(turn); root = add(name, None, None, (x, y, z), (np.radians(-9) if stand == 'laptop' else 0, 0, t)); lid(name, root, w, h, M)
    q = [(-w / 2, 0, h / 2), (w / 2, 0, h / 2), (w / 2, 0, -h / 2), (-w / 2, 0, -h / 2)]
    if stand == 'arm':
        upright('glass edge', (w + .010, .004, h + .010), (0, .0020, 0), M['rim'], .004, .0008, root); upright('case', (w + .015, .016, h + .015), (0, .0112, 0), M['shell'], .007, .003, root); upright('back', (w * .62, .034, h * .56), (0, .034, -.01), M['shell'], .03, .012, root)
        if h > .3 and w > .3: upright('chin mark', (.026, .0006, .0022), (0, -.0002, -h / 2 - .0036), M['steel'], .001, .0002, root)
        d = TOP - z; lean = .010
        upright('neck', (.052, .016, -d - .02), (0, .085, d / 2 - .01), M['steel'], .008, .003, root); box('hinge', (.075, .045, .085), (0, .060, -.01), M['steel'], bevel=.008, parent=root)
        slab('foot', (.235, .185, .007), (0, .045 + lean, d + .0035 + .0008), M['steel'], .022, .0018, parent=root); slab('foot pad', (.225, .175, .0012), (0, .045 + lean, d + .0006), M['rubber'], .02, .0003, parent=root)
        # the cable leaves the back, passes the neck and drops behind the desk
        tube('cable', [(.05, .052, -h * .2), (.055, .10, -h * .42), (.02, .112, d + .14), (.012, .115, d + .03), (.03, .16, d + .006), (.05, .30 - y * .6, d + .005), (.05, .46 - y, d - .10)], .0027, M['rubber'], root)
    else:
        upright('lid', (w + .012, .0050, h + .014), (0, .0032, -.001), M['alu'], .009, .0014, root); upright('bezel', (w + .009, .0012, h + .010), (0, .0006, 0), M['rim'], .007, .0004, root)
        base = add('base', None, None, (x, y, TOP), (0, 0, t)); D = h * 1.08; W = w + .012; y0 = -D / 2 - .006
        for s in (-1, 1): slab('pad', (W * .7, .008, .0016), (0, y0 + s * D * .43, .0008), M['rubber'], .003, .0004, parent=base)
        slab('deck', (W, D, .0125), (0, y0, .0016 + .00625), M['alu'], .010, .0022, parent=base); tube('hinge', [(-W * .40, -.002, .0125), (0, -.002, .0125), (W * .40, -.002, .0125)], .0048, M['shell'], base)
        z1 = .0141; slab('well', (W * .84, D * .44, .0008), (0, -.018 - D * .22, z1 + .0001), M['rim'], .004, .0002, parent=base); u = W * .83 / 14.5
        for r in range(6):
            widths = [[1] * 14 + [.5], [1] * 13 + [1.5], [1.5] + [1] * 13, [1.75] + [1] * 11 + [1.75], [2.25] + [1] * 10 + [2.25], [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1]][r]; k = 14.5 / sum(widths); a = -W * .83 / 2
            for n in widths: s = n * u * k; slab('key', (s - .0022, D * .44 / 6.2 - .002, .0011), (a + s / 2, -.022 - D * .44 / 6.1 * (r + .5), z1 + .0012), M['keys'], .0018, .0004, parent=base, steps=2, corner=2); a += s
        slab('trackpad', (W * .36, D * .36, .0003), (0, -.024 - D * .44 - D * .19, z1 + .0001), M['alu'], .005, .0001, parent=base)
    bpy.context.view_layer.update(); return [root.matrix_world @ Vector(c) for c in q]


def keyboard(x, y, M, tilt=2.5):
    """A 65% board at its real size: 19 mm a key, tapered caps with a little play in how they sit."""
    rnd = random.Random(2); u = .01905; W = 15 * u + .012; root = add('keyboard', None, None, (x, y, TOP + .0032), (np.radians(tilt), 0, np.radians(-1.2)))
    slab('case', (W, 5 * u + .012, .020), (0, 0, .0125), M['shell'], .008, .003, parent=root); slab('plate', (W - .010, 5 * u + .002, .001), (0, 0, .0226), M['rubber'], .004, .0003, parent=root)
    for s in (-1, 1): slab('foot', (.05, .008, .004), (s * W * .33, .044, .001), M['rubber'], .003, .001, parent=root)
    for r, row in enumerate(([1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [1.75, 1], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25])):
        a = -7.5 * u
        for i, n in enumerate(row):
            w = n * u; side = n != 1 or (r == 0 and i == 0); m = M['keysky'] if (r, i) == (2, len(row) - 1) else M['keys2'] if side and n < 6 else M['keys']; h = .0088 + (.0014, .0006, 0, .0004, .0004)[r]
            at = (a + w / 2, (2 - r) * u, .0232 + h / 2 + rnd.uniform(-.0002, .0002)); slab('key', (w - .0010, u - .0010, h), at, m, .0016, .0009, (np.radians((3, 1, 0, -2, -3)[r]), 0, rnd.uniform(-.012, .012)), root, 3, .0026, 3)
            if n == 1: slab('legend', (.0032, .0036, .0001), (at[0] - .0024, at[1] + .0026, at[2] + h / 2 + .00006), M['print'], .0006, .00002, (np.radians((3, 1, 0, -2, -3)[r]), 0, 0), root, 1, 0, 1)
            a += w
    tube('keyboard cable', [(.05, .05, .012), (.052, .10, .006), (.02, .17, .002), (.045, .26, -.001), (.03, .40, -.001)], .0022, M['rubber'], root)


def mouse(x, y, M, turn=-8):
    n, k = 40, 18; v = []; f = []; L, W, H = .062, .032, .037
    for i in range(k + 1):
        e = i / k * np.pi / 2
        for j in range(n): a = j / n * 2 * np.pi; c, s = np.cos(a), np.sin(a); r = np.cos(e) ** .62; g = 1 - .10 * np.cos(a * 2) * (1 - e) * .6; v.append((np.sign(c) * abs(c) ** .82 * W * r * g, np.sign(s) * abs(s) ** .9 * L * r, H * np.sin(e) ** .85 * (1 - .22 * (s * r + .25) ** 2)))
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k) for j in range(n)]
    root = add('mouse', None, None, (x, y, TOP + .0040), (0, 0, np.radians(turn))); add('body', mesh('mouse', v, f), M['shell'], parent=root)
    slab('skate', (.05, .10, .001), (0, 0, -.0004), M['rubber'], .02, .0003, parent=root); tube('split', [(0, .058, .012), (0, .050, .0235), (0, .034, .0312), (0, .012, .0362)], .0006, M['rubber'], root)
    lathe('wheel', curve([(0, -.0035), (.0085, -.0035), (.0095, 0), (.0085, .0035), (0, .0035)]), (0, .034, .0262), M['rubber'], root, 32, (0, np.pi / 2, 0))


def mug(x, y, M):
    root = add('mug', None, None, (x, y, TOP), (0, 0, np.radians(-24))); slab('coaster', (.098, .098, .0045), (.002, .003, .00225), M['cork'], .049, .0012, parent=root); z = .0046
    lathe('mug', curve([(0, .0035), (.024, .0035), (.028, 0), (.031, 0), (.0385, .008), (.0405, .020), (.0412, .055), (.0410, .090), (.0405, .0955), (.0388, .0965), (.0373, .094), (.0370, .060), (.0360, .016), (.028, .008), (0, .0075)]), (0, 0, z), M['china'], root)
    tube('handle', [(.0395, 0, z + .078, 1.25), (.056, 0, z + .080, 1), (.070, 0, z + .066, .95), (.069, 0, z + .042, .95), (.056, 0, z + .025, 1), (.0385, 0, z + .022, 1.3)], .0052, M['china'], root)
    lathe('coffee', [(0, .072), (.034, .072), (.0366, .0728), (.0371, .0735), (.0371, .055), (0, .055)], (0, 0, z), M['coffee'], root)


def tumbler(x, y, M):
    root = add('tumbler', None, None, (x, y, TOP))
    lathe('glass', curve([(0, .0005), (.026, .0005), (.0295, .002), (.0315, .010), (.0350, .098), (.0349, .1000), (.0338, .1002), (.0330, .0985), (.0296, .014), (.0265, .0105), (0, .0100)]), (0, 0, 0), M['glass'], root)
    lathe('water', [(0, .0102), (.0264, .0107), (.0297, .0142), (.0323, .0680), (.0320, .0672), (0, .0668)], (0, 0, 0), M['water'], root)


def notebook(x, y, turn, M):
    root = add('notebook', None, None, (x, y, TOP), (0, 0, np.radians(turn))); w, d = .148, .210
    slab('under', (w, d, .0022), (0, 0, .0012), M['cloth'], .006, .0008, parent=root); slab('pages', (w - .005, d - .006, .0125), (.0010, 0, .0085), M['paper'], .004, .0004, parent=root); slab('cover', (w, d, .0022), (.0004, .0006, .0160), M['cloth'], .006, .0008, (0, np.radians(.35), 0), root)
    slab('spine', (.004, d, .0150), (-w / 2 + .0012, 0, .0085), M['cloth'], .0018, .0008, parent=root); slab('band', (.006, d + .0012, .0006), (w * .36, 0, .0178), M['leather'], .001, .0002, parent=root); tube('ribbon', [(-.02, -d / 2 + .01, .014), (-.021, -d / 2 - .012, .012), (-.026, -d / 2 - .024, .0010), (-.022, -d / 2 - .038, .0008)], .0011, M['keysky'], root)
    pen = add('pen', None, None, (-.010, -.005, .0217), (0, 0, np.radians(38)), root); lathe('barrel', curve([(0, -.068), (.0012, -.068), (.0030, -.056), (.0044, -.045), (.0046, .02), (.0046, .066), (.0038, .070), (0, .0702)]), (0, 0, 0), M['shell'], pen, 32, (np.pi / 2, 0, 0))
    lathe('ring', [(.0047, -.002), (.0050, -.001), (.0050, .001), (.0047, .002)], (0, -.012, 0), M['brass'], pen, 32, (np.pi / 2, 0, 0)); slab('clip', (.0026, .038, .0008), (0, -.044, .0058), M['brass'], .001, .0002, parent=pen)


def phone(x, y, turn, M):
    root = add('phone', None, None, (x, y, TOP), (0, 0, np.radians(turn))); slab('body', (.0715, .147, .0078), (0, 0, .0041), M['alu'], .0115, .0022, parent=root); slab('glass', (.0690, .1445, .0006), (0, 0, .0080), M['screen'], .0105, .0003, parent=root); slab('island', (.018, .0052, .0001), (0, .062, .0084), M['rubber'], .0026, .00004, parent=root)


def headphones(x, y, turn, M):
    """Lying on their side: two cushioned cups and the band between them."""
    root = add('headphones', None, None, (x, y, TOP), (0, 0, np.radians(turn)))
    for s in (-1, 1):
        cup = add('cup', None, None, (s * .078, 0, .0405), (np.radians(180 - 4), np.radians(s * 7), 0), root); cup.scale = (.92, 1.12, 1); P = curve([(0, .000), (.026, .001), (.035, .005), (.038, .012), (.036, .019)])
        lathe('shell', P, (0, 0, 0), M['shell'], cup); lathe('inlay', [(0, -.0004), (.021, -.0002), (.022, .0008)], (0, 0, 0), M['alu'], cup); lathe('cushion', curve([(.034, .017), (.040, .019), (.043, .029), (.036, .0385), (.026, .037), (.021, .029), (.021, .018)]), (0, 0, 0), M['leather'], cup); lathe('inner', [(0, .021), (.022, .021)], (0, 0, 0), M['foam'], cup)
        tube('yoke', [(s * .078, .040, .030), (s * .094, .050, .028), (s * .096, .072, .024), (s * .092, .092, .021)], .0036, M['alu'], root)
    arc = [(.0925 * np.cos(a), .088 + .092 * np.sin(a), .020 - .006 * np.sin(a)) for a in np.linspace(0, np.pi, 17)]; tube('band', arc, .0040, M['alu'], root)
    for z in (-.006, 0, .006): tube('pad', [(p[0] * .965, .088 + (p[1] - .088) * .965, p[2] + z) for p in arc[2:15]], .0078, M['leather'], root)

def lamp(x, y, M, to=(.22, -.17), power=95):
    """The key light: a task lamp with sprung arms, warm inside."""
    root = add('lamp', None, None, (x, y, TOP)); lathe('foot', curve([(0, .024), (.030, .024), (.070, .019), (.082, .012), (.084, .002), (.080, .0), (0, 0)]), (0, 0, 0), M['steel'], root)
    a, b, c = Vector((0, 0, .03)), Vector((-.10, .03, .36)), Vector((to[0] * .72, to[1] * .72, .615)); side = Vector((.6, .8, 0)) * .009
    for p, q in ((a, b), (b, c)):
        for s in (-1, 1): tube('arm', [p + side * s, (p + q) / 2 + side * s, q + side * s], .0042, M['steel'], root)
        tube('spring', [p.lerp(q, .10 + .28 * i / 60) + Vector((.006 * np.cos(i * 1.6), .006 * np.sin(i * 1.6), 0)) for i in range(61)], .0011, M['alu'], root, 2)
    for p in (b, c): lathe('joint', curve([(0, -.017), (.013, -.017), (.014, -.012), (.014, .012), (.013, .017), (0, .017)]), p, M['alu'], root, 36, (np.pi / 2, 0, .6))
    d = Vector((to[0] * .28, to[1] * .28, -.03)); head = c + d; aim = (.42, .30, 0)
    shade = add('shade', None, None, head, aim, root); lathe('outside', curve([(.018, .055), (.026, .054), (.030, .030), (.046, .008), (.076, -.050), (.0785, -.056), (.0765, -.0565)]), (0, 0, 0), M['steel'], shade); inner = surface('lamp inside', (.80, .74, .62), .5); lathe('inside', curve([(.0765, -.0565), (.074, -.050), (.044, .007), (.026, .028), (0, .030)]), (0, 0, 0), inner, shade)
    lathe('bulb', curve([(0, -.040), (.016, -.036), (.024, -.018), (.018, .004), (.012, .016), (0, .018)]), (0, 0, 0), glow('bulb', (1, .66, .34), 34), shade)
    l = bpy.data.lights.new('lamp', 'SPOT'); l.energy = power; l.color = (1, .67, .38); l.spot_size = 2.05; l.spot_blend = .55; l.shadow_soft_size = .022; add('lamp', l, None, (0, 0, -.044), parent=shade)
    tube('lamp cable', [(0, .07, .012), (.02, .14, .003), (.10, .20, .003), (.13, .34, .003), (.13, .42, -.1)], .0024, M['rubber'], root)


def plant(x, y, z, M, size=1.0, leaves=13, seed=9):
    """A rubber plant in a stoneware pot: thick leaves with a midrib, each bent by its own weight."""
    rnd = random.Random(seed); root = add('plant', None, None, (x, y, z)); root.scale = (size,) * 3
    lathe('pot', curve([(0, .003), (.050, .003), (.056, 0), (.060, .003), (.072, .060), (.0755, .118), (.0745, .1235), (.0700, .1235), (.0680, .117), (.066, .100), (0, .100)]), (0, 0, 0), M['pot'], root); lathe('saucer', curve([(0, -.0002), (.070, -.0002), (.085, .010), (.083, .0125), (.068, .0042), (0, .0040)]), (0, 0, 0), M['pot'], root)
    s = lathe('soil', [(.069, .108), (.05, .1105), (.03, .112), (0, .1125)], (0, 0, 0), M['soil'], root); d = s.modifiers.new('d', 'DISPLACE'); tex = bpy.data.textures.new('t', 'CLOUDS'); tex.noise_scale = .012; d.texture = tex; d.strength = .010
    def green(N):
        uv = N('SeparateXYZ', N('TexCoord').outputs['UV']).outputs; across = N.math('ABSOLUTE', N.math('SUBTRACT', uv[0], .5)); rib = N.ramp(across, (.0, 1), (.045, 0))
        vein = N.ramp(N.math('ABSOLUTE', N.math('SUBTRACT', N.math('FRACT', N.math('ADD', N.math('MULTIPLY', uv[1], 13), N.math('MULTIPLY', across, -5))), .5)), (.0, 1), (.10, 0)); at = N('TexCoord').outputs['Object']
        c = N.mix(N.noise(at, 30, 4), (.010, .040, .016), (.024, .085, .030)); c = N.mix(N.math('MULTIPLY', vein, .22), c, (.06, .15, .06)); c = N.mix(N.math('MULTIPLY', rib, .75), c, (.13, .20, .08)); c = N.mix(N.math('MULTIPLY', N.ramp(across, (.44, 0), (.5, 1)), .5), c, (.12, .10, .04))
        p = N('BsdfPrincipled', Base_Color=c, Roughness=N.math('ADD', .26, N.math('MULTIPLY', N.noise(at, 60, 5), .22)), Coat_Weight=.2, Normal=N.bump(N.math('ADD', N.math('MULTIPLY', vein, -.4), N.math('MULTIPLY', rib, -1)), .5, .0015)).outputs[0]
        return N('MixShader', .16, p, N('BsdfTranslucent', (.10, .30, .06)).outputs[0]).outputs[0]
    leaf = shader('leaf', green); stem = surface('stem', (.060, .075, .030), .6); trunk = []; H = .40
    for i in range(9): t = i / 8; trunk.append((.016 * np.sin(t * 5), .012 * np.sin(t * 4 + 1), .10 + H * t, 1.25 - .6 * t))
    tube('trunk', trunk, .0048, stem, root)
    for i in range(leaves):
        t = .16 + .84 * i / (leaves - 1); a = i * 2.4 + rnd.uniform(-.3, .3); z0 = .10 + H * t; L = rnd.uniform(.135, .185) * (1.1 - .45 * t ** 3); W = L * rnd.uniform(.40, .47); rise = rnd.uniform(.35, .75) + .75 * t ** 2; reach = rnd.uniform(.035, .055); fall = rnd.uniform(.9, 1.7) * (1.15 - .7 * t)
        o = Vector((.016 * np.sin(t * 5), .012 * np.sin(t * 4 + 1), z0)); e = Vector((np.cos(a), np.sin(a), 0)); n1, n2 = 16, 8; v = []; uv = []; p = np.array((0., 0.)); ang = rise
        base = o + e * reach * np.cos(rise) + Vector((0, 0, reach * np.sin(rise))); tube('petiole', [o, (o + base) / 2 + Vector((0, 0, .004)), base], .0019, stem, root); side = Vector((-e.y, e.x, 0)); roll = rnd.uniform(-.35, .35)
        for j in range(n1 + 1):
            u = j / n1; ang = rise - fall * u ** 1.4; w = W / 2 * (np.sin(np.pi * min(1, u * .96 + .02) ** .85)) ** .75 * (1 - .15 * u)
            for k in range(n2 + 1):
                q = k / n2 * 2 - 1; up = abs(q) * w * .30 + .004 * np.sin(u * 15 + q * 2 + i) * abs(q); c = base + e * float(p[0]) + Vector((0, 0, float(p[1]))) + side * float(q * w * np.cos(roll)) + Vector((0, 0, float(up * np.cos(ang) + q * w * np.sin(roll)))) - e * float(up * np.sin(ang)); v.append(c); uv.append((k / n2, u))
            p = p + np.array((np.cos(ang), np.sin(ang))) * L / n1
        f = [(j * (n2 + 1) + k, j * (n2 + 1) + k + 1, (j + 1) * (n2 + 1) + k + 1, (j + 1) * (n2 + 1) + k) for j in range(n1) for k in range(n2)]; d = mesh('leaf', v, f); m = d.uv_layers.new()
        for l in d.loops: m.data[l.index].uv = uv[l.vertex_index]
        l = add('leaf', d, leaf, parent=root); g = l.modifiers.new('s', 'SOLIDIFY'); g.thickness = .0007; l.modifiers.new('u', 'SUBSURF').render_levels = 1


def shelf(M, X):
    """Books that were read: rounded spines, pages set back, no two at the same height or depth."""
    rnd = random.Random(4); y = WALL - .13; names = ['ALGORITHMS', 'OPERATING SYSTEMS', 'PROBABILITY', 'NETWORKS', 'COMPILERS', 'DATABASES', 'LINEAR ALGEBRA', 'DISTRIBUTED SYSTEMS', 'GO', 'STATISTICS', 'MACHINE LEARNING', 'RUST', 'MARKETS', 'TYPOGRAPHY', 'BOXING']
    cloths = [surface('cover', c, .62, grain=(1300, .5), blotch=.2, wear=.7, dust=.3) for c in ((.018, .036, .09), (.055, .12, .22), (.36, .36, .35), (.17, .022, .020), (.022, .024, .028), (.25, .19, .11), (.030, .070, .060), (.40, .27, .08))]; ink = [surface('foil', (.62, .52, .32), .35, .8), surface('white ink', (.62, .62, .60), .6), surface('dark ink', (.02, .02, .03), .6)]; light = {2, 5, 7}
    for n, z in enumerate((1.02, 1.44, 1.86)):
        slab('shelf', (.98, .25, .028), (X, y, z), M['oak'], .003, .002); x = X - .44; last = -1; z0 = z + .014; end = X + (.40, .16, .30)[n]
        while x < end:
            t, h, d = rnd.uniform(.016, .046), rnd.uniform(.195, .275), rnd.uniform(.135, .18); c = rnd.choice([i for i in range(8) if i != last]); last = c; tilt = rnd.choice([0, 0, 0, 0, .05]); yy = y - .115 + d / 2 + rnd.uniform(0, .018); b = add('book', None, None, (x + t / 2, yy, z0), (0, tilt, 0))
            slab('cover', (t, d, h), (0, 0, h / 2), cloths[c], min(t * .42, .008), .0012, parent=b, corner=5); slab('pages', (t - .005, d - .010, .0012), (0, .006, h + .0002), M['paper'], .001, .0003, parent=b); m = ink[2] if c in light else rnd.choice(ink[:2])
            words(rnd.choice(names), min(.017, t * .52), (0, -d / 2 - .0003, h * .56), m, (np.pi / 2, np.pi / 2, 0), b)
            for q in (.10, .90) if rnd.random() < .6 else (.12,): slab('rule', (t * .8, .0004, .0014), (0, -d / 2 - .0002, h * q), m, .0005, .0001, parent=b)
            x += t + rnd.uniform(.0008, .003) + tilt * h * .9
    # a shuttlecock and a small stack beside the books
    q = add('shuttlecock', None, None, (X + .27, y - .02, 1.454 + .0135), (np.radians(0), np.radians(112), .5)); lathe('cork', curve([(0, -.014), (.009, -.012), (.013, 0), (.013, .012), (0, .012)]), (0, 0, 0), M['paper'], q); feather = surface('feather', (.74, .74, .70), .8)
    for i in range(16): a = i / 16 * 2 * np.pi; add('feather', mesh('f', [(.012 * np.cos(a - .16), .012 * np.sin(a - .16), .010), (.012 * np.cos(a + .16), .012 * np.sin(a + .16), .010), (.031 * np.cos(a + .20), .031 * np.sin(a + .20), .066), (.033 * np.cos(a), .033 * np.sin(a), .074), (.031 * np.cos(a - .20), .031 * np.sin(a - .20), .066)], [(0, 1, 2, 3, 4)], False), feather, parent=q)


def window(X, bars, M):
    """An aluminium window in a deep opening, with gaskets, sealed panes, a stone sill, linen curtains, skirting and an oak floor."""
    plaster = shader('plaster', lambda N: (lambda at: dict(Base_Color=N.mix(N.noise(at, 1.7, 6), (.040, .064, .135), (.056, .088, .178)), Roughness=N.math('ADD', .74, N.math('MULTIPLY', N.noise(at, 5, 4), .16)), Normal=N.bump(N.math('ADD', N.noise(at, 260, 4, .6), N.math('MULTIPLY', N.noise(at, 4, 3), 1.5)), .28, .0012)))(N('TexCoord').outputs['Object']))
    trim = surface('trim', (.060, .092, .180), .45, grain=(700, .2), wear=.5, worn=(.25, .30, .38), dust=.6); stone = surface('sill stone', (.30, .31, .33), .42, grain=(260, .15), blotch=.2, dust=.5)
    lo, hi = .62, 3.0
    for s in (-1, 1): box('wall', (4, .24, 4.4), (s * (X + 2), WALL + .12, 2.2), plaster); box('skirting', (4, .016, .11), (s * (X + 2), WALL - .008, .055), trim, bevel=.004)
    box('under', (2 * X, .24, lo), (0, WALL + .12, lo / 2), plaster); box('skirting', (2 * X, .016, .11), (0, WALL - .008, .055), trim, bevel=.004); slab('sill', (2 * X + .10, .27, .032), (0, WALL + .065, lo + .006), stone, .004, .003)
    for i, x in enumerate(bars):
        edge = i in (0, len(bars) - 1); w = .062 if edge else .050; box('bar', (w, .070, 2.6), (x, WALL + .10, 1.9), M['frame'], bevel=.004); box('bead', (w * .52, .020, 2.6), (x, WALL + .058, 1.9), M['frame'], bevel=.003)
        for s in (-1, 1): box('gasket', (.005, .012, 2.6), (x + s * (w / 2 + .002), WALL + .088, 1.9), M['rubber'])
    box('bottom rail', (2 * X, .070, .07), (0, WALL + .10, lo + .050), M['frame'], bevel=.004); box('gasket', (2 * X, .012, .006), (0, WALL + .088, lo + .088), M['rubber'])
    box('handle', (.018, .012, .06), (bars[1] + .002, WALL + .044, 1.18), M['alu'], bevel=.004); box('lever', (.016, .014, .12), (bars[1] + .002, WALL + .030, 1.135), M['alu'], bevel=.005)
    linen = shader('linen', lambda N: (lambda at: (lambda c, b: N('MixShader', .42, N('BsdfPrincipled', Base_Color=c, Roughness=.95, Sheen_Weight=.3, Normal=b).outputs[0], N('BsdfTranslucent', c, Normal=b).outputs[0]).outputs[0])(N.mix(N.noise(N.scaled(at, (900, 900, 40)), 1, 3), (.13, .16, .23), (.23, .27, .36)), N.bump(N.math('ADD', N.noise(N.scaled(at, (1400, 1, 60)), 1, 2), N.noise(N.scaled(at, (60, 1, 1400)), 1, 2)), .35, .0008)))(N('TexCoord').outputs['Object']))
    for s in (-1, 1):
        v = []; nx, nz = 150, 40; rnd = random.Random(5 + s); wide = .40 if X > 1.5 else .30
        for j in range(nz + 1):
            t = j / nz; z = .015 + 2.95 * (1 - t); gather = 1 - .06 * np.sin(t * np.pi)
            for i in range(nx + 1): u = i / nx; ph = u * 2 * np.pi * 7.5 + .5 * np.sin(u * 9 + s); amp = .026 + .012 * np.sin(u * 13 + s * 2) + .008 * t; v.append((s * (X - .10 + wide * u * gather + .010 * np.sin(ph * 2 + t * 2)), WALL - .075 + amp * np.sin(ph + .35 * np.sin(t * 5 + u * 6)), z))
        o = add('curtain', mesh('curtain', v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]), linen); o.modifiers.new('t', 'SOLIDIFY').thickness = .0012
    floor = add('floor', mesh('floor', [(-6, -4, 0), (6, -4, 0), (6, WALL + .1, 0), (-6, WALL + .1, 0)], [(0, 1, 2, 3)], False), walnut('floor', .14, 1.35, .42))


def room(layout):
    v = VIEW[layout]; wide = layout == 'wide'; M = materials(); L = {'wall': [], 'desk': []}; seen = set(bpy.data.objects)
    def layer(k): nonlocal seen; now = set(bpy.data.objects); L[k] += list(now - seen); seen = now
    X = 2.02 if wide else .98; window(X, [-X, -.72, 1.17, X] if wide else [-X, .57, X], M)
    if wide: shelf(M, -2.86)
    layer('wall')
    W = 3.5 if wide else 2.3; slab('desk', (W, .98, .038), (0, -.20, TOP - .019), M['wood'], .012, .005, corner=4)
    for s in (-1, 1):
        for y in (-.60, .20): box('leg', (.05, .05, TOP - .038), (s * (W / 2 - .12), y, (TOP - .038) / 2), M['steel'], bevel=.006)
    box('rail', (W - .3, .03, .07), (0, .20, TOP - .075), M['steel'], bevel=.005)
    corners = {n: monitor(n, *a, M) for n, *a in SCREENS[layout]}
    if wide:
        slab('desk mat', (.84, .31, .0032), (.075, -.42, TOP + .0016), M['felt'], .012, .0012); hem = outline(.828, .298, .010, 4); tube('hem', [(.075 + a, -.42 + b, TOP + .0032) for a, b in hem + hem[:1]], .0005, M['stitch'], res=2)
        keyboard(-.02, -.415, M); mouse(.265, -.42, M); mug(.575, -.285, M); tumbler(-.405, -.235, M); headphones(-.62, -.46, 14, M); notebook(.82, -.475, -14, M); phone(.605, -.50, 9, M); lamp(-1.40, .03, M); plant(1.42, .0, TOP, M, 1.05)
        for i in range(2): slab('paper', (.148, .210, .0002), (.815 + .004 * i, -.468, TOP + .0002 + i * .0003), M['paper'], .001, .00005, (0, 0, np.radians(-6 - 5 * i)))
        # the webcam on the middle monitor
        box('webcam', (.062, .026, .024), (0, .004, 1.065 + .2055 + .0205), M['shell'], bevel=.010); lathe('lens', curve([(0, .003), (.006, .003), (.0085, .001), (.009, -.002)]), (0, -.0095, 1.2915), M['screen'], None, 32, (np.pi / 2, 0, 0))
    else:
        mug(.545, -.40, M); phone(-.50, -.46, 14, M); notebook(-.62, -.10, 9, M); plant(.63, .08, TOP, M, .86, 11, 3); lamp(-.66, .12, M, (.17, -.13), 70)
    ring = lathe('coffee ring', [(.0335, 0), (.0365, 0)], (.70 if wide else .43, -.335 if wide else -.50, TOP + .0002), shader('stain', lambda N: N('MixShader', N.math('MULTIPLY', N.ramp(N.noise(N('TexCoord').outputs['Object'], 45, 4), (.42, 0), (.62, 1)), .5), N('BsdfTransparent').outputs[0], N('BsdfPrincipled', Base_Color=(.012, .006, .003), Roughness=.5).outputs[0]).outputs[0]))
    layer('desk')
    # What is outside lights the room: the city itself for reflections, and the sky it gives as a soft source in the window
    k = v['view'] / v['far']; D = 60; path = f'{OUT}/{layout}-outside.exr'
    if os.path.exists(path):
        s = sheet('city', D * k * v['aspect'], D * k, (0, D - v['far'], v['eye'] + (v['horizon'] - .5) * D * k), picture('city', path, 2.2)); s.visible_camera = False
    area((0, WALL + .34, 1.9), (0, -.3, .8), 230 if wide else 140, (.42, .65, 1), (3.7 if wide else 1.8, 2.1), False)
    # a soft return from the room behind the camera, and the warm key from the lamp's side
    area((.9, -2.6, 2.5), (0, 0, .9), 30 if wide else 22, (.62, .76, 1), (2.4, 1.4)); area((-2.1 if wide else -1.5, -1.5, 2.0), (-.2, -.1, .85), 30 if wide else 24, (1, .70, .44), (.7, .7))
    environment('interior', .20, 1.2, (.55, .72, 1.0)); return L, corners


if __name__ == '__main__':
    layout, part = sys.argv[1:3]; h = int(sys.argv[3]) if len(sys.argv) > 3 else 500; n = int(sys.argv[4]) if len(sys.argv) > 4 else 32; v = VIEW[layout]
    bpy.ops.wm.read_factory_settings(use_empty=True); cam = camera(v); out = f'{OUT}/{layout}-{part.replace(":", "-")}.png'
    if part == 'outside':
        import city; city.toronto(layout, v); render(out, h, n, v['aspect'], False, exr=True)
    elif part.startswith('gloves'):
        G.build((0, 0, 0)); cam.data.shift_y = 0; cam.data.dof.use_dof = False; cam.data.angle_y = 2 * np.arctan(.36 / 2.6); cam.location = (0, -2.6, -.27)
        # one warm lamp high on the left for the form, a tall soft window behind on the right for the edges, and very little from anywhere else
        area((-.95, -.95, .75), (0, 0, -.28), 29, (1, .85, .70), (.26, .42)); area((.85, .62, .10), (.05, 0, -.30), 20, (.46, .70, 1), (.35, 1.3)); area((-.9, .7, .2), (0, 0, -.3), 9, (.50, .72, 1), (.4, 1)); area((.35, -1.9, -.2), (0, 0, -.35), 6, (1, .90, .80), (.9, .9)); environment('interior', .10, 1.2, (.7, .82, 1)); 
        if ':' in part: at, to, view = GLOVES[part[7:]]; cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle_y = 2 * np.arctan(view / 2 / (Vector(to) - Vector(at)).length)
        render(out, h, n, .9, ':' not in part)
    else:
        L, corners = room(layout); s = bpy.context.scene; s.render.resolution_y = h; s.render.resolution_x = round(h * v['aspect'] / 2) * 2; bpy.context.view_layer.update()
        if part.startswith('angle:'):
            at, to, lens = ANGLES[part[6:]]; cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.shift_y = 0; cam.data.lens = lens; cam.data.dof.focus_distance = (Vector(to) - Vector(at)).length; cam.data.dof.aperture_fstop = 11
            for o in bpy.data.objects:
                if o.name.startswith('city'): o.visible_camera = True
            render(out, h, n, 1.5, False); sys.exit()
        # measured from the middle of the picture and its top edge, in picture heights
        J = {k: [[round((project(s, cam, c).x - .5) * v['aspect'], 5), round(1 - project(s, cam, c).y, 5)] for c in q] for k, q in corners.items()}; json.dump(dict(view=v, wall=round(WALL + .08 + v['far'], 2), screens=J), open(f'{OUT}/{layout}.json', 'w'))
        if part in ('panes', 'shine'):
            # only what the glass mirrors: everything else is there to be reflected, but not seen
            X = 2.02 if layout == 'wide' else .98; M = shader('mirror', lambda N: dict(Base_Color=(0, 0, 0), Roughness=.02 if part == 'panes' else .16, IOR=1.5, Normal=N.bump(N.noise(N('TexCoord').outputs['Object'], 2.2, 2), .02, .02)))
            for o in bpy.data.objects:
                o.visible_camera = False
                if part == 'panes' and o.type == 'LIGHT': o.visible_glossy = False
            if part == 'panes': sheet('pane', 2 * X, 2.6, (0, WALL + .09, 1.95), M)
            else:
                for q in corners.values(): add('front', mesh('front', [c + (cam.location - c).normalized() * .002 for c in q], [(3, 2, 1, 0)], False), M)
            render(out, h, n, v['aspect'], look='None'); sys.exit()
        for k in L:
            for o in L[k]: o.visible_camera = k == part or part == 'all'
        render(out, h, n, v['aspect'], part != 'all')
