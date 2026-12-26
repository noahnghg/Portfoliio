"""A pair of laced boxing gloves and two handwraps on a hook. The gloves are distance fields, meshed once and then finished in Blender."""
import bpy, numpy as np
from mathutils import Vector, Matrix, noise
from skimage.measure import marching_cubes

def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(q,c,r):
    p=q-np.array(c); r=np.array(r); a=np.linalg.norm(p/r,axis=-1); b=np.linalg.norm(p/(r*r),axis=-1); return a*(a-1)/np.maximum(b,1e-6)
def cap(q,a,b,ra,rb):
    a=np.array(a,float); b=np.array(b,float); ab=b-a; t=np.clip(((q-a)@ab)/(ab@ab),0,1); return np.linalg.norm(q-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
# Glove space: z up the wrist, the knuckles below, y out of the back of the hand, x towards the thumb. One unit is 11 cm.
def body(q):
    k=ell(q,(-.02,.10,-.78),(.62,.50,.66)); tip=ell(q,(-.02,-.24,-.74),(.55,.34,.55)); palm=cap(q,(-.02,.0,-.35),(0,0,.30),.50,.375)
    d=smin(smin(k,tip,.10),palm,.26)
    pad=ell(q,(0,-.36,-.16),(.40,.16,.24)); d=smin(d,pad,.10)
    return d
def thumb(q): return smin(cap(q,(.33,-.06,.02),(.60,-.13,-.42),.19,.225),cap(q,(.60,-.13,-.42),(.46,-.20,-.86),.225,.185),.09)
def cuffr(z): return .375+.03*z+.055*np.clip((z-.25)/1.1,0,1)
def cuff(q):
    r=np.sqrt(q[...,0]**2+(q[...,1]*1.08)**2); d=smax(r-cuffr(q[...,2]),np.abs(q[...,2]-.78)-.56,.05)
    slit=smax(smax(np.abs(q[...,0])-.055,q[...,1]+.12,.02),.36-q[...,2],.02); return smax(d,-slit,.03)
def shell(q):
    d=smin(smin(body(q),thumb(q),.035),cuff(q),.03)
    # welted seams: round the hand, and where the cuff joins
    for s,w in ((np.abs(q[...,1]+.02+.10*np.sin(q[...,2]*2.2)),.012),(np.abs(q[...,2]-.24),.012)):
        d=np.where(d<.06,d+.018*np.exp(-(s/w)**2),d)
    return d
def solid(f,lo,hi,h,name):
    lo,hi=np.array(lo,float),np.array(hi,float); n=np.ceil((hi-lo)/h).astype(int)+1
    G=np.stack(np.meshgrid(*[lo[i]+h*np.arange(n[i]) for i in range(3)],indexing='ij'),-1)
    v,t,_,_=marching_cubes(f(G),0,spacing=(h,)*3); return mesh(name,v+lo,t[:,::-1])
def mesh(name,v,f):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(map(int,x)) for x in f]); m.update(); m.polygons.foreach_set('use_smooth',[True]*len(m.polygons)); return m
def hit(x,z,side,f=shell):
    """Where a line along y meets the glove, on the palm (-1) or the back (1)."""
    y=np.linspace(1.2*side,0,400); d=f(np.stack([np.full(400,x),y,np.full(400,z)],-1)); i=np.argmax(d<0); return Vector((x,float(y[i]),z))
def mat(name,color,rough,**kw):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough
    for k,x in kw.items():
        if k!='bump': b.inputs[k].default_value=x
    if 'bump' in kw:
        scale,strength,kind=kw['bump']; T=m.node_tree; c=T.nodes.new('ShaderNodeTexCoord'); n=T.nodes.new('ShaderNodeTexVoronoi' if kind=='grain' else 'ShaderNodeTexNoise' if kind=='noise' else 'ShaderNodeTexWave'); n.inputs['Scale'].default_value=scale
        u=T.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=strength; u.inputs['Distance'].default_value=.004; T.links.new(c.outputs['Object'],n.inputs['Vector']); T.links.new(n.outputs[0],u.inputs['Height']); T.links.new(u.outputs['Normal'],b.inputs['Normal'])
    return m
def tube(name,pts,r,m,parent=None,flat=None):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; c.use_fill_caps=True
    if flat: c.bevel_depth=0; c.extrude=flat[0]; c.bevel_depth=flat[1]
    s=c.splines.new('NURBS'); s.points.add(len(pts)-1); s.order_u=4; s.use_endpoint_u=True; s.resolution_u=10
    for p,x in zip(s.points,pts): p.co=(*x[:3],1); p.tilt=x[3] if len(x)>3 else 0
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    if parent: o.parent=parent
    return o

def build(hook,scale=.112):
    red=mat('leather',(.42,.012,.016),.30,bump=(95,.25,'grain'),**{'Coat Weight':.35,'Coat Roughness':.18})
    white=mat('cuff text',(.86,.84,.78),.5); lace=mat('lace',(.80,.77,.70),.85,bump=(260,.5,'noise')); wrap=mat('wrap',(.72,.66,.54),.95,bump=(900,.35,'noise'))
    metal=mat('metal',(.75,.76,.78),.22,Metallic=1); lining=mat('lining',(.05,.05,.06),.9); edge=mat('piping',(.80,.78,.72),.45)
    root=bpy.data.objects.new('gloves',None); bpy.context.collection.objects.link(root); root.location=hook
    data=solid(shell,(-.75,-.75,-1.55),(.95,.75,1.42),.018,'glove'); data.materials.append(red)
    for side,(yaw,lean,drop,x,y) in ((1,(168,-9,2.30,-.62,0)),(-1,(-20,10,2.62,.60,-.30))):
        g=bpy.data.objects.new('glove',data); bpy.context.collection.objects.link(g); g.parent=root
        g.modifiers.new('s','SUBSURF').render_levels=1
        flip=Matrix.Scale(side,4,(1,0,0)); M=Matrix.Translation(Vector((x,y,-drop))*scale)@Matrix.Rotation(np.radians(lean),4,'Y')@Matrix.Rotation(np.radians(yaw),4,'Z')@Matrix.Scale(scale,4)@flip
        g.matrix_local=M
        # inside of the cuff and its white binding
        bm=bpy.data.meshes.new('mouth'); r=cuffr(1.30)-.03; k=48
        bm.from_pydata([(r*np.cos(a),r*np.sin(a)/1.08,1.335) for a in np.linspace(0,2*np.pi,k,endpoint=False)],[],[tuple(range(k))]); o=bpy.data.objects.new('mouth',bm); bpy.context.collection.objects.link(o); o.parent=g; bm.materials.append(lining)
        ring=[(cuffr(1.32)*np.cos(a)*.97,cuffr(1.32)*np.sin(a)/1.08*.97,1.325) for a in np.linspace(-np.pi/2+.18,1.5*np.pi-.18,40)]; tube('binding',ring,.035,edge,g)
        # laces on the palm side: eyelets down both sides of the slit, crossed, and pulled up to the hook
        rows=np.linspace(.40,1.18,6); L=[hit(-.13,z,-1)+Vector((0,-.012,0)) for z in rows]; R=[hit(.13,z,-1)+Vector((0,-.012,0)) for z in rows]
        for p in L+R:
            bpy.ops.mesh.primitive_torus_add(major_radius=.030,minor_radius=.011,major_segments=24,minor_segments=10); e=bpy.context.object; e.parent=g; e.location=p; e.rotation_euler=(np.pi/2,0,0); e.data.materials.append(metal)
        for i in range(5):
            for a,b,h in ((L[i],R[i+1],.030),(R[i],L[i+1],.055)):
                m=(a+b)/2+Vector((0,-h,0)); tube('lace',[a+Vector((0,.02,0)),a+Vector((0,-.03,0)),m,b+Vector((0,-.03,0)),b+Vector((0,.02,0))],.017,lace,g)
        tube('lace',[L[0],(L[0]+R[0])/2+Vector((0,-.05,0)),R[0]],.017,lace,g)
        inv=M.inverted()
        for p,off in ((L[-1],-.05),(R[-1],.05)):
            top=inv@Vector((off*scale,-.02*scale,0)); mid=(p+top)/2+Vector((off*.8,-.10,-.02)); tube('lace',[p+Vector((0,.02,0)),p+Vector((0,-.05,.05)),mid,top+Vector((0,0,-.25)),top],.017,lace,g)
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
            x0,z0,up=v.co.x,v.co.y,v.co.z; s=hit(-x0*side,.80+z0,1); v.co=Vector((s.x,s.y+.004+max(0,up)*.4,s.z))
        tm.materials.append(white); n=bpy.data.objects.new('name',tm); bpy.context.collection.objects.link(n); n.parent=g
    # handwraps: one long strip over the hook, one rolled up under it
    def strip(x0,l,sw,ph,y):
        """One end of a wrap: gathered where it goes over the hook, then falling open to its full width."""
        k=34; W=.205; v=[]; f=[]
        for i in range(k+1):
            t=i/k; w=W*(.34+.66*min(1,t*3.2)**.7); cx=x0*(t*1.9 if t<.16 else .304+.696*(1-np.exp(-(t-.16)*4.2)))+sw*np.sin(t*5+ph)*t; cy=y*min(1,t*5)+.10*np.sin(t*4.2+ph*2)*t; cz=.10*np.sqrt(max(0,1-(t*14)**2))-l*t; tw=1.0*np.sin(t*3.1+ph)*t
            for j in range(9):
                u=j/8*2-1; fold=.05*np.sin(u*5+ph+t*2)*(1-.7*min(1,t*2)); v.append(((cx+u*w*np.cos(tw))*scale,(cy+u*w*np.sin(tw)+fold)*scale,cz*scale))
        for i in range(k):
            for j in range(8): n=i*9+j; f.append((n,n+1,n+10,n+9))
        m=mesh('wrap',v,f); m.materials.append(wrap); o=bpy.data.objects.new('wrap',m); bpy.context.collection.objects.link(o); o.parent=root; q=o.modifiers.new('t','SOLIDIFY'); q.thickness=.0016; q=o.modifiers.new('s','SUBSURF'); q.render_levels=2
    strip(-1.42,5.3,.10,.4,.35); strip(-1.0,4.5,.13,2.2,.62); strip(1.42,4.9,.12,1.1,.5)
    bpy.ops.mesh.primitive_cylinder_add(radius=.007,depth=.16); h=bpy.context.object; h.parent=root; h.location=(0,.05,.004); h.rotation_euler=(np.pi/2,0,0); h.data.materials.append(metal)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.013); h=bpy.context.object; h.parent=root; h.location=(0,-.03,.004); h.data.materials.append(metal)
    return root

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); build((0,0,0)); s=bpy.context.scene
    c=bpy.data.cameras.new('c'); c.lens=60; o=bpy.data.objects.new('c',c); s.collection.objects.link(o); o.location=(0,-1.25,-.25); o.rotation_euler=(np.pi/2,0,0); s.camera=o
    for loc,p,col,size in (((-1,-1,.6),18,(1,.86,.7),.5),((1.2,.3,.2),14,(.4,.7,1),.6),((.3,-1.3,-.8),5,(.6,.8,1),.8)):
        l=bpy.data.lights.new('l','AREA'); l.energy=p; l.color=col; l.size=size; q=bpy.data.objects.new('l',l); s.collection.objects.link(q); q.location=loc; q.rotation_euler=(Vector((0,0,-.25))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; s.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.03,.07,1)
    s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=True; s.render.resolution_x=900; s.render.resolution_y=900; s.render.filepath='/tmp/rm/gloves.png'; s.view_settings.view_transform='AgX'; bpy.ops.render.render(write_still=True)
