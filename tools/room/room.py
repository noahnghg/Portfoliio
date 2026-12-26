"""
Renders the room behind the hero. Each layer is one depth, so the page can move a camera through them:
  outside  Toronto and the sky         wall  the window frame     desk  the desk and the monitors     gloves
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
    else: bars=[-X,.57,X]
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

# ---------- outside: Toronto from the lake at dusk, with an office on the waterfront ----------
# sights.json says where things stand in the picture, in picture heights. The page lays the logos over the pale and dark bands.
SIGHTS=json.load(open(__file__.rsplit('/',1)[0]+'/sights.json' if '/' in __file__ else 'sights.json'))
def toronto(layout):
    v=VIEW[layout]; k=v['view']/v['far']; rnd=random.Random(11); up=11.5; hor=v['horizon']            # the room is on the fourth floor
    lit=[glow('lit',c,p) for c,p in (((1,.66,.34),1.5),((1,.76,.50),1.0),((.70,.84,1),.9))]; dim=mat('glass',(.02,.04,.09),.12)
    def at(px,d): return px*d*k
    def high(py,d): return (hor-py)*d*k+up                                               # metres above the ground
    def windows(x,y,w,h,share,cw=2.5,ch=3.7,pick=(0,1,1,2),z0=3,keep=lambda a,b:True):
        P=[[],[],[]]; Q=[[],[],[]]; nx=max(1,int((w-1)/cw)); off=(w-nx*cw)/2
        for r in range(int((h-z0-2)/ch)):
            row=rnd.uniform(.4,1.6)
            for c in range(nx):
                a=x-w/2+off+c*cw+.4; b=z0+r*ch
                if rnd.random()<share*row and keep((a+cw/2-x)/w,b/h): i=rnd.choice(pick); n=len(P[i]); P[i]+=[(a,y,b-up),(a+cw-.9,y,b-up),(a+cw-.9,y,b-up+ch*.42),(a,y,b-up+ch*.42)]; Q[i].append((n,n+1,n+2,n+3))
        for i in range(3):
            if P[i]: add('windows',mesh('windows',P[i],Q[i]),lit[i])
    tones={}
    def skin(c,r=.5):
        if (c,r) not in tones: tones[c,r]=mat('tower',c,r)
        return tones[c,r]
    glass,stone,black,gold,red=(.045,.095,.20),(.22,.27,.36),(.012,.02,.045),(.42,.27,.10),(.16,.075,.07)
    def block(px,top,w,d,c=glass,share=.2,**kw):
        """A tower by where it stands and how high it reaches in the picture, its width in picture heights."""
        x,wide,h=at(px,d),w*d*k,high(top,d); box('tower',(wide,wide*.8,h),(x,d+wide*.4,h/2-up),skin(c),bevel=0); windows(x,d-.3,wide,h,share,**kw); return x,wide,h
    wide=layout=='wide'
    # the back row: condominiums, a little hazy
    n=62 if wide else 26; span=1.16 if layout=='wide' else .46
    for i in range(n):
        px=-span+2*span*i/(n-1)+rnd.uniform(-.012,.012); block(px,hor-rnd.uniform(.05,.15)*(1 if layout=='wide' else .8),rnd.uniform(.028,.05),rnd.uniform(900,1100),(.075,.14,.27),.15,cw=3.6,ch=5)
    # the financial district, each after a real building
    def downtown(o,m=1.0):
        t=lambda h: hor-h*m
        block(o-.150,t(.150),.036,700,black,.22); block(o-.100,t(.128),.034,680,black,.24)                              # the black TD towers
        x,w,h=block(o-.052,t(.205),.046,740,stone,.20); box('cap',(w*.9,8,7),(x,740-1,h-up-6),skin((.5,.55,.62)),bevel=0)       # First Canadian Place, white
        x,w,h=block(o+.012,t(.178),.036,720,red,.20); box('step',(w*.5,w*.5,14),(x-w*.2,725,h-up+7),skin(red),bevel=0)          # Scotia Plaza with its notch
        for i in range(5): block(o+.052+i*.010,t(.096+.012*(i%2)),.0105,690-6*(i%2),gold,.30,cw=2.4,pick=(0,0,1))                 # the gold folds of Royal Bank Plaza
        block(o+.118,t(.160),.030,730,glass,.24); block(o+.158,t(.122),.034,700,(.06,.12,.24),.22)
        d=640; x=at(o-.20,d); H=high(t(.140),d); W=.030*d*k                                                                        # the L Tower and its curved back
        v2=[]; q=24
        for j in range(q+1): z=H*j/q; bend=W*.55*(j/q)**2.6; v2+=[(x-W/2,d,z-up),(x+W/2-bend*.2,d,z-up),(x+W/2-bend*.2,d+W-bend,z-up),(x-W/2,d+W-bend,z-up)]
        add('L',mesh('L',v2,[(j*4+a,j*4+(a+1)%4,j*4+4+(a+1)%4,j*4+4+a) for j in range(q) for a in range(4)]),skin((.07,.14,.28))); windows(x,d-.3,W*.86,H,.22)
    if wide:
        downtown(-.42); 
        for px,h,w,c in ((-.80,.10,.05,glass),(-.73,.14,.036,stone),(-.13,.15,.032,(.06,.12,.24)),(.26,.15,.036,stone),(.31,.12,.04,glass),(.36,.155,.032,black),(.42,.10,.045,glass),(.55,.09,.04,glass),(.735,.12,.036,glass),(.785,.165,.034,(.06,.12,.24)),(.83,.10,.04,stone)): block(px,hor-h,w,rnd.uniform(600,760),c,.2)
    else:
        downtown(-.10,.82)
        for px,h,w,c in ((.125,.10,.034,glass),(.165,.13,.032,stone),(.21,.09,.036,glass)): block(px,hor-h,w,rnd.uniform(640,740),c,.2)
    # the CN Tower: 553 m, the pod at 342 m, the upper pod at 447 m
    px,top=SIGHTS[layout]['tower']; d=560; x=at(px,d); H=high(top,d); u=H/553; con=mat('concrete',(.40,.46,.56),.7); pod=mat('pod',(.55,.61,.70),.45)
    legs=[(33,0),(22,60),(15,130),(11,220),(9,330)]
    for a in (np.pi/2,np.pi/2+2.094,np.pi/2+4.189):
        V=[]
        for r,z in legs: c,s=np.cos(a),np.sin(a); t=5.2; V+=[((c*r-s*t)*u+x,(s*r+c*t)*u+d,z*u-up),((c*r+s*t)*u+x,(s*r-c*t)*u+d,z*u-up),(( s*t)*u+x,(-c*t)*u+d,z*u-up),((-s*t)*u+x,(c*t)*u+d,z*u-up)]
        add('leg',mesh('leg',V,[(i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j) for i in range(len(legs)-1) for j in range(4)]),con)
    L=lambda p,m: lathe('cn',[(r*u,z*u) for r,z in p],(x,d,-up),m)
    L([(9,0),(8,330),(7,447),(6,455)],con); L([(8,328),(16,333),(21,338),(22,342),(20,346),(18,350)],pod); L([(19,350),(19,357),(13,363),(8,366)],pod); L([(6,440),(9,444),(9.5,449),(7,455),(5,458)],pod); L([(4.4,458),(3.4,500),(2.0,520),(1.6,545),(.2,553)],pod)
    L([(22.6,341),(22.6,344.5)],glow('ring',(1,.20,.16),3.2)); L([(19.5,352),(19.5,355.5)],lit[0]); L([(9.9,447),(9.9,450)],glow('ring2',(1,.28,.2),3)); L([(0,553),(2.2,555),(0,558)],glow('tip',(1,.1,.08),14))
    if wide:                                                                                   # Rogers Centre next to it, its roof in ribs
        d2=520; x2=at(px-.128,d2); R=.078*d2*k; dome=[(R*np.cos(a),R*.50*np.sin(a)+high(hor+.004,d2)) for a in np.linspace(0,np.pi/2,16)]; white=mat('dome',(.50,.56,.66),.5)
        lathe('dome',dome,(x2,d2+R,-up),white); lathe('drum',[(R*1.02,0),(R*1.02,dome[0][1])],(x2,d2+R,-up),white); lathe('belt',[(R*1.03,dome[0][1]*.55),(R*1.03,dome[0][1]*.8)],(x2,d2+R,-up),lit[0])
        for t in (.25,.5,.75): z=dome[int(t*15)]; lathe('rib',[(z[0]+.7,z[1]-.4),(z[0]+.7,z[1]+.5)],(x2,d2+R,-up),skin((.16,.20,.28)))
    # the towers with a name on top
    for g in SIGHTS[layout]['signs']:
        if g['kind']!='tower': continue
        d=585; pale=g['name']=='microsoft'; x=at(g['at'],d); W=g['wide']*d*k; H=high(g['top'],d); band=g['band']*d*k; box('tower',(W,W*.7,H-band),(x,d+W*.35,(H-band)/2-up),skin((.05,.11,.23)),bevel=0); box('crown',(W+1,W*.7+1,band),(x,d+W*.35,H-band/2-up),glow('crown',(.86,.92,1),.92) if pale else skin((.012,.022,.055),.35),bevel=0); box('rim',(W+2,W*.7+2,1.4),(x,d+W*.35,H-up+.7),skin((.20,.25,.33)),bevel=0); windows(x,d-.6,W,H-band,.26)
    # the offices on the waterfront: floors of glass, a terrace, and a pale band on top for the logo
    d=275; steel=skin((.20,.25,.33),.4); fronts=[]
    for g in SIGHTS[layout]['signs']:
        if g['kind']!='office': continue
        px,top,w=g['at'],g['top'],g['wide']; x=at(px,d); W=w*d*k; H=high(top,d); band=g['band']*d*k; fronts.append((x,W)); body=H-band;
        box('office',(W,34,body),(x,d+17,body/2-up),dim,bevel=0); box('band',(W+1.6,35,band),(x,d+16.6,H-band/2-up),glow('band',(.86,.92,1),.92),bevel=0); box('roof',(W+3,38,.9),(x,d+17,H-up+.4),steel,bevel=0)
        fl=3.9 if wide else 3.4; nf=max(1,int((body-.6)/fl)); nx=int(W/2.6); cw=W/nx
        for f in range(nf):
            z=body-(f+1)*fl; box('slab',(W+1.4,2,.45),(x,d-.4,z+fl-.2-up),steel,bevel=0)
            for c in range(nx):
                r=rnd.random(); m=lit[0] if r<.34 else lit[1] if r<.74 else lit[2] if r<.80 else None
                if m: box('pane',(cw-.35,.1,fl-.95),(x-W/2+cw*(c+.5),d-.1,z+fl/2-.2-up),m,bevel=0)
        if g['name']!='google': continue
        # a lower wing with a terrace
        w2=W*.34; h2=body*.62; x2=x+W/2+w2/2; box('wing',(w2,28,h2),(x2,d+18,h2/2-up),dim,bevel=0); box('terrace',(w2+1,29,.6),(x2,d+18,h2-up+.3),steel,bevel=0)
        for f in range(max(1,int((h2-.6)/fl))):
            z=h2-(f+1)*fl; box('slab',(w2+.6,2,.45),(x2,d+3.6,z+fl-.2-up),steel,bevel=0); n2=max(1,int(w2/2.6)); g=w2/n2
            for c in range(n2):
                t=rnd.random(); m=lit[0] if t<.3 else lit[1] if t<.66 else None
                if m: box('pane',(g-.35,.1,fl-.95),(x2-w2/2+g*(c+.5),d+3.9,z+fl/2-.2-up),m,bevel=0)
    # the lake, the quay, its trees and lamps
    wm=mat('water',(.008,.022,.055),.05); T=wm.node_tree; b=T.nodes['Principled BSDF']; c=T.nodes.new('ShaderNodeTexCoord'); mp=T.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.10,.50,1); n=T.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=4; q=T.nodes.new('ShaderNodeBump'); q.inputs['Strength'].default_value=.22; q.inputs['Distance'].default_value=.5
    T.links.new(c.outputs['Object'],mp.inputs[0]); T.links.new(mp.outputs[0],n.inputs[0]); T.links.new(n.outputs[0],q.inputs['Height']); T.links.new(q.outputs[0],b.inputs['Normal'])
    add('water',mesh('water',[(-2500,-20,0),(2500,-20,0),(2500,3000,0),(-2500,3000,0)],[(0,1,2,3)]),wm,(0,0,-up)); box('quay',(3000,1400,1.6),(0,262+700,-up+.2),mat('quay',(.03,.045,.07),.9),bevel=0)
    tree=mat('tree',(.012,.045,.04),.9); bulb=glow('lamp',(1,.75,.45),18)
    for i in range(110):
        tx=rnd.uniform(-330,330); s=rnd.uniform(1.8,3.4)
        if any(abs(tx-x)<W/2+2 for x,W in fronts) and rnd.random()<.8: continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=s,location=(tx,rnd.uniform(266,273),-up+s*1.4)); o=bpy.context.object; o.scale=(1,1,rnd.uniform(1.0,1.5)); o.data.materials.append(tree)
    for i in range(52): bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6,radius=.42,location=(-330+i*12.9,263.5,-up+4.6)); bpy.context.object.data.materials.append(bulb)
    world([(.30,.52,.78),(.004,(.80,.66,.58)),(.05,(.36,.54,.80)),(.14,(.085,.22,.50)),(.32,(.022,.065,.20)),(1.0,(.008,.022,.085))],True)

def render(path,h,samples,aspect,clear=True):
    s=bpy.context.scene; r=s.render; r.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.cycles.use_denoising=True; s.cycles.max_bounces=5; s.cycles.sample_clamp_indirect=4
    r.resolution_y=h; r.resolution_x=round(h*aspect/2)*2; r.film_transparent=clear; r.image_settings.color_mode='RGBA' if clear else 'RGB'; r.filepath=path; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; r.use_persistent_data=True; bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    layout,part=sys.argv[1:3]; h=int(sys.argv[3]) if len(sys.argv)>3 else 500; n=int(sys.argv[4]) if len(sys.argv)>4 else 24; v=VIEW[layout]
    bpy.ops.wm.read_factory_settings(use_empty=True); cam=camera(v); out=f'{OUT}/{layout}-{part}.png'
    if part=='outside': toronto(layout); render(out,h,n,v['aspect'],False)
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
