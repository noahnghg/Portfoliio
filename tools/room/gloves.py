"""A pair of laced boxing gloves and two handwraps on a hook. The gloves are distance fields, meshed once and then finished in Blender."""
import bpy, numpy as np
from mathutils import Vector, Matrix, noise
from skimage.measure import marching_cubes
from kit import *

def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(q,c,r):
    p=q-np.array(c); r=np.array(r); a=np.linalg.norm(p/r,axis=-1); b=np.linalg.norm(p/(r*r),axis=-1); return a*(a-1)/np.maximum(b,1e-6)
def cap(q,a,b,ra,rb):
    a=np.array(a,float); b=np.array(b,float); ab=b-a; t=np.clip(((q-a)@ab)/(ab@ab),0,1); return np.linalg.norm(q-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
# Glove space: z up the wrist, the knuckles below, y out of the back of the hand, x towards the thumb. One unit is 11 cm.
def block(q, c, r, n=2.5):
    """An ellipsoid with fuller corners, like padding pressed into a shape."""
    p = np.abs(q - np.array(c)) / np.array(r); return ((p ** n).sum(-1) ** (1 / n) - 1) * min(r)
def body(q):
    k = block(q, (-.03, .06, -.80), (.60, .47, .62), 2.6); tip = block(q, (-.02, -.26, -.70), (.54, .30, .50), 2.4); palm = cap(q, (-.02, .0, -.30), (0, 0, .34), .49, .40)
    d = smin(smin(k, tip, .10), palm, .24); d = smin(d, ell(q, (0, -.36, -.12), (.40, .15, .24)), .09)
    # the fold where the fingers curl, and creases where the wrist bends
    d = d + .035 * np.exp(-((q[..., 2] + .36) / .035) ** 2) * (q[..., 1] < -.1) + .011 * np.sin(q[..., 2] * 34 + 3 * np.sin(q[..., 0] * 5)) * np.exp(-((q[..., 2] - .06) / .16) ** 2); return d
def thumb(q): return smin(cap(q, (.32, -.06, .02), (.60, -.14, -.42), .20, .235), cap(q, (.60, -.14, -.42), (.50, -.22, -.90), .235, .205), .09)
END = 1.20
def cuffr(z): return .405 + .03 * z + .045 * np.clip((z - .25) / .95, 0, 1)
def cuff(q):
    r = np.sqrt(q[..., 0] ** 2 + (q[..., 1] * 1.10) ** 2) + .006 * np.sin(q[..., 2] * 9 + q[..., 0] * 4); d = smax(r - cuffr(q[..., 2]), np.abs(q[..., 2] - (END + .22) / 2) - (END - .22) / 2, .05)
    slit = smax(smax(np.abs(q[..., 0]) - .055, q[..., 1] + .12, .02), .36 - q[..., 2], .02); return smax(d, -slit, .03)
def seam(z): return -.02 - .10 * np.sin(z * 2.2)
def shell(q):
    d = smin(smin(body(q), thumb(q), .03), cuff(q), .03)
    for s, w in ((np.abs(q[..., 1] - seam(q[..., 2])), .012), (np.abs(q[..., 2] - .24), .012)): d = np.where(d < .06, d + .020 * np.exp(-(s / w) ** 2), d)
    return d
def solid(f,lo,hi,h,name):
    lo,hi=np.array(lo,float),np.array(hi,float); n=np.ceil((hi-lo)/h).astype(int)+1
    G=np.stack(np.meshgrid(*[lo[i]+h*np.arange(n[i]) for i in range(3)],indexing='ij'),-1)
    v,t,_,_=marching_cubes(f(G),0,spacing=(h,)*3); return mesh(name,v+lo,t[:,::-1])
def hit(x,z,side,f=shell):
    """Where a line along y meets the glove, on the palm (-1) or the back (1)."""
    y=np.linspace(1.2*side,0,400); d=f(np.stack([np.full(400,x),y,np.full(400,z)],-1)); i=np.argmax(d<0); return Vector((x,float(y[i]),z))
def leather(N):
    """Red cowhide: a pebbled grain, creases, colour worn thin over the knuckles and gloss that comes and goes."""
    at = N('TexCoord').outputs['Object']; z = N('SeparateXYZ', at).outputs[2]; grain = N('TexVoronoi', at, Scale=46, opt=dict(feature='SMOOTH_F1')).outputs[0]; crease = N('TexVoronoi', N('VectorMath', at, N('TexNoise', at, Scale=4, Detail=4).outputs[1], opt=dict(operation='ADD')).outputs[0], Scale=5.5, opt=dict(feature='DISTANCE_TO_EDGE')).outputs[0]
    lines = N.math('MULTIPLY', N.ramp(crease, (0, 1), (.045, 0)), N.ramp(N.noise(at, 2.2, 4), (.42, 0), (.6, 1))); blotch = N.noise(at, 2.6, 7, .62, .5)
    c = N.mix(blotch, (.20, .006, .009), (.42, .016, .016)); c = N.mix(N.math('MULTIPLY', lines, .32), c, (.10, .004, .006))
    low = N.ramp(N('MapRange', z, From_Min=-1.45, From_Max=-.75).outputs[0], (0, 1), (1, 0)); scuff = N.math('MULTIPLY', N.ramp(N.noise(N.scaled(at, (6, 6, 16)), 1, 8, .72), (.52, 0), (.68, 1)), N.math('ADD', N.math('MULTIPLY', low, .75), .10)); c = N.mix(N.math('MULTIPLY', scuff, .55), c, (.52, .15, .12))
    rough = N.math('ADD', N.math('ADD', .30, N.math('MULTIPLY', N.ramp(N.noise(at, 5, 6, .65), (.35, 0), (.7, 1)), .20)), N.math('MULTIPLY', scuff, .28))
    return dict(Base_Color=c, Roughness=rough, Coat_Weight=.16, Coat_Roughness=.22, Normal=N.bump(N.math('ADD', N.math('MULTIPLY', grain, .5), N.math('ADD', N.math('MULTIPLY', lines, -.6), N.math('MULTIPLY', N.noise(at, 3.5, 3), 1.6))), .55, .0016))
def cotton(N):
    """Woven tape with a stitched edge, a little grey from use."""
    uv = N('SeparateXYZ', N('TexCoord').outputs['UV']).outputs; at = N('TexCoord').outputs['Object']; a, b = N.math('MULTIPLY', uv[0], 120), N.math('MULTIPLY', uv[1], 950)
    weave = N.math('MULTIPLY', N.math('SINE', N.math('ADD', a, b)), N.math('SINE', N.math('SUBTRACT', a, b))); edge = N.ramp(N.math('ABSOLUTE', N.math('SUBTRACT', N.math('ABSOLUTE', N.math('SUBTRACT', uv[0], .5)), .42)), (0, 1), (.02, 0))
    c = N.mix(N.noise(at, 14, 6, .6), (.34, .29, .21), (.68, .62, .50)); c = N.mix(N.math('MULTIPLY', edge, .4), c, (.30, .27, .22)); n = N.bump(N.math('ADD', N.math('MULTIPLY', weave, .5), N.math('MULTIPLY', edge, -1)), 1, .0012)
    return N('MixShader', .22, N('BsdfPrincipled', Base_Color=c, Roughness=.95, Sheen_Weight=.25, Normal=n).outputs[0], N('BsdfTranslucent', c, Normal=n).outputs[0]).outputs[0]

def build(hook,scale=.112):
    red = shader('leather', leather); white = surface('cuff text', (.66, .64, .58), .5, grain=(60, .3), wear=.0); lace = surface('lace', (.58, .55, .48), .9, grain=(300, .8), blotch=.05); wrap = shader('wrap', cotton)
    metal = surface('eyelet', (.55, .52, .46), .28, 1, blotch=.2); lining = surface('lining', (.03, .03, .035), .95, grain=(200, .8)); edge = surface('piping', (.55, .53, .47), .55, grain=(90, .4)); thread = surface('thread', (.62, .58, .50), .8)
    root=bpy.data.objects.new('gloves',None); bpy.context.collection.objects.link(root); root.location=hook
    data=solid(shell,(-.75,-.75,-1.55),(.95,.75,1.42),.0145,'glove'); data.materials.append(red)
    for side,(yaw,lean,drop,x,y) in ((1,(176,-8,2.16,-.60,0)),(-1,(-24,9,2.46,.60,-.30))):
        g=bpy.data.objects.new('glove',data); bpy.context.collection.objects.link(g); g.parent=root
        g.modifiers.new('s','SUBSURF').render_levels=1
        flip=Matrix.Scale(side,4,(1,0,0)); M=Matrix.Translation(Vector((x,y,-drop))*scale)@Matrix.Rotation(np.radians(lean),4,'Y')@Matrix.Rotation(np.radians(yaw),4,'Z')@Matrix.Scale(scale,4)@flip
        g.matrix_local=M
        # inside of the cuff and its white binding
        bm=bpy.data.meshes.new('mouth'); r=cuffr(END)-.03; k=48
        bm.from_pydata([(r*np.cos(a),r*np.sin(a)/1.10,END+.012) for a in np.linspace(0,2*np.pi,k,endpoint=False)],[],[tuple(range(k))]); o=bpy.data.objects.new('mouth',bm); bpy.context.collection.objects.link(o); o.parent=g; bm.materials.append(lining)
        ring=[(cuffr(END)*np.cos(a)*.975,cuffr(END)*np.sin(a)/1.10*.975,END+.002) for a in np.linspace(-np.pi/2+.18,1.5*np.pi-.18,40)]; tube('binding',ring,.035,edge,g)
        # laces on the palm side: eyelets down both sides of the slit, crossed, and pulled up to the hook
        rows=np.linspace(.40,END-.12,6); L=[hit(-.13,z,-1)+Vector((0,-.012,0)) for z in rows]; R=[hit(.13,z,-1)+Vector((0,-.012,0)) for z in rows]
        for p in L+R:
            bpy.ops.mesh.primitive_torus_add(major_radius=.030,minor_radius=.011,major_segments=24,minor_segments=10); e=bpy.context.object; e.parent=g; e.location=p; e.rotation_euler=(np.pi/2,0,0); e.data.materials.append(metal)
        for i in range(5):
            for a,b,h in ((L[i],R[i+1],.030),(R[i],L[i+1],.055)):
                m=(a+b)/2+Vector((0,-h,0)); tube('lace',[a+Vector((0,.02,0)),a+Vector((0,-.03,0)),m,b+Vector((0,-.03,0)),b+Vector((0,.02,0))],.017,lace,g)
        tube('lace',[L[0],(L[0]+R[0])/2+Vector((0,-.05,0)),R[0]],.017,lace,g)
        inv=M.inverted()
        for p,off in ((L[-1],-.05),(R[-1],.05)):
            top=inv@Vector((off*scale,-.02*scale,0)); mid=(p+top)/2+Vector((off*.8,-.10,-.02)); tube('lace',[p+Vector((0,.02,0)),p+Vector((0,-.05,.05)),mid,top+Vector((0,0,-.25)),top],.017,lace,g)
        # stitches on both sides of the welt that runs round the hand
        for e in (-1, 1):
            for off in (-.034, .034):
                pts = []
                for z in np.arange(-1.36, .20, .052):
                    x_ = np.linspace(1.3 * e, 0, 400); y_ = seam(z) + off; d_ = shell(np.stack([x_, np.full(400, y_), np.full(400, z)], -1)); n_ = np.argmax(d_ < 0)
                    if d_[n_] < 0: pts.append(Vector((float(x_[n_]) + .004 * e, y_, z)))
                for a_, b_ in zip(pts, pts[1:]):
                    if (a_ - b_).length < .16: tube('stitch', [a_.lerp(b_, .18), a_.lerp(b_, .5) + Vector((.004 * e, 0, 0)), a_.lerp(b_, .82)], .0062, thread, g, 1)
        # his name on the back of the cuff
        t=bpy.data.curves.new('name','FONT'); t.body='NOAH'; t.size=.25; t.align_x='CENTER'; t.align_y='CENTER'; t.space_character=1.12; t.resolution_u=6
        tmp=bpy.data.objects.new('tmp',t); bpy.context.collection.objects.link(tmp); t.extrude=.02
        bpy.context.view_layer.update(); tm=bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(tmp)
        import bmesh; bm=bmesh.new(); bm.from_mesh(tm); bmesh.ops.triangulate(bm,faces=bm.faces)
        for _ in range(6):
            long=[e for e in bm.edges if e.calc_length()>.035]
            if not long: break
            bmesh.ops.subdivide_edges(bm,edges=long,cuts=1); bmesh.ops.triangulate(bm,faces=bm.faces)
        bm.to_mesh(tm); bm.free()
        for v in tm.vertices:
            x0,z0,up=v.co.x,v.co.y,v.co.z; s=hit(-x0*side,.72+z0,1); v.co=Vector((s.x,s.y+.004+max(0,up)*.4,s.z))
        tm.materials.append(white); n=bpy.data.objects.new('name',tm); bpy.context.collection.objects.link(n); n.parent=g
    # handwraps: one long strip over the hook, one rolled up under it
    def strip(x0, l, sway, ph, y, twist):
        """One end of a wrap: gathered where it goes over the hook, then falling open, turning as it hangs and curling at the end."""
        k, W = 90, .205; v = []; f = []; uv = []
        for i in range(k + 1):
            t = i / k; w = W * (.30 + .70 * min(1, t * 2.6) ** .7); cx = x0 * (1 - np.exp(-t * 5.5)) + sway * np.sin(t * 6 + ph) * t; cy = y * min(1, t * 5) + .12 * np.sin(t * 5.2 + ph * 2) * t + .16 * max(0, t - .86) ** 1.2 * 7; cz = .10 * np.sqrt(max(0, 1 - (t * 14) ** 2)) - l * t; tw = twist * (.5 * np.sin(t * 3.4 + ph) + .5 * t)
            for j in range(13):
                a = j / 12 * 2 - 1; fold = (.055 * np.sin(a * 5 + ph + t * 3) + .018 * np.sin(a * 11 + t * 9)) * (1 - .72 * min(1, t * 1.8)) + .006 * np.sin(t * 70 + a * 3); q = Vector((a * 1.1 + ph, t * 5.5 + ph * 3, ph)); fold += (.075 * noise.noise(q * 1.3) + .035 * noise.noise(q * 3.1)) * min(1, t * 3); cup = .05 * (a * a - .4) * np.sin(t * 7 + ph)
                v.append(((cx + a * w * np.cos(tw) - (fold + cup) * np.sin(tw)) * scale, (cy + a * w * np.sin(tw) + (fold + cup) * np.cos(tw)) * scale, (cz + .10 * a * max(0, t - .9) * 5 + .012 * np.sin(a * 3 + t * 11)) * scale)); uv.append((j / 12, t * l / 5))
        f = [(i * 13 + j, i * 13 + j + 1, i * 13 + j + 14, i * 13 + j + 13) for i in range(k) for j in range(12)]; m = mesh('wrap', v, f); u = m.uv_layers.new()
        for q in m.loops: u.data[q.index].uv = uv[q.vertex_index]
        o = add('wrap', m, wrap, parent=root); q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = .0011; o.modifiers.new('s', 'SUBSURF').render_levels = 1
    strip(-.86, 4.5, .22, .4, .40, 2.3); strip(-.30, 5.1, .20, 2.6, .66, -2.0); strip(.92, 4.8, .20, 1.3, .52, 2.1)
    bpy.ops.mesh.primitive_cylinder_add(radius=.007,depth=.16); h=bpy.context.object; h.parent=root; h.location=(0,.05,.004); h.rotation_euler=(np.pi/2,0,0); h.data.materials.append(metal)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.013); h=bpy.context.object; h.parent=root; h.location=(0,-.03,.004); h.data.materials.append(metal)
    return root
