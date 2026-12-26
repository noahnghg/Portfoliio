"""
Renders the room behind the hero. Each layer is one depth, so the page can move a camera through them:
  outside  the campus and the sky     wall  the window frame     desk  the desk and the monitors     gloves
Run: python room.py <wide|tall> <layer> [height] [samples]. The corners of every screen go to <layout>.json.
Distances are in metres, x to the right, y away from the camera, z up.
"""
import bpy, json, sys, random, numpy as np
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view as project
sys.path.insert(0,__file__.rsplit('/',1)[0] if '/' in __file__ else '.')
import gloves as G
from gloves import mat, mesh, tube
OUT='/tmp/rm'
# eye height, distance to the monitors, height of the view there, where the horizon sits, width over height
VIEW=dict(wide=dict(eye=1.45,far=2.3,view=1.74,horizon=.42,aspect=2.5),tall=dict(eye=1.62,far=2.3,view=2.35,horizon=.33,aspect=.84))
# name, centre x y z, width, height, turned by, stand
SCREENS=dict(
 wide=[('agents',0,0,1.065,.71,.411,0,'arm'),('code',-.645,-.085,1.055,.57,.363,24,'arm'),('trade',.645,-.085,1.055,.57,.363,-24,'arm'),('book',1.055,-.27,1.03,.255,.425,-38,'arm'),('commits',-1.07,-.36,.905,.33,.215,34,'laptop')],
 tall=[('agents',0,.02,1.235,.80,.49,0,'arm'),('code',-.212,-.16,.90,.375,.245,7,'laptop'),('trade',.212,-.16,.90,.375,.245,-7,'laptop')])
WALL=1.3

def glow(name,color,power):
    m=bpy.data.materials.new(name); m.use_nodes=True; T=m.node_tree; T.nodes.clear(); e=T.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*color,1); e.inputs[1].default_value=power; o=T.nodes.new('ShaderNodeOutputMaterial'); T.links.new(e.outputs[0],o.inputs[0]); return m
def add(name,data,m=None,at=(0,0,0),turn=(0,0,0),parent=None):
    o=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(o); o.location=at; o.rotation_euler=turn; o.parent=parent
    if m: data.materials.append(m)
    return o
def box(name,size,at,m,turn=(0,0,0),bevel=.004,parent=None):
    x,y,z=[s/2 for s in size]; v=[(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; d=bpy.data.meshes.new(name); d.from_pydata(v,[],f); o=add(name,d,m,at,turn,parent)
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=min(bevel,min(size)*.45); b.segments=3
    return o
def lathe(name,profile,at,m,parent=None,n=48):
    v=[(r*np.cos(a),r*np.sin(a),z) for r,z in profile for a in np.linspace(0,2*np.pi,n,endpoint=False)]
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(profile)-1) for j in range(n)]; o=add(name,mesh(name,v,f),m,at); o.parent=parent; return o
def area(at,to,power,color,size):
    l=bpy.data.lights.new('light','AREA'); l.energy=power; l.color=color; l.shape='RECTANGLE'; l.size,l.size_y=size; o=add('light',l,None,at); o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def camera(v):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.angle_y=2*np.arctan(v['view']/2/v['far']); c.shift_y=v['horizon']-.5; c.clip_end=20000; o=add('c',c,None,(0,-v['far'],v['eye']),(np.pi/2,0,0)); s.camera=o; return o
def world(bottom,top=None):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; T=w.node_tree; b=T.nodes['Background']
    if top is None: b.inputs[0].default_value=(*bottom,1); return
    c=T.nodes.new('ShaderNodeTexCoord'); x=T.nodes.new('ShaderNodeSeparateXYZ'); r=T.nodes.new('ShaderNodeValToRGB'); T.links.new(c.outputs['Generated'],x.inputs[0]); T.links.new(x.outputs[2],r.inputs[0]); T.links.new(r.outputs[0],b.inputs[0])
    e=r.color_ramp.elements; e[0].position,e[0].color=0,(*bottom[0],1); e[1].position,e[1].color=bottom[-1][0],(*bottom[-1][1],1)
    for p,col in bottom[1:-1]: n=e.new(p); n.color=(*col,1)

# ---------- the room ----------
def monitor(name,x,y,z,w,h,turn,stand,black,metal):
    root=add(name,None,None,(x,y,z),(np.radians(-9) if stand=='laptop' else 0,0,np.radians(turn))); b=.009
    box('case',(w+2*b,.018,h+2*b),(0,.0125,0),black,parent=root,bevel=.007); box('back',(w*.5,.03,h*.5),(0,.035,0),black,parent=root,bevel=.012)
    s=bpy.data.meshes.new('screen'); s.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)]); s.uv_layers.new()
    # what the desk sees of the screen: rows of light, roughly in the colours of what runs on it
    base,lines={'agents':((.010,.016,.040),[(.35,.65,1),(.75,.85,1),(.3,.8,.6)]),'code':((.010,.018,.045),[(.5,.75,1),(.9,.6,.35),(.6,.8,1)]),'trade':((.008,.02,.05),[(.2,.8,.65),(1,.35,.3),(.4,.7,1)]),'book':((.008,.02,.05),[(.2,.8,.6),(1,.35,.3)]),'commits':((.01,.03,.08),[(.4,.75,1)])}[name]
    im=bpy.data.images.new(name,64,40); p=np.zeros((40,64,4),np.float32); p[...,:3]=base; p[...,3]=1; rnd=np.random.default_rng(len(name))
    for r in range(2,38,2): a=rnd.integers(2,12); p[r,a:a+rnd.integers(8,44),:3]=np.array(lines[rnd.integers(len(lines))])*.55
    im.pixels=p.ravel(); m=glow('screen '+name,(1,1,1),2.6); T=m.node_tree; t=T.nodes.new('ShaderNodeTexImage'); t.image=im; T.links.new(t.outputs[0],T.nodes['Emission'].inputs[0]); add('screen '+name,s,m,(0,-.0003,0),parent=root)
    if stand=='arm':
        d=.735-z; box('neck',(.045,.018,-d),(0,.075,d/2),metal,parent=root); box('foot',(.24,.18,.009),(0,.05,d+.006),metal,parent=root); box('joint',(.07,.05,.07),(0,.055,0),metal,parent=root)
    else:
        base=add('base',None,None,(x,y,z)); base.rotation_euler=(0,0,np.radians(turn)); dz=-h/2-.012
        box('deck',(w+.02,h*1.02,.014),(0,-h*.51-.01,dz),metal,parent=base,bevel=.006)
        for r in range(5):
            for c in range(13): box('key',(w*.062,h*.115,.003),((c-6)*w*.071,-h*(.12+r*.135)-.01,dz+.0085),black,parent=base,bevel=.0015)
    q=[(-w/2,0,h/2),(w/2,0,h/2),(w/2,0,-h/2),(-w/2,0,-h/2)]; bpy.context.view_layer.update(); return [root.matrix_world@Vector(c) for c in q]

def room(layout):
    v=VIEW[layout]; wide=layout=='wide'
    black=mat('black',(.012,.014,.02),.38); metal=mat('dark metal',(.08,.09,.11),.32,Metallic=1); wood=mat('wood',(.045,.028,.02),.34,bump=(9,.12,'wave'),**{'Coat Weight':.25,'Coat Roughness':.25})
    paint=mat('wall',(.05,.085,.19),.85); frame=mat('frame',(.012,.016,.028),.4,Metallic=.4); china=mat('china',(.75,.80,.86),.25,**{'Coat Weight':.5}); leaf=mat('leaf',(.03,.11,.05),.45); paper=mat('paper',(.75,.76,.78),.8)
    L={'wall':[],'desk':[]}; seen=set(bpy.data.objects)
    def layer(k): nonlocal seen; now=set(bpy.data.objects); L[k]+=list(now-seen); seen=now
    # wall and window: mullions, a transom and a deep sill
    X=2.02 if wide else .98; lo,hi=.62,3.0
    box('left',(4,.16,4),(-X-2,WALL+.08,1.6),paint,bevel=0); box('right',(4,.16,4),(X+2,WALL+.08,1.6),paint,bevel=0); box('under',(8,.16,.7),(0,WALL+.08,lo-.35),paint,bevel=0); box('sill',(2*X+.1,.22,.03),(0,WALL-.03,lo),frame)
    bars=np.linspace(-X,X,5 if wide else 4)
    if wide: bars=[-X,-.72,1.17,X]
    else: bars=[-X,.47,X]
    for x in bars: box('bar',(.045,.10,3),(x,WALL+.02,1.9),frame,bevel=.006)
    if wide:
        # a shelf for wide screens
        rnd=random.Random(4)
        for z in (1.02,1.44,1.86):
            box('shelf',(.95,.24,.025),(-2.72,WALL-.12,z),wood); x=-3.12
            while x<-2.42:
                t,h=rnd.uniform(.018,.042),rnd.uniform(.20,.31); c=rnd.choice([(.03,.07,.18),(.10,.22,.42),(.55,.60,.68),(.30,.03,.03),(.05,.05,.07),(.40,.33,.22)]); box('book',(t,.17,h),(x,WALL-.12,z+.0135+h/2),mat('b',c,.7),(0,rnd.choice([0,0,0,.06]),0),.003); x+=t+.004
    layer('wall')
    box('desk',(3.6 if wide else 2.3,.98,.04),(0,-.20,.715),wood,bevel=.008)
    corners={n:monitor(n,*a,black,metal) for n,*a in SCREENS[layout]}
    if wide:
        box('keyboard',(.40,.135,.016),(-.02,-.40,.745),metal,(np.radians(3),0,0),.007)
        for r in range(5):
            for c in range(15): box('key',(.0215,.0205,.007),(-.02+(c-7)*.0255,-.40+(2-r)*.0245,.756+(2-r)*.0013),black,(np.radians(3),0,0),.0025)
        o=lathe('mouse',[(0,.036),(.018,.034),(.028,.024),(.031,.010),(.031,0)],(.30,-.39,.735),black); o.scale=(1,1.7,1)
        mug=[(.0,.004),(.036,.004),(.040,.012),(.041,.095),(.037,.095),(.036,.02),(0,.018)]; lathe('mug',mug,(.47,-.30,.735),china); tube('handle',[(.508,-.31,.812),(.545,-.32,.815),(.552,-.322,.782),(.535,-.317,.757),(.508,-.31,.757)],.0055,china)
        # the lamp
        lx,ly=-1.38,.02; lathe('foot',[(0,.022),(.085,.02),(.09,0)],(lx,ly,.735),metal); tube('lamp',[(lx,ly,.75),(lx,ly,1.05),(lx-.02,ly,1.28),(lx+.05,ly-.05,1.38),(lx+.17,ly-.12,1.37)],.008,metal); lathe('shade',[(.022,.10),(.03,.10),(.085,0),(.080,0),(.026,.09)],(lx+.20,ly-.14,1.27),metal); lathe('bulb',[(0,0),(.024,.012),(.028,.035),(.012,.06)],(lx+.20,ly-.14,1.285),glow('bulb',(1,.72,.42),26)); l=bpy.data.lights.new('lamp','SPOT'); l.energy=60; l.color=(1,.70,.42); l.spot_size=2.1; l.spot_blend=.7; l.shadow_soft_size=.05; add('lamp',l,None,(lx+.20,ly-.14,1.30))
        # notebook, pen and a plant
        box('notes',(.19,.26,.014),(.80,-.47,.742),paper,(0,0,.22),.002); box('cover',(.194,.264,.004),(.80,-.47,.751),mat('cover',(.02,.05,.16),.55),(0,0,.22),.002); tube('pen',[(.75,-.53,.759),(.81,-.41,.759)],.0042,china)
        px,py=1.42,.0; lathe('pot',[(0,0),(.055,0),(.075,.12),(.068,.12),(.06,.10),(0,.10)],(px,py,.735),china); rnd=random.Random(9)
        for k in range(17):
            a=k*2.4; r=rnd.uniform(.10,.24); h=rnd.uniform(.16,.40); pts=[(px,py,.83),(px+np.cos(a)*r*.35,py+np.sin(a)*r*.35,.83+h*.7),(px+np.cos(a)*r,py+np.sin(a)*r,.83+h)]; tube('stem',pts,.0028,leaf); q=Vector(pts[2]); o=lathe('leaf',[(.0,-.07),(.022,-.03),(.030,.0),(.020,.035),(0,.075)],q,leaf,n=14); o.scale=(1,.10,1); o.rotation_euler=(rnd.uniform(-.7,.7),rnd.uniform(-.6,.9)*np.cos(a),a)
    layer('desk')
    # light: the dusk outside, the screens, and a little from behind the camera
    area((0,WALL+.3,2.2),(0,-.3,.8),120,(.42,.66,1),(3.6 if wide else 2,1.6)); area((-.6,-2.2,2.9),(0,.2,.8),42,(.55,.72,1),(2,1.2)); area((2.6,-1.2,2.2),(0,.4,.9),26,(.45,.7,1),(1,1))
    if not wide: area((-1.2,-1,1.9),(0,-.1,.85),6,(1,.72,.45),(.4,.4))
    area((-2.6 if wide else -1.3,-.9,2.3),(-1.6 if wide else 0,1.2,1.3),20,(1,.70,.44),(.5,.5))
    world((.022,.038,.09)); return L,corners

# ---------- outside: a campus under a roof of scales, in the spirit of Google's Bay View ----------
def campus(layout):
    v=VIEW[layout]; rnd=random.Random(11); up=11.5                                   # the room is on the fourth floor
    lit=[glow('lit',c,p) for c,p in (((1,.66,.34),2.0),((1,.74,.46),1.2),((1,.58,.27),.85),((.62,.80,1),.9))]; dim=mat('glass',(.02,.04,.09),.12); post=mat('post',(.30,.36,.46),.5); solar=[mat('solar',c,.42,Metallic=.35) for c in ((.06,.15,.36),(.12,.26,.52),(.03,.09,.25))]
    def canopy(cx,cy,w,d,lo,hi,peaks,rows,cols,turn=0):
        """Overlapping tiles hung between posts. Light from inside shows through the clerestories between the rows."""
        root=add('building',None,None,(cx,cy,-up),(0,0,turn))
        def z(a,b): s=np.abs(np.sin(np.pi*a*peaks)); return lo+(hi-lo)*(b**.8)+6.5*(1-s)**1.15*(.5+.5*b)-2.6*np.sin(np.pi*b)
        V=[[],[],[]]; F=[[],[],[]]; W=[]; WF=[]
        for r in range(rows):
            for c in range(cols):
                a0,a1=(c+(r%2)*.5-.5)/cols,(c+(r%2)*.5+.5)/cols; a0,a1=np.clip([a0,a1],0,1); b0,b1=r/rows,(r+1.12)/rows
                if a1-a0<.004: continue
                k=rnd.randrange(3); n=len(V[k]); am=(a0+a1)/2; bm=(b0+b1)/2; ov=.34
                q=[(a0,b0,ov),(am,b0-.16/rows,ov*1.15),(a1,b0,ov),(a1,b1,0),(a0,b1,0)]; V[k]+=[((a-.5)*w,b*d,z(a,min(1,max(0,b)))+o) for a,b,o in q]; F[k].append(tuple(range(n,n+5)))
        for k in range(3): add('tiles',mesh('tiles',V[k],F[k]),solar[k],parent=root); 
        U=[((a-.5)*w,b*d,z(a,b)-.12) for b in np.linspace(0,1,rows+1) for a in np.linspace(0,1,2*cols+1)]; k=2*cols+1; add('roof',mesh('roof',U,[(i*k+j,i*k+j+1,(i+1)*k+j+1,(i+1)*k+j) for i in range(rows) for j in range(2*cols)]),dim,parent=root)
        for r in range(3,rows,4):                                                       # glowing strips
            n=len(W)
            for c in range(cols+1): a=c/cols; b=(r-.02)/rows; W+=[((a-.5)*w,b*d,z(a,max(0,b))-.2),((a-.5)*w,b*d,z(a,max(0,b))+.42)]
            WF+=[(n+2*c,n+2*c+2,n+2*c+3,n+2*c+1) for c in range(cols)]
        add('strips',mesh('strips',W,WF),lit[2],parent=root)
        for m in range(int(w/2.2)):                                                     # the glass front, floor by floor
            x=-w/2+1.1+m*2.2; top=z((x+w/2)/w,0)-1
            for f in range(int(top/3.6)):
                on=rnd.random(); box('pane',(2.0,.1,3.1),(x,1.2,1.75+f*3.6),lit[0] if on<.38 else lit[1] if on<.66 else lit[2] if on<.84 else dim,parent=root,bevel=0)
            if m%5==0: box('post',(.35,.35,top+1.6),(x-1.1,-.5,(top+1.6)/2),post,parent=root,bevel=0)
    canopy(-30,112,98,50,8,33,4,14,44,.07); canopy(76,142,88,50,9,35,4,13,40,-.14); canopy(-132,160,92,50,9,37,4,13,40,.2); canopy(172,190,90,50,10,38,3,13,36,-.3)
    # towers of the city behind
    for x,y,w,h in ((-250,620,34,92),(-205,680,28,128),(-160,640,30,74),(-60,760,34,112),(-12,800,26,150),(30,740,36,96),(105,760,30,134),(210,700,38,88),(262,660,30,116),(330,720,34,80),(-330,700,40,78),(420,760,40,100),(-430,760,36,96)):
        box('tower',(w,w*.8,h),(x,y,h/2-up),mat('t',(.035,.075,.17),.6),bevel=0); P=[[],[]]; Q=[[],[]]
        for r in range(int(h/4.2)):
            for c in range(int(w/3.4)):
                if rnd.random()<.27: k=rnd.randrange(2); n=len(P[k]); a=x-w/2+1.2+c*3.4; b=2+r*4.2-up; e=y-w*.4-.3; P[k]+=[(a,e,b),(a+2,e,b),(a+2,e,b+2.1),(a,e,b+2.1)]; Q[k].append((n,n+1,n+2,n+3))
        for k in (0,1):
            if P[k]: add('lights',mesh('lights',P[k],Q[k]),lit[(1,3)[k]])
    # hills
    xs=np.linspace(-1800,1800,200); hz=60+38*np.sin(xs*.0042+1)+22*np.sin(xs*.011)+9*np.sin(xs*.031+2); vv=[(x,1500,-60) for x in xs]+[(x,1500,z-20) for x,z in zip(xs,hz)]; add('hills',mesh('hills',vv,[(i,i+1,i+201,i+200) for i in range(199)]),mat('hill',(.022,.045,.10),1))
    # water in front, a path of lamps and trees along the shore
    wm=mat('water',(.008,.022,.055),.06); T=wm.node_tree; b=T.nodes['Principled BSDF']; c=T.nodes.new('ShaderNodeTexCoord'); mp=T.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.16,.75,1); n=T.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=4; u=T.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=.30; u.inputs['Distance'].default_value=.5
    T.links.new(c.outputs['Object'],mp.inputs[0]); T.links.new(mp.outputs[0],n.inputs[0]); T.links.new(n.outputs[0],u.inputs['Height']); T.links.new(u.outputs[0],b.inputs['Normal'])
    add('water',mesh('water',[(-1500,-20,0),(1500,-20,0),(1500,1600,0),(-1500,1600,0)],[(0,1,2,3)]),wm,(0,0,-up)); land=mat('land',(.012,.03,.03),1); box('shore',(1600,900,.8),(0,552,-up+.3),land,bevel=0)
    tree=mat('tree',(.012,.045,.035),.9); bulb=glow('path',(1,.75,.45),30)
    for k in range(120):
        x=rnd.uniform(-260,260); y=rnd.choice([rnd.uniform(104,111),rnd.uniform(190,320)]); s=rnd.uniform(1.6,3.4)*(1 if y<112 else 1.7); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=s,location=(x,y,-up+s*1.35)); o=bpy.context.object; o.scale=(1,1,rnd.uniform(1.0,1.6)); o.data.materials.append(tree)
    for k in range(46): bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6,radius=.24,location=(-210+k*9.4,103.4,-up+3.6)); bpy.context.object.data.materials.append(bulb)
    world([(.30,.52,.78),(.004,(.62,.66,.74)),(.05,(.30,.52,.80)),(.14,(.085,.22,.50)),(.32,(.022,.065,.20)),(1.0,(.008,.022,.085))],True)

def render(path,h,samples,aspect,clear=True):
    s=bpy.context.scene; r=s.render; r.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.cycles.use_denoising=True; s.cycles.max_bounces=5; s.cycles.sample_clamp_indirect=4
    r.resolution_y=h; r.resolution_x=round(h*aspect/2)*2; r.film_transparent=clear; r.image_settings.color_mode='RGBA' if clear else 'RGB'; r.filepath=path; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; r.use_persistent_data=True; bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    layout,part=sys.argv[1:3]; h=int(sys.argv[3]) if len(sys.argv)>3 else 500; n=int(sys.argv[4]) if len(sys.argv)>4 else 24; v=VIEW[layout]
    bpy.ops.wm.read_factory_settings(use_empty=True); cam=camera(v); out=f'{OUT}/{layout}-{part}.png'
    if part=='outside': campus(layout); render(out,h,n,v['aspect'],False)
    elif part=='gloves':
        G.build((0,0,0)); cam.data.shift_y=0; cam.data.angle_y=2*np.arctan(.36/2.6); cam.location=(.0,-2.6,-.27)
        area((-1,-1.2,.7),(0,0,-.3),20,(1,.84,.68),(.5,.5)); area((.5,1.0,.3),(0,0,-.3),22,(.42,.68,1),(1.4,1)); area((1.2,-.3,-.1),(0,0,-.3),6,(.45,.7,1),(.5,.8)); area((.1,-1.4,-1.1),(0,0,-.3),5,(.5,.75,1),(1,.5)); world((.02,.035,.08)); render(out,h,n,.9)
    else:
        L,corners=room(layout); s=bpy.context.scene; s.render.resolution_y=h; s.render.resolution_x=round(h*v['aspect']/2)*2; bpy.context.view_layer.update()
        # measured from the middle of the picture and its top edge, in picture heights
        J={k:[[round((project(s,cam,c).x-.5)*v['aspect'],5),round(1-project(s,cam,c).y,5)] for c in q] for k,q in corners.items()}; json.dump(dict(view=v,wall=WALL+v['far'],screens=J),open(f'{OUT}/{layout}.json','w'))
        for k in L:
            for o in L[k]: o.visible_camera=k==part or part=='all'
        render(out,h,n,v['aspect'],part!='all')
