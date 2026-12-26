"""
Toronto from the lake at dusk, with company offices on the waterfront. The picture says where things stand, not a map:
sights.json gives places and heights in picture heights, and every building is sized to match from where it stands.
"""
import json, os, random, numpy as np
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); SIGHTS = json.load(open(HERE + '/sights.json')); UP = 11.5  # the room is on the fourth floor
HAZE = (.075, .150, .30)


def hazed(N, s, reach=3300):
    """Air between here and there: far things fade towards the sky at the horizon."""
    f = N.math('SUBTRACT', 1, N.math('EXPONENT', N.math('DIVIDE', N('CameraData').outputs['View Distance'], -reach)))
    return N('MixShader', f, s, N('Emission', HAZE, 1).outputs[0]).outputs[0]


def solid(name, color, rough=.6, metal=0): return shader(name, lambda N: hazed(N, N('BsdfPrincipled', Base_Color=N.mix(N.noise(N('TexCoord').outputs['Object'], .12, 5), tuple(x * .75 for x in color), tuple(x * 1.2 for x in color)), Roughness=rough, Metallic=metal).outputs[0]))


def facade(seed, glass, wall, share, cw=1.6, ch=3.7, sill=.30, mull=.07, warm=.72, floors=.35, power=1.0, slabs=0):
    """Curtain wall, by the metre: sheets of glass that each lean a hair differently, spandrels, mullions, and rooms with the light on."""
    cw, ch = cw * .66, ch * .66  # the picture brings the city closer than it is
    def build(N):
        uv = N('SeparateXYZ', N('TexCoord').outputs['UV']).outputs; a, b = N.math('DIVIDE', uv[0], cw), N.math('DIVIDE', uv[1], ch); fa, fb = N.math('FRACT', a), N.math('FRACT', b); ca, cb = N.math('FLOOR', a), N.math('FLOOR', b)
        cell = N('TexWhiteNoise', N('CombineXYZ', ca, cb, seed).outputs[0]).outputs; room = N('TexWhiteNoise', N('CombineXYZ', N.math('FLOOR', N.math('DIVIDE', a, 3)), cb, seed + 5).outputs[0]).outputs; floor = N('TexWhiteNoise', N('CombineXYZ', cb, seed, 3).outputs[0]).outputs[0]
        def within(x, lo, hi): return N.math('MULTIPLY', N.math('GREATER_THAN', x, lo), N.math('LESS_THAN', x, hi))
        pane = N.math('MULTIPLY', within(fa, mull, 1 - mull), within(fb, sill, .93))
        chance = N.math('MULTIPLY', share, N.math('ADD', .35, N.math('MULTIPLY', N.ramp(floor, (floors, .2), (1, 1)), 2.6))); on = N.math('LESS_THAN', room[0], chance); some = N.math('GREATER_THAN', cell[0], .22); lit = N.math('MULTIPLY', N.math('MULTIPLY', on, some), pane)
        tone = N.ramp(N('SeparateXYZ', room[1]).outputs[1], (0, (1, .58, .26)), (warm, (1, .74, .46)), (min(.99, warm + .05), (.72, .86, 1)))
        deep = N.math('ADD', .35, N.math('MULTIPLY', N.ramp(fb, (sill, .15), (.93, 1)), .9)); vary = N.math('ADD', .25, N.math('MULTIPLY', N('SeparateXYZ', cell[1]).outputs[0], .95)); clutter = N.math('ADD', .55, N.math('MULTIPLY', N.noise(N('CombineXYZ', N.math('MULTIPLY', uv[0], 1.3), N.math('MULTIPLY', uv[1], 1.1), seed).outputs[0], 1, 3), .9))
        e = N.math('MULTIPLY', N.math('MULTIPLY', lit, power), N.math('MULTIPLY', N.math('MULTIPLY', deep, vary), clutter))
        # each sheet of glass tilts a little, which breaks up what it mirrors
        tilt = N('VectorMath', N('VectorMath', cell[1], (.5, .5, .5), opt=dict(operation='SUBTRACT')).outputs[0], (.035, .035, .035), opt=dict(operation='MULTIPLY')).outputs[0]; nrm = N('VectorMath', N('VectorMath', N('NewGeometry').outputs['Normal'], tilt, opt=dict(operation='ADD')).outputs[0], opt=dict(operation='NORMALIZE')).outputs[0]
        gl = N('BsdfPrincipled', Base_Color=N.mix(N('SeparateXYZ', cell[1]).outputs[2], tuple(x * .7 for x in glass), tuple(x * 1.25 for x in glass)), Roughness=.09, Metallic=.55, Normal=nrm, Emission_Color=tone, Emission_Strength=e).outputs[0]
        stain = N.noise(N('CombineXYZ', uv[0], N.math('MULTIPLY', uv[1], .12), seed).outputs[0], .5, 5); w = N.mix(stain, tuple(x * .7 for x in wall), tuple(x * 1.15 for x in wall))
        if slabs: w = N.mix(N.math('LESS_THAN', fb, .12), w, (.42, .44, .48))
        return hazed(N, N('MixShader', pane, N('BsdfPrincipled', Base_Color=w, Roughness=.55).outputs[0], gl).outputs[0])
    return shader('facade', build)


def toronto(layout, v):
    k = v['view'] / v['far']; rnd = random.Random(11); hor = v['horizon']; wide = layout == 'wide'; S = SIGHTS[layout]; count = [0]
    at = lambda px, d: px * d * k; high = lambda py, d: (hor - py) * d * k + UP  # metres above the ground
    roof = solid('roof', (.055, .065, .085), .8); steel = solid('steel', (.16, .19, .24), .4, .6); beacon = glow('beacon', (1, .10, .06), 22); pale = solid('pale stone', (.42, .45, .50))

    def prism(outline_, z0, z1, m, cap=roof):
        """Walls over a plan, with UV in metres along the wall and up it, and a flat roof."""
        n = len(outline_); V = [(x, y, z - UP) for z in (z0, z1) for x, y in outline_]; F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; d = mesh('tower', V, F, False); u = d.uv_layers.new(); run = 0
        for i in range(n):
            (x0, y0), (x1, y1) = outline_[i], outline_[(i + 1) % n]; l = float(np.hypot(x1 - x0, y1 - y0))
            for j, c in enumerate(((run, z0), (run + l, z0), (run + l, z1), (run, z1))): u.data[i * 4 + j].uv = c
            run += l + 7.3
        o = add('tower', d, m); add('roof', mesh('roof', [(x, y, z1 - UP) for x, y in outline_], [tuple(range(n))], False), cap); return o
    def plan(x, y, w, d, cut=0): return [(x + a * w, y + b * d) for a, b in (((-.5, 0), (.5, 0), (.5, 1), (-.5, 1)) if not cut else ((-.5 + cut, 0), (.5 - cut, 0), (.5, cut), (.5, 1 - cut), (.5 - cut, 1), (-.5 + cut, 1), (-.5, 1 - cut), (-.5, cut)))]
    def crown(x, y, w, d, z, bright=True):
        """What stands on every real roof: a parapet, plant rooms, cooling units, a mast."""
        for s in ((x, y + .3, w + .5, .6), (x, y + d - .3, w + .5, .6), (x - w / 2, y + d / 2, .6, d), (x + w / 2, y + d / 2, .6, d)): box('parapet', (s[2], s[3], 1.6), (s[0], s[1], z + .8 - UP), steel)
        a, b = w * rnd.uniform(.35, .6), rnd.uniform(4, 7); off = rnd.uniform(-.15, .15) * w; box('plant room', (a, d * .5, b), (x + off, y + d * .5, z + b / 2 - UP), roof)
        for _ in range(rnd.randint(2, 4)): q = rnd.uniform(1.5, 3); box('unit', (q * 1.5, q, q), (x + rnd.uniform(-.38, .38) * w, y + d * .25, z + q / 2 - UP), steel)
        if bright and rnd.random() < .5: m = rnd.uniform(8, 20); tube('mast', [(x + off, y + d * .5, z + b - UP), (x + off, y + d * .5, z + b + m - UP)], .28, steel, res=1); lathe('beacon', [(0, -.6), (.6, 0), (0, .6)], (x + off, y + d * .5, z + b + m - UP), beacon, n=8)
    def tower(px, top, w, d, glass=(.05, .10, .20), wall=(.10, .13, .18), share=.2, cut=0, steps=0, mast=True, **kw):
        count[0] += 1; x, W, H = at(px, d), w * d * k, high(top, d); D = W * rnd.uniform(.7, .95); m = facade(count[0] * 3.7, glass, wall, share, **kw)
        if steps: h2 = H * (1 - .10 * steps); prism(plan(x, d, W, D, cut), 0, h2, m); W2 = W * .74; prism(plan(x + W * .06, d + D * .1, W2, D * .74, cut), h2, H, m); crown(x + W * .06, d + D * .1, W2, D * .74, H)
        else: prism(plan(x, d, W, D, cut), 0, H, m); crown(x, d, W, D, H, mast)
        return x, W, H, D

    looks = [dict(glass=(.050, .10, .20), wall=(.075, .10, .15)), dict(glass=(.07, .13, .22), wall=(.24, .26, .30), slabs=1, cw=2.4, ch=3.0, sill=.16), dict(glass=(.035, .07, .14), wall=(.17, .15, .145), sill=.42, cw=2.2), dict(glass=(.06, .13, .21), wall=(.12, .15, .19), mull=.04, sill=.18), dict(glass=(.04, .07, .12), wall=(.30, .30, .31), sill=.45, cw=3.0, mull=.2)]
    # the back rows: condominiums with balconies, paler with distance
    n, span = (74, 1.2) if wide else (30, .48)
    for i in range(n): tower(-span + 2 * span * i / (n - 1) + rnd.uniform(-.014, .014), hor - rnd.uniform(.045, .15) * (1 if wide else .8), rnd.uniform(.022, .044), rnd.uniform(950, 1500), share=.16, cut=rnd.choice([0, 0, 0, .12]), steps=rnd.choice([0, 0, 1]), **{'ch': 3.2, **rnd.choice(looks)})

    # the financial district, each after a real building
    def downtown(o, m=1.0):
        t = lambda h: hor - h * m; black = dict(glass=(.014, .018, .028), wall=(.010, .012, .018), sill=.28, cw=1.5)
        tower(o - .150, t(.150), .036, 700, share=.25, **black); tower(o - .100, t(.128), .034, 680, share=.27, **black)                                     # the black TD towers
        tower(o - .052, t(.205), .046, 740, (.10, .14, .20), (.46, .48, .52), .22, cut=.10, sill=.34, mull=.2)                                             # First Canadian Place, white
        tower(o + .012, t(.186), .036, 720, (.06, .05, .06), (.19, .085, .075), .22, steps=1, sill=.38, mull=.18)                                          # Scotia Plaza with its notch
        for i in range(5): tower(o + .050 + i * .0105, t(.096 + .012 * (i % 2)), .0108, 690 - 6 * (i % 2), (.46, .27, .085), (.36, .22, .08), .26, warm=.9)  # the gold folds of Royal Bank Plaza
        tower(o + .118, t(.160), .030, 730, share=.24, **looks[3]); tower(o + .158, t(.122), .034, 700, share=.22, **looks[0])
        d = 640; x = at(o - .20, d); H = high(t(.140), d); W = .030 * d * k; q = 30; V = []                                                                  # the L Tower and its curved back
        for j in range(q + 1): z = H * j / q; b = W * .6 * (j / q) ** 2.6; V += [(x - W / 2, d, z - UP), (x + W / 2 - b * .35, d, z - UP), (x + W / 2 - b * .35, d + W - b, z - UP), (x - W / 2, d + W - b, z - UP)]
        F = [(j * 4 + a, j * 4 + (a + 1) % 4, j * 4 + 4 + (a + 1) % 4, j * 4 + 4 + a) for j in range(q) for a in range(4)]; g = mesh('L', V, F, False); u = g.uv_layers.new()
        for l, i in zip(g.loops, range(len(g.loops))): p = V[l.vertex_index]; u.data[i].uv = (p[0] - x + W + (p[1] - d) * 1.0, p[2] + UP)
        add('L', g, facade(91, (.055, .11, .20), (.13, .16, .21), .2, mull=.05))
    if wide:
        downtown(-.42); rows = ((-.80, .10, .05, 0), (-.73, .14, .036, 4), (-.13, .15, .032, 3), (.26, .15, .036, 4), (.31, .12, .04, 0), (.36, .155, .032, 2), (.42, .10, .045, 1), (.475, .125, .030, 3), (.55, .09, .04, 1), (.735, .12, .036, 0), (.785, .165, .034, 3), (.83, .10, .04, 1))
    else: downtown(-.10, .82); rows = ((.125, .10, .034, 3), (.165, .13, .032, 4), (.21, .09, .036, 0), (.25, .11, .034, 1))
    for i, (px, h, w, l) in enumerate(rows): tower(px, hor - h, w, rnd.uniform(600, 760), share=.22, steps=i % 3 == 1, **looks[l])

    # low streets behind the quay, so the towers don't stand in a field
    for i in range(46 if wide else 20):
        q = 1.15 if wide else .46; px = rnd.uniform(-q, q)
        if any(g['kind'] == 'tower' and g['top'] + g['band'] > hor - .035 and abs(px - g['at']) < g['wide'] / 2 + .04 for g in S['signs']): continue
        tower(px, hor + .012 - rnd.uniform(.006, .034), rnd.uniform(.03, .07), rnd.uniform(330, 470), share=.34, mast=False, **rnd.choice(looks[1:]))

    # the CN Tower: 553 m, the pod at 342 m, the upper pod at 447 m
    px, top = S['tower']; d = 560; x = at(px, d); H = high(top, d); u = H / 553; con = solid('concrete', (.40, .42, .46), .8); pod = solid('pod', (.50, .54, .60), .4)
    legs = [(33, 0), (27, 30), (22, 60), (18, 95), (15, 130), (12.6, 175), (11, 220), (9.8, 275), (9, 330)]
    for a in (np.pi / 2, np.pi / 2 + 2.094, np.pi / 2 + 4.189):
        V = []; c, s = np.cos(a), np.sin(a)
        for r, z in legs: t = 5.2 - 1.6 * z / 330; V += [((c * r - s * t) * u + x, (s * r + c * t) * u + d, z * u - UP), ((c * r + s * t) * u + x, (s * r - c * t) * u + d, z * u - UP), (s * t * u + x, -c * t * u + d, z * u - UP), (-s * t * u + x, c * t * u + d, z * u - UP)]
        add('leg', mesh('leg', V, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(len(legs) - 1) for j in range(4)], False), con)
    def turn(p, m): return lathe('cn', [(r * u, z * u) for r, z in p], (x, d, -UP), m)
    turn([(7, 0), (6.6, 330), (6, 447), (5, 455)], con); turn(curve([(8, 325), (15, 331), (21, 336), (22.4, 341), (22.4, 345), (20, 347)]), pod); turn([(20, 347), (20.5, 351), (19, 352), (19, 356), (15, 360), (12, 365), (8, 367)], pod); turn(curve([(5, 439), (9, 443), (9.8, 447), (9.5, 450), (7, 455), (4, 458)]), pod)
    turn([(4.2, 458), (3.4, 485), (3.2, 486), (2.4, 512), (2.0, 513), (1.5, 538), (.9, 540), (.2, 553)], pod); warm = shader('pod lights', lambda N: hazed(N, N('Emission', (1, .74, .46), N.math('MULTIPLY', N.math('GREATER_THAN', N.noise(N.scaled(N('TexCoord').outputs['Object'], (1, 1, .1)), .9, 2), .42), 2.2)).outputs[0]))
    turn([(20.7, 348.4), (20.7, 350.4)], warm); turn([(19.2, 353), (19.2, 355)], warm); turn([(22.7, 341.5), (22.7, 343.6)], glow('ring', (1, .16, .12), 2.6)); turn([(10, 447.4), (10, 449.2)], glow('ring2', (1, .24, .16), 2.4)); turn([(6.7, 60), (6.7, 325)], shader('shaft', lambda N: N('MixShader', .16, N('BsdfTransparent').outputs[0], N('Emission', (1, .35, .30), .30).outputs[0]).outputs[0])); turn([(0, 551), (2, 553), (0, 555)], beacon)
    if wide:  # Rogers Centre next to it, its roof in ribs
        d2 = 520; x2 = at(px - .128, d2); R = .078 * d2 * k; dome = [(R * np.cos(a), R * .46 * np.sin(a) + high(hor + .004, d2)) for a in np.linspace(0, np.pi / 2, 26)]; white = solid('dome', (.50, .53, .58), .45); rib = solid('rib', (.20, .23, .29)); c = (x2, d2 + R, -UP)
        lathe('dome', dome, c, white); lathe('drum', [(R * 1.02, 0), (R * 1.02, dome[0][1])], c, solid('drum', (.24, .27, .32))); lathe('belt', [(R * 1.03, dome[0][1] * .50), (R * 1.03, dome[0][1] * .80)], c, shader('belt', lambda N: N('Emission', (1, .72, .42), N.math('MULTIPLY', N.noise(N('TexCoord').outputs['Object'], .5, 4), 1.7)).outputs[0]))
        for t in (.16, .32, .48, .64, .80): z = dome[int(t * 25)]; lathe('rib', [(z[0] + .5, z[1] - .25), (z[0] + .5, z[1] + .35)], c, rib)

    # signs: a panel with seams, lit from below, and the logo standing off it, giving its own light
    def sign(g, x, y, W, band, H, pale_):
        def panel(N):
            p = N('SeparateXYZ', N('TexCoord').outputs['Object']).outputs; up = N.ramp(N.math('ADD', N.math('DIVIDE', p[2], band), .5), (0, 1), (1, .50)); a = N.math('ABSOLUTE', N.math('SUBTRACT', N.math('FRACT', N.math('DIVIDE', p[0], W / 7)), .5)); seam = N.ramp(a, (.488, 1), (.499, .74)); pool = N.math('ADD', .80, N.math('MULTIPLY', N.ramp(a, (0, 1), (.5, 0)), .22))
            e = N.math('MULTIPLY', N.math('MULTIPLY', N.math('MULTIPLY', up, seam), pool), N.math('ADD', .86, N.math('MULTIPLY', N.noise(N('TexCoord').outputs['Object'], .25, 4), .24)))
            return N('AddShader', N('Emission', (.93, .95, 1), N.math('MULTIPLY', e, .80)).outputs[0], N('BsdfPrincipled', Base_Color=(.5, .52, .55), Roughness=.4).outputs[0]).outputs[0]
        box('sign', (W, 1.2, band), (x, y, H - band / 2 - UP), shader('panel', panel) if pale_ else solid('dark panel', (.020, .026, .040), .32))
        for z in (H + .1, H - band): box('trim', (W + .5, 1.7, .35), (x, y - .1, z - UP), steel)
        path = f"{HERE}/logos/{g['name']}.png"; im = bpy.data.images.load(path, check_existing=True); w = g['logo'] * y * k; h = w * im.size[1] / im.size[0]; mid = (g['top'] + g['band'] / 2 + .002); sheet('logo', w, h, (x, y - 1.6, (hor - mid) * y * k), picture('logo ' + g['name'], path, 1.05 if pale_ else 1.9))
    for g in S['signs']:
        if g['kind'] != 'tower': continue
        d = 585; x = at(g['at'], d); W = g['wide'] * d * k; H = high(g['top'], d); band = g['band'] * d * k; count[0] += 1; prism(plan(x, d, W, W * .7), 0, H, facade(count[0] * 3.7, (.050, .10, .19), (.085, .11, .16), .30, mull=.05, sill=.24)); crown(x, d, W, W * .7, H, False); sign(g, x, d - .9, W + .4, band, H, g['name'] == 'microsoft')
    # the offices on the waterfront: floors of clear glass with people's evening in them, slabs, fins, a terrace
    d = 275; fronts = []
    def office(x, W, body, d, seed, fl):
        prism(plan(x, d, W, 34), 0, body, facade(seed, (.050, .095, .15), (.13, .155, .19), .62, cw=1.7, ch=fl / .66, sill=.10, mull=.05, floors=.0, power=1.25)); nf = int(body / fl)
        for f in range(nf + 1): box('slab', (W + 1.6, 2.2, .38), (x, d - .5, f * fl - UP + .1), steel)
        for i in range(int(W / 5.4) + 1): box('fin', (.16, 1.0, body), (x - W / 2 + i * W / int(W / 5.4), d - .7, body / 2 - UP), steel)
    for i, g in enumerate(q for q in S['signs'] if q['kind'] == 'office'):
        x = at(g['at'], d); W = g['wide'] * d * k; H = high(g['top'], d); band = g['band'] * d * k; body = H - band; fronts.append((x, W)); fl = body / max(1, round(body / 2.5)); office(x, W, body, d, 200 + i, fl); prism(plan(x, d + .3, W, 34), body, H, steel); sign(g, x, d - .5, W + .6, band, H, True); crown(x, d + 4, W * .9, 26, H, False)
        if g['name'] == 'google':  # a lower wing with a terrace and its trees
            w2 = W * .34; h2 = fl * max(1, round(body * .62 / fl)); x2 = x + W / 2 + w2 / 2; fronts.append((x2, w2)); office(x2, w2, h2, d + 3, 300, fl); box('rail', (w2, .08, 1.1), (x2, d + 2.4, h2 + .8 - UP), steel)

    # the quay: stone, a railing, trees in leaf, lamps and a few boats
    quay = solid('quay', (.12, .13, .15), .85); box('quay', (3000, 1400, 1.9), (0, 262 + 700, -UP + .45), quay); box('lip', (3000, 1.0, .35), (0, 262, -UP + 1.5), pale); reach = 330 if wide else 140
    for z in (.55, 1.05): tube('railing', [(-reach, 262.6, -UP + 1.4 + z), (0, 262.6, -UP + 1.4 + z), (reach, 262.6, -UP + 1.4 + z)], .035, steel, res=1)
    for i in range(int(reach * 2 / 2.6)): box('post', (.07, .07, 1.1), (-reach + i * 2.6, 262.6, -UP + 1.95), steel)
    bark = solid('bark', (.05, .042, .036), .9); leaf = shader('leaves', lambda N: N('MixShader', .3, N('BsdfPrincipled', Base_Color=N.mix(N('ObjectInfo').outputs['Random'], (.040, .075, .038), (.105, .125, .050)), Roughness=.6).outputs[0], N('BsdfTranslucent', (.16, .22, .07)).outputs[0]).outputs[0]); kinds = []; g0 = np.random.default_rng(3)
    for s in range(5):  # leaves in clumps round a few boughs
        boughs = g0.normal(0, 1, (11, 3)) * (1.05, .9, .95) + (0, 0, 4.6); V = []; F = []
        for i in range(2600): c = boughs[g0.integers(11)] + g0.normal(0, .46, 3); a, b = g0.normal(0, 1, (2, 3)); a *= .17 / np.linalg.norm(a); b *= .11 / np.linalg.norm(b); j = len(V); V += [c - a, c + b, c + a, c - b]; F.append((j, j + 1, j + 2, j + 3))
        m = mesh('tree', V, F, False); m.materials.append(leaf); kinds.append(m)
    # warm pools under the lamps, on the trees and the stone
    for i in range(int(reach * 2 / 26)): l = bpy.data.lights.new('pool', 'POINT'); l.energy = 420; l.color = (1, .68, .38); l.shadow_soft_size = .3; add('pool', l, None, (-reach + i * 26, 264.2, -UP + 6.4))
    lampy = glow('street lamp', (1, .72, .42), 40)
    for i in range(150 if wide else 60):
        tx = rnd.uniform(-reach, reach)
        if any(abs(tx - a) < b / 2 + 2 for a, b in fronts) and rnd.random() < (.72 if wide else .9): continue
        ty = rnd.uniform(265.5, 272); o = bpy.data.objects.new('tree', rnd.choice(kinds)); bpy.context.collection.objects.link(o); s = rnd.uniform(.75, 1.25) * (1 if wide else .62); o.location = (tx, ty, -UP + 1.2); o.scale = (s, s, s * rnd.uniform(.9, 1.15)); o.rotation_euler = (0, 0, rnd.uniform(0, 6)); tube('trunk', [(tx, ty, -UP + 1.2), (tx + rnd.uniform(-.2, .2), ty, -UP + 1.2 + 4.2 * s)], .13 * s, bark, res=1)
    for i in range(int(reach * 2 / 13)): x = -reach + i * 13; tube('pole', [(x, 263.6, -UP + 1.4), (x, 263.6, -UP + 5.6)], .06, steel, res=1); lathe('lantern', curve([(0, -.28), (.24, -.1), (.24, .15), (0, .28)]), (x, 263.6, -UP + 5.8), lampy, n=12)
    hull = solid('hull', (.55, .57, .60), .3); cabin = glow('cabin', (1, .72, .42), 1.4)
    for x, y, s in ((-96, 236, 1.0), (118, 228, 1.15), (32, 247, .8)) if wide else ((-38, 240, .8), (30, 246, .7)):
        L = 13 * s; V = [(x + L * a, y + 2.0 * s * b, z * s - UP) for a, b, z in ((-.5, -1, 0), (.36, -1, 0), (.5, 0, 0), (.36, 1, 0), (-.5, 1, 0), (-.52, -1.1, 1.5), (.42, -1.1, 1.7), (.62, 0, 1.9), (.42, 1.1, 1.7), (-.52, 1.1, 1.5))]; add('hull', mesh('hull', V, [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)] + [(5, 6, 7, 8, 9)], False), hull)
        box('cabin', (L * .42, 2.6 * s, 1.3 * s), (x - L * .06, y, 2.3 * s - UP), hull, bevel=.2); box('lights', (L * .36, .1, .5 * s), (x - L * .06, y - 1.33 * s, 2.4 * s - UP), cabin); tube('mast', [(x, y, 3 * s - UP), (x, y, (12 if s != 1.15 else 5) * s - UP)], .06, steel, res=1)
    def lake(N):
        p = N('TexCoord').outputs['Object']; far = N.math('DIVIDE', N('CameraData').outputs['View Distance'], 300); h = N.math('ADD', N.noise(N.scaled(p, (.05, .30, 1)), 1, 3), N.math('ADD', N.math('MULTIPLY', N.noise(N.scaled(p, (.35, 1.3, 1)), 1, 4, .6, .4), .42), N.math('MULTIPLY', N.noise(N.scaled(p, (1.6, 4.5, 1)), 1, 3, .6, .6), .10)))
        calm = N.ramp(N.noise(N.scaled(p, (.004, .016, 1)), 1, 3), (.35, .10), (.65, .26)); return hazed(N, N('BsdfPrincipled', Base_Color=(.006, .016, .032), Roughness=.045, IOR=1.33, Specular_IOR_Level=.8, Normal=N.bump(h, calm, .55)).outputs[0], 5200)
    add('water', mesh('water', [(-2500, -20, 0), (2500, -20, 0), (2500, 3000, 0), (-2500, 3000, 0)], [(0, 1, 2, 3)]), shader('water', lake), (0, 0, -UP))

    # the sky twenty minutes after sunset, with thin cloud that still catches the light
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); N = Nodes(w.node_tree); g = N('TexCoord').outputs['Generated']; s = N('SeparateXYZ', g).outputs
    c = N.ramp(s[2], (0, (.30, .52, .78)), (1, (.006, .016, .062)), (.004, (.84, .54, .38)), (.030, (.58, .50, .54)), (.075, (.22, .36, .60)), (.15, (.060, .155, .37)), (.32, (.016, .048, .155)))
    flat = N('VectorMath', g, N('CombineXYZ', *[N.math('ADD', s[2], .09)] * 3).outputs[0], opt=dict(operation='DIVIDE')).outputs[0]; cloud = N.noise(N.scaled(flat, (.42, .95, 1)), 1.5, 9, .58, .7); f = N.math('MULTIPLY', N.ramp(cloud, (.50, 0), (.74, 1)), N.ramp(s[2], (.01, .35), (.30, .75), (.6, .2)))
    c = N.mix(N.math('MULTIPLY', f, .62), c, N.ramp(s[2], (0, (.95, .62, .50)), (.40, (.10, .15, .27)), (.09, (.50, .42, .50)), (.2, (.20, .25, .40)))); N('OutputWorld', N('Background', c, 1).outputs[0])
