"""Stylised 3D figure: solids are distance fields, meshed with marching cubes, then skinned to a small skeleton."""
import numpy as np, json, struct, sys
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes
F=np.float32
V=lambda *a: np.array(a,dtype=F)
# ---------- field helpers; P is (...,3) ----------
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def sph(P,c,r): return np.linalg.norm(P-V(*c),axis=-1)-r
def ell(P,c,r,rot=None):
    q=P-V(*c)
    if rot is not None: q=q@rot
    r=V(*r); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1)
    return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(P,a,b,ra,rb=None,flat=None):
    rb=ra if rb is None else rb; a=V(*a); b=V(*b); ab=b-a; ap=P-a
    t=np.clip((ap@ab)/(ab@ab),0,1); q=ap-t[...,None]*ab
    if flat is not None: q=q*V(*flat)
    return np.linalg.norm(q,axis=-1)-(ra+(rb-ra)*t)
def box(P,c,h,r=0,rot=None):
    q=P-V(*c)
    if rot is not None: q=q@rot
    q=np.abs(q)-V(*h)+r
    return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def Rx(d): c,s=np.cos(np.radians(d)),np.sin(np.radians(d)); return np.array([[1,0,0],[0,c,-s],[0,s,c]],F)
def Ry(d): c,s=np.cos(np.radians(d)),np.sin(np.radians(d)); return np.array([[c,0,s],[0,1,0],[-s,0,c]],F)
def Rz(d): c,s=np.cos(np.radians(d)),np.sin(np.radians(d)); return np.array([[c,-s,0],[s,c,0],[0,0,1]],F)
def mirror(P): Q=P.copy(); Q[...,0]=np.abs(Q[...,0]); return Q
def step(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)

def mesh(f,lo,hi,h,soft=0):
    """`soft` blurs the field by that many grid steps, which rounds creases and takes the ripples out of the shading."""
    lo=V(*lo); hi=V(*hi); n=np.ceil((hi-lo)/h).astype(int)+1
    ax=[lo[i]+h*np.arange(n[i],dtype=F) for i in range(3)]
    vals=np.empty(n,F)
    for i in range(0,n[0],24):
        G=np.stack(np.meshgrid(ax[0][i:i+24],ax[1],ax[2],indexing='ij'),-1).astype(F)
        vals[i:i+24]=f(G)
    if soft: vals=gaussian_filter(vals,soft,mode='nearest')
    v,t,_,_=marching_cubes(vals,0,spacing=(h,h,h))
    if soft:
        at=(v/h).T; g=np.stack([map_coordinates(d,at,order=1,mode='nearest') for d in np.gradient(vals)],-1)
    v=(v+lo).astype(F)
    e=h*.5
    if not soft: g=np.stack([f(v+V(*(e if j==k else 0 for j in range(3))))-f(v-V(*(e if j==k else 0 for j in range(3)))) for k in range(3)],-1)
    g/=np.maximum(np.linalg.norm(g,axis=-1,keepdims=True),1e-6)
    # keep faces pointing outwards
    a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]
    if (np.cross(b-a,c-a)*g[t[:,0]]).sum()<0: t=t[:,::-1]
    return v,g.astype(F),t.astype(np.uint32)

# ---------- skeleton (rest pose, every bone unrotated) ----------
AD=V(.45,-.893,0); AD/=np.linalg.norm(AD)
SH=V(.172,1.168,-.005); EL=SH+AD*.235; WR=EL+AD*.225; 
HIP=V(.082,.735,0); KN=V(.092,.405,.006); AN=V(.098,.085,-.012)
BONES=[('hips',None,V(0,.76,0)),('spine','hips',V(0,.88,0)),('chest','spine',V(0,1.02,0)),('neck','chest',V(0,1.215,-.01)),('head','neck',V(0,1.29,0))]
for s,n in ((1,'L'),(-1,'R')):
    m=V(s,1,1)
    BONES+=[('clav'+n,'chest',V(.05,1.165,0)*m),('arm'+n,'clav'+n,SH*m),('fore'+n,'arm'+n,EL*m),('elbow'+n,'arm'+n,EL*m),('hand'+n,'fore'+n,WR*m),
            ('thigh'+n,'hips',HIP*m),('shin'+n,'thigh'+n,KN*m),('knee'+n,'thigh'+n,KN*m),('foot'+n,'shin'+n,AN*m)]
BI={b[0]:i for i,b in enumerate(BONES)}
def rigid(bone): return lambda v:{bone:np.ones(len(v),F)}
def trunk(v):
    y=v[:,1]; a=step(.80,.93,y); b=step(.94,1.08,y); c=step(1.19,1.25,y); d=step(1.255,1.32,y)
    return {'hips':1-a,'spine':a*(1-b),'chest':b*(1-c),'neck':c*(1-d),'head':d}
def skull(v):
    """The head is stiff, but its neck bends with the body's, so that no seam opens between them."""
    w=trunk(v); k=(1-step(1.33,1.37,v[:,1]))*(1-step(.0,.04,v[:,2]))
    return {b:x*k+(1-k if b=='head' else 0) for b,x in w.items()}
def limbs(v,arm=True,leg=True,thick=0):
    """Trunk weights, handed over to an arm or a leg by how far along that limb a point is."""
    w=trunk(v); s=np.where(v[:,0]>=0,1,-1); q=v*np.stack([s,np.ones_like(s),np.ones_like(s)],-1)
    out={k:x.copy() for k,x in w.items()}
    for n,sg in (('L',1),('R',-1)):
        side=(s==sg).astype(F); held=0
        if arm:
            t=(q-SH)@AD; near=(sleeve(q) if thick else arms(q))-(trunkcoat(q) if thick else torso(q))   # below 0 on the arm, above 0 on the trunk
            k=step(-.045,.060,t)*step(.012,-.030,near)*side
            held=k                                                          # a wrist hangs as low as the hips, but is no part of a leg
            for b in list(w): out[b]=out[b]*(1-k)
            e=np.clip((t-.235)/.13+.5,0,1); h=step(-.012,.02,t-.46); up=np.clip(1-2*e,0,1); lo=np.clip(2*e-1,0,1); up,lo=step(0,1,up),step(0,1,lo)
            out['arm'+n]=k*up; out['elbow'+n]=k*(1-up-lo); out['fore'+n]=k*lo*(1-h); out['hand'+n]=k*lo*h
        if leg:
            y=q[:,1]; k=(1-step(.66,.79,y))*side*(1-held)
            for b in list(w): out[b]=out[b]*(1-k)
            e=np.clip((.405-y)/.17+.5,0,1); f=1-step(.075,.125,y); up=step(0,1,np.clip(1-2*e,0,1)); lo=step(0,1,np.clip(2*e-1,0,1))
            out['thigh'+n]=k*up; out['knee'+n]=k*(1-up-lo); out['shin'+n]=k*lo*(1-f); out['foot'+n]=k*lo*f
    return out
parts=[]
def add(name,mat,f,lo,hi,h,weights,ratio=.2,uv=None,soft=1.2):
    v,n,t=mesh(f,lo,hi,h,soft); w=weights(v); W=np.zeros((len(v),len(BONES)),F)
    for b,x in w.items(): W[:,BI[b]]+=x
    idx=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,idx,1); ww/=np.maximum(ww.sum(1,keepdims=True),1e-6)
    parts.append(dict(name=name,mat=mat,v=v,n=n,t=t,j=idx.astype(np.uint8),w=ww,uv=None if uv is None else uv(v),ratio=ratio)); print(name,len(v),len(t),flush=True)

# ---------- head ----------
def face(P):
    Q=mirror(P)
    d=ell(P,(0,1.510,-.014),(.116,.140,.136))
    d=smin(d,ell(P,(0,1.412,.020),(.0895,.100,.100)),.05)
    d=smin(d,ell(Q,(.060,1.428,.050),(.040,.036,.046)),.05)         # cheekbones
    d=smin(d,cap(Q,(.078,1.375,-.010),(.026,1.318,.066),.019,.020),.045)   # jaw line, from below the ear to the chin
    d=smin(d,ell(Q,(.052,1.382,.046),(.042,.046,.046)),.05)         # and what fills it
    d=smin(d,ell(P,(0,1.318,.070),(.032,.025,.032)),.03)             # chin
    d=smax(d,-ell(Q,(.050,1.468,.146),(.034,.019,.026)),.03)         # eye sockets
    d=smin(d,ell(Q,(.050,1.494,.098),(.034,.010,.018)),.025)         # brow bone
    d=smin(d,cap(P,(0,1.486,.110),(0,1.421,.143),.0085,.0115),.018)  # nose
    d=smin(d,ell(Q,(.0125,1.4145,.128),(.0095,.0085,.0115)),.010)
    d=smin(d,ell(P,(0,1.3670,.107),(.025,.0050,.0120)),.012)          # lips
    d=smin(d,ell(P,(0,1.3565,.106),(.020,.0060,.0120)),.012)
    ear=ell(Q,(.119,1.448,-.012),(.0145,.034,.023),Rz(-8)@Ry(-22))
    ear=smax(ear,-ell(Q,(.132,1.452,-.002),(.009,.020,.012)),.008)
    return smin(d,ear,.012)
def neck(P): return cap(P,(0,1.17,-.016),(0,1.34,-.006),.062,.056)
def faceuv(v):
    """The face is painted from the front. Behind the ears, points slide to a plain edge of the picture."""
    u=np.stack([(v[:,0]+.16)/.32,1-(v[:,1]-1.27)/.32],-1); k=step(0,-.05,v[:,2]); u[:,1]+=(np.where(v[:,1]<1.42,.98,.02)-u[:,1])*k; return np.clip(u,0,1).astype(F)
def bez(a,b,c,n): t=np.linspace(0,1,n)[:,None]; return ((1-t)**2*V(*a)+2*t*(1-t)*V(*b)+t*t*V(*c)).astype(F)
# hair: three layers of a cut, each a shell split into locks that run out from the crown
rng=np.random.default_rng(4)
def layer(P,n,grow,lift,swirl,seed):
    g=np.random.default_rng(seed)
    x,y,z=P[...,0]-.012,P[...,1],P[...,2]+.030
    phi=np.arctan2(x,z)                                                     # 0 in front, +-pi behind
    front=.5+.5*np.cos(phi)
    fl=phi+swirl*(1.66-y)*front*np.where(phi>.20,-.7,1)                         # locks sweep away from the opening
    fl=(fl+np.pi)%(2*np.pi)-np.pi
    e=np.cumsum(g.uniform(.55,1.45,n)); e=np.concatenate([[0],e])/e[-1]*2*np.pi-np.pi
    k=np.clip(np.searchsorted(e,fl)-1,0,n-1); u=(fl-e[k])/(e[k+1]-e[k])*2-1    # -1..1 across a lock
    wide=((e[k+1]-e[k])/(2*np.pi/n))
    drop=g.uniform(-.014,.014,n)[k]; lean=g.uniform(-.35,.35,n)[k]
    a=np.abs(phi)
    hem=np.interp(a,[0,.5,1.0,1.45,1.9,2.5,np.pi],[1.500,1.492,1.480,1.476,1.440,1.398,1.388]).astype(F)
    hem=hem+.058*np.exp(-((phi-.26)/.24)**2)                                  # the opening in the fringe
    hem=hem+lift*np.interp(a,[0,1.4,np.pi],[.75,1,1.3])+drop
    tip=np.abs(u-lean*.5)**1.5*.046*wide
    out=step(1.70,1.56,y)
    q=P.copy(); low=np.minimum(0,y-1.545); q[...,1]=y-low*.55                  # below the temples it hangs straight
    wob=.0055*(np.sin(phi*3+y*31+seed)+np.sin(phi*5-y*47+seed*2)*.7)*step(1.50,1.60,y)
    d=ell(q,(.002,1.536,-.014),(.134+grow*1.35,.146+grow*1.5,.151+grow))-wob
    ridge=np.cos(u*np.pi/2)**.8*.0105*out*wide-.007*out
    strand=.0009*np.cos(u*6.3+k*1.7)*out*(1-u*u)
    near=step(.06,0,y-hem)
    return smax(d-ridge-strand+.013*near,(hem+tip-y)*.8,.010)
def hair(P):
    d=layer(P,25,.000,.000,3.2,3)
    d=smin(d,layer(P,21,.0075,.036,4.0,9),.010)
    d=smin(d,layer(P,17,.0140,.078,4.6,21),.010)
    # Long locks rise from a parting above his left eye. Most sweep across to his right, the rest fall to the left.
    g=np.random.default_rng(11)
    for k in range(17):
        z=.088-.0135*k*(1 if k<11 else 0)-(.0 if k<11 else (k-11)*.028); s=-1 if k<11 else 1
        x0=.036-.002*(k%3); reach=g.uniform(.86,1.06); up=g.uniform(.026,.040)*(1 if s<0 else .7)
        top=1.672-.9*max(0,abs(z)-.05)**1.3
        a=(x0,top-.006,z); m=(x0+s*.075*reach,top+up*1.25,z+.022)
        c=(x0+s*(.158 if s<0 else .092)*reach,1.590+g.uniform(-.016,.016),z*.86+.020)
        q=bez(a,m,c,11); rr=g.uniform(.0165,.0205)
        for i in range(10): d=smin(d,cap(P,q[i],q[i+1],rr*(1-(i/10)**2.2)+.002,rr*(1-((i+1)/10)**2.2)+.002),.009)
    # the fringe: three locks that curve over the forehead and lift at the tip
    for a,b,c,rr in [((.030,1.672,.085),(-.030,1.672,.168),(-.066,1.520,.137),.0175),((.022,1.678,.075),(-.075,1.672,.140),(-.104,1.530,.098),.0175),((.040,1.668,.085),(.080,1.665,.140),(.098,1.535,.100),.0155)]:
        q=bez(a,b,c,13)
        for i in range(12): d=smin(d,cap(P,q[i],q[i+1],rr*(1-(i/12)**2.4)+.002,rr*(1-((i+1)/12)**2.4)+.002),.010)
    return d

# ---------- body ----------
arm_pt=lambda t:SH+AD*t
def torso(P):
    Q=mirror(P)
    d=ell(P,(0,1.090,-.004),(.170,.132,.102))
    d=smin(d,ell(Q,(.066,1.105,.052),(.070,.050,.046)),.04)          # chest
    d=smin(d,ell(P,(0,.945,0),(.124,.13,.084)),.09)
    d=smin(d,ell(P,(0,.80,-.004),(.135,.095,.098)),.07)
    d=smin(d,cap(Q,(.03,1.185,-.008),(.150,1.172,-.008),.046,.045),.05)
    return d
def arms(P,g=0):
    Q=mirror(P)
    d=ell(Q,SH+V(.002,-.014,0),(.055,.062,.055))
    d=smin(d,cap(Q,arm_pt(.03),arm_pt(.235),.047,.0375),.045)
    d=smin(d,ell(Q,arm_pt(.115)+V(0,0,.008),(.045,.085,.045),Rz(26.7)),.03)
    d=smin(d,cap(Q,arm_pt(.235),arm_pt(.455),.0385,.027),.04)
    d=smin(d,ell(Q,arm_pt(.305),(.041,.080,.040),Rz(26.7)),.035)
    return d-g
def legs(P):
    Q=mirror(P)
    d=cap(Q,HIP+V(0,.02,0),KN,.076,.050)
    d=smin(d,cap(Q,KN,AN,.049,.036),.05)
    return smin(d,ell(Q,(KN+AN)/2+V(0,.055,-.012),(.049,.105,.050)),.045)
def skin_box(P): return smin(smin(smin(torso(P),arms(P),.035),neck(P),.045),legs(P),.03)
def tank(P):
    Q=mirror(P); d=smin(torso(P),arms(P),.035)-.007
    d=smax(d,-(np.linalg.norm((P-V(0,1.262,.06))/V(1,1.35,1.6),axis=-1)-.083),.008)          # neck scoop
    d=smax(d,-(np.linalg.norm((Q-V(.214,1.12,0))/V(1,1.6,3),axis=-1)-.090),.008)               # armholes
    return smax(d,.80-P[...,1],.004)
def shorts(P):
    Q=mirror(P)
    leg=cap(Q,(.080,.76,-.002),(.110,.45,.004),.088,.094)
    d=smin(ell(P,(0,.795,-.002),(.146,.095,.110)),leg,.05)
    d=np.where(P[...,1]<.62,smax(d,.010-Q[...,0],.022),d)                      # two legs, not a skirt
    folds=.0028*np.sin(P[...,0]*70+np.sin(P[...,1]*18)*1.2)*step(.70,.52,P[...,1])
    d=smax(d+folds,.495-P[...,1],.016); d=smax(d,P[...,1]-.845,.005)
    return smax(d,-(cap(Q,(.10,.58,0),(.110,.42,.004),.064,.076)),.008)
def band(P): return smax(ell(P,(0,.835,-.002),(.146,.30,.108))-.004,np.abs(P[...,1]-.848)-.021,.006)
def stripe(P):
    Q=mirror(P); d=shorts(P)-.0035
    return smax(smax(d,np.abs(P[...,2]+.002)-.020,.003),.10-Q[...,0],.003)
def boots(P):
    Q=mirror(P); a=AN
    d=cap(Q,a+V(0,.115,-.010),a+V(0,-.01,0),.064,.050)
    d=smin(d,ell(Q,(a[0]+.004,.047,.052),(.047,.042,.098)),.035)
    d=smax(d,.022-P[...,1],.006)
    return smax(d,P[...,1]-.205,.006)
def soles(P,g=.006):
    Q=mirror(P); d=smin(ell(Q,(AN[0]+.004,.03,.052),(.050,.06,.104)),ell(Q,(AN[0],.03,-.018),(.046,.06,.052)),.03)-g
    return smax(smax(d,P[...,1]-.026,.005),.002-P[...,1],.004)
# boxing glove, along the arm
def glove(P):
    Q=mirror(P); X=AD; Zc=V(0,0,1); Yc=np.cross(Zc,X)
    q=Q-(WR+AD*.018); q=np.stack([q@Zc,-(q@Yc),-(q@X)],-1)/.112          # its own space: -z is towards the knuckles, +y the back of the hand
    k=ell(q,(0,.07,-.62),(.58,.47,.62)); f=ell(q,(.02,-.27,-.6),(.5,.31,.5)); h=cap(q,(0,.02,-.45),(0,0,.35),.45,.33)
    th=smin(cap(q,(.28,-.08,.06),(.56,-.12,-.4),.19,.225),cap(q,(.56,-.12,-.4),(.45,-.2,-.8),.225,.19),.08)
    d=smin(smin(smin(k,h,.2),f,.045),th,.055)
    return smax(d,q[...,2]-.34,.02)*.112
def cuff(P):
    Q=mirror(P); X=AD; q=Q-(WR+AD*.018); z=-(q@X)/.112; r=np.linalg.norm(q-(q@X)[...,None]*X,axis=-1)/.112
    return smax(r-(.385+.10*np.clip((z-.3)/.7,0,1)),np.abs(z-.66)-.36,.07)*.112
def cuffband(P):
    Q=mirror(P); X=AD; q=Q-(WR+AD*.018); z=-(q@X)/.112; r=np.linalg.norm(q-(q@X)[...,None]*X,axis=-1)/.112
    return smax(r-(.415+.10*np.clip((z-.3)/.7,0,1)),np.abs(z-.66)-.13,.03)*.112

# ---------- the computer scientist ----------
def hand(P):
    Q=mirror(P); X=AD; Zc=V(0,0,1); Yc=np.cross(Zc,X)
    q=Q-WR; q=np.stack([q@X,q@Yc,q@Zc],-1)           # x along the fingers, z towards the thumb, y out of the back of the hand
    d=cap(q,(-.03,0,0),(.01,0,0),.024,.025); d=smin(d,box(q,(.040,0,0),(.034,.0145,.036),.014),.02)
    for i,z in enumerate((-.0275,-.0092,.0092,.0270)):
        L=(.040,.050,.052,.044)[i]
        d=smin(d,smin(cap(q,(.066,0,z),(.066+L*.55,-.006,z*1.06),.0100,.0096),cap(q,(.066+L*.55,-.006,z*1.06),(.066+L*.98,-.022,z*1.02),.0096,.0086),.004),.006)
    return smin(d,smin(cap(q,(.012,-.003,.024),(.040,-.010,.050),.0135,.0115),cap(q,(.040,-.010,.050),(.066,-.014,.056),.0115,.0095),.006),.012)
def folds(P,a): return a*np.sin(P[...,1]*70+4*np.sin(P[...,0]*17+P[...,2]*9))*np.sin(P[...,0]*21+P[...,1]*13)
def trunkcoat(P):
    Q=mirror(P); d=ell(P,(0,1.075,-.004),(.196,.158,.130)); d=smin(d,ell(P,(0,.870,0),(.196,.205,.142)),.09)
    return smin(d,cap(Q,(.03,1.176,-.010),(.154,1.163,-.008),.056,.058),.055)
def sleeve(P):
    Q=mirror(P); return smin(cap(Q,arm_pt(.0),arm_pt(.23),.067,.058),cap(Q,arm_pt(.23),arm_pt(.47),.058,.040),.03)
def hoodie(P):
    Q=mirror(P)
    d=ell(P,(0,1.075,-.004),(.196,.158,.130)); d=smin(d,ell(P,(0,.870,0),(.196,.205,.142)),.09)
    d=smin(d,cap(Q,(.03,1.176,-.010),(.154,1.163,-.008),.056,.058),.055)
    s=cap(Q,arm_pt(.0),arm_pt(.23),.067,.058); s=smin(s,cap(Q,arm_pt(.23),arm_pt(.42),.058,.050),.03)
    # sleeve bunches up above the cuff
    t=(Q-SH)@AD; s=s-.0045*np.sin(t*120)*step(.30,.40,t)-.003*np.sin(t*75+2)*step(.33,.2,np.abs(t-.22)+.2)
    s=smax(s,t-.425,.012)
    d=smin(d,s,.03)+folds(P,.0022)
    return smax(d,.752-P[...,1],.012)
def rib(P):
    Q=mirror(P); t=(Q-SH)@AD
    hem=smax(ell(P,(0,.80,0),(.176,.30,.130))-.003+.0016*np.cos(np.arctan2(P[...,2]*1.35,P[...,0])*70),np.abs(P[...,1]-.742)-.024,.008)
    perp=np.linalg.norm(Q-SH-t[...,None]*AD,axis=-1); 
    return np.minimum(hem,smax(perp-.037,np.abs(t-.440)-.022,.008))
def hood(P):
    # a soft roll around the neck, open at the throat, with the hood hanging behind
    q=P-V(0,1.232,-.012); ang=np.arctan2(q[...,0],q[...,2]); front=step(1.1,.15,np.abs(ang))
    R=.094+.012*np.cos(ang*2); y=-.052*front+.018*step(1.4,2.6,np.abs(ang))
    rad=np.sqrt(q[...,0]**2+(q[...,2]*.95)**2)
    d=np.sqrt((rad-R)**2+((q[...,1]-y)*.80)**2)-(.030+.007*step(1.2,2.8,np.abs(ang))-.007*front)
    bag=smax(ell(P,(0,1.190,-.112),(.104,.082,.054)),-ell(P,(0,1.262,-.088),(.070,.050,.034)),.02)
    return smin(d,bag,.04)
def pocket(P):
    d=ell(P,(0,.870,.003),(.196,.205,.144))-.002; d=smin(d,ell(P,(0,1.075,-.001),(.196,.158,.130)),.09)-.004
    w=.105-.055*step(.865,.925,P[...,1])
    return smax(smax(smax(d,np.abs(P[...,0])-w,.006),np.abs(P[...,1]-.852)-.070,.006),.05-P[...,2],.004)
def cords(P):
    d=np.full(P.shape[:-1],9,F)
    for s,L in ((-1,1.062),(1,1.076)):
        d=np.minimum(d,cap(P,(s*.030,1.170,.104),(s*.036,1.11,.1285),.0042)); d=np.minimum(d,cap(P,(s*.036,1.11,.1285),(s*.037,L,.134),.0042)); d=np.minimum(d,cap(P,(s*.037,L,.134),(s*.037,L-.014,.134),.0056))
    return d
def pants(P):
    Q=mirror(P)
    d=smin(cap(Q,HIP+V(.004,.03,0),KN,.084,.070),cap(Q,KN,(AN[0],.075,-.008),.072,.060),.03)
    d=smin(d,ell(P,(0,.80,-.002),(.134,.08,.098)),.04)
    y=P[...,1]; d=d-.0045*np.sin(y*105+3*P[...,0])*step(.24,.10,y)
    return smax(smax(d,.062-y,.008),y-.80,.01)
def shoes(P):
    Q=mirror(P); a=AN
    d=cap(Q,a+V(0,.02,-.006),a+V(0,-.02,0),.046,.048); d=smin(d,ell(Q,(a[0]+.004,.050,.056),(.050,.042,.104)),.04)
    return smax(smax(d,.024-P[...,1],.006),P[...,1]-.108,.006)
def collar(P):  # shoe tongue and laces, one accent
    Q=mirror(P); d=np.full(P.shape[:-1],9,F)
    for i in range(3): z=.052+i*.019; y=.0955-i*.0068; d=np.minimum(d,cap(Q,(AN[0]-.022,y,z),(AN[0]+.030,y,z),.0045))
    return d
# ---------- glasses: a dark browline over a thin silver rim ----------
def rimpath(n=60):
    a=np.linspace(0,2*np.pi,n,endpoint=False); w,h=.0435,.0315; p=3.2
    x=np.sign(np.cos(a))*np.abs(np.cos(a))**(2/p)*w; y=np.sign(np.sin(a))*np.abs(np.sin(a))**(2/p)*h
    x=x*(1+.10*(y/h)); X=.0525+x; Y=1.4585+y; Z=.158-.9*np.maximum(0,X-.03)**1.7
    return np.stack([X,Y,Z],-1).astype(F)
RIM=rimpath()
def tube(Q,pts,r,closed=False):
    d=np.full(Q.shape[:-1],9,F); n=len(pts)
    for i in range(n if closed else n-1): d=np.minimum(d,cap(Q,pts[i],pts[(i+1)%n],r))
    return d
def silver(P):
    Q=mirror(P); d=tube(Q,RIM,.0020,True)
    d=np.minimum(d,cap(Q,(0,1.4735,.1585),(.0125,1.4705,.1585),.0024))
    return np.minimum(d,cap(Q,(.016,1.452,.156),(.0125,1.446,.146),.0028))
def brow(P):
    Q=mirror(P); top=RIM[(RIM[:,1]>1.4735)]; top=top[np.argsort(top[:,0])]
    d=tube(Q,top,.0048); ex=top[-1]
    d=np.minimum(d,cap(Q,ex,(.121,1.476,.112),.0046,.0040)); return np.minimum(d,cap(Q,(.121,1.476,.112),(.137,1.468,-.03),.0040,.0036))
def lens(P):
    Q=mirror(P); X=Q[...,0]-.0525; Y=Q[...,1]-1.4585; Z=.158-.9*np.maximum(0,Q[...,0]-.03)**1.7
    g=(np.abs(X/(.0435*(1+.10*Y/.0315)))**3.2+np.abs(Y/.0315)**3.2)**(1/3.2)-1
    return np.maximum(g*.03,np.abs(Q[...,2]-Z)-.0012)

if __name__=='__main__':
    B=((-.17,1.27,-.17),(.17,1.67,.18))
    add('head','face',lambda P:smin(face(P),smax(neck(P),1.30-P[...,1],.01),.03),B[0],B[1],.0032,skull,.35,faceuv,soft=1.0)
    add('hair','hair',hair,(-.2,1.32,-.23),(.2,1.76,.23),.0029,rigid('head'),.42,soft=1.7)
    add('silver','silver',silver,(-.12,1.41,.09),(.12,1.50,.18),.0016,rigid('head'),.12,soft=0)
    add('brow','ink',brow,(-.15,1.45,-.04),(.15,1.51,.18),.0022,rigid('head'),.2,soft=0)
    add('lens','lens',lens,(-.11,1.42,.13),(.11,1.50,.175),.0016,rigid('head'),.02,soft=0)
    # boxer
    full=((-.46,0,-.17),(.46,1.33,.2))
    add('b_skin','skin',lambda P:smax(skin_box(P),P[...,1]-1.325,.004),full[0],full[1],.0065,limbs,.25,soft=1.8)
    add('b_tank','tank',tank,(-.2,.78,-.14),(.2,1.27,.14),.0045,trunk_w:=lambda v:limbs(v,leg=False),.25)
    add('b_shorts','shorts',shorts,(-.26,.46,-.16),(.26,.87,.16),.0055,lambda v:limbs(v,arm=False),.25,soft=1.4)
    add('b_band','white',band,(-.18,.81,-.14),(.18,.89,.14),.005,lambda v:limbs(v,arm=False),.2)
    add('b_stripe','white',stripe,(-.26,.46,-.05),(.26,.84,.05),.0045,lambda v:limbs(v,arm=False),.2)
    add('b_boots','white',boots,(-.19,0,-.11),(.19,.23,.17),.005,lambda v:limbs(v,arm=False),.25)
    add('b_soles','red',soles,(-.18,-.02,-.11),(.18,.05,.19),.005,lambda v:limbs(v,arm=False),.2)
    handy=lambda v:{('hand'+n):(np.sign(v[:,0])==s).astype(F) for n,s in (('L',1),('R',-1))}
    add('b_glove','leather',glove,(-.66,.45,-.13),(.66,.86,.15),.0055,handy,.3)
    add('b_cuff','white',cuff,(-.52,.62,-.08),(.52,.86,.08),.0045,handy,.25)
    add('b_cuffband','sky',cuffband,(-.52,.62,-.08),(.52,.86,.08),.0045,handy,.2)
    # computer scientist
    add('d_neck','skin',lambda P:smax(smax(neck(P),1.15-P[...,1],.01),P[...,1]-1.325,.004),(-.08,1.13,-.09),(.08,1.34,.08),.006,trunk,.3)
    add('d_hand','skin',hand,(-.55,.56,-.08),(.55,.82,.09),.0032,handy,.3,soft=1.0)
    wide=lambda v:limbs(v,leg=False,thick=1)
    add('d_hoodie','hoodie',hoodie,(-.46,.72,-.17),(.46,1.27,.17),.0055,wide,.3,soft=2.0)
    add('d_rib','rib',rib,(-.45,.69,-.16),(.45,.84,.16),.004,wide,.25,soft=0.7)
    add('d_hood','hoodie',hood,(-.16,1.08,-.19),(.16,1.31,.14),.005,lambda v:{'chest':np.ones(len(v),F)},.3,soft=1.8)
    add('d_pocket','hoodie',pocket,(-.13,.76,.03),(.13,.95,.18),.004,wide,.2)
    add('d_cords','white',cords,(-.06,1.03,.09),(.06,1.19,.15),.0026,lambda v:{'chest':np.ones(len(v),F)},.25,soft=0)
    add('d_pants','pants',pants,(-.22,.04,-.14),(.22,.87,.14),.006,lambda v:limbs(v,arm=False),.25,soft=2.0)
    add('d_shoes','white',shoes,(-.18,0,-.09),(.18,.13,.18),.0045,lambda v:limbs(v,arm=False),.25)
    add('d_soles','sole',soles,(-.18,-.02,-.11),(.18,.05,.19),.005,lambda v:limbs(v,arm=False),.2)
    add('d_laces','ink',collar,(-.15,.07,.04),(.15,.11,.10),.0025,lambda v:limbs(v,arm=False),.2,soft=0)
    
    # ---------- write a .glb ----------
    buf=bytearray(); views=[]; acc=[]
    def put(a,typ,ct,target=None,mm=False):
        while len(buf)%4: buf.append(0)
        views.append({k:x for k,x in dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes,target=target).items() if x is not None}); buf.extend(a.tobytes())
        d=dict(bufferView=len(views)-1,componentType=ct,count=len(a) if typ!='SCALAR' else a.size,type=typ)
        if mm: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        acc.append(d); return len(acc)-1
    nodes=[]; pos={b:p for b,_,p in BONES}
    for b,pa,p in BONES: nodes.append(dict(name=b,translation=(p-(pos[pa] if pa else 0)).astype(float).tolist(),children=[]))
    for i,(b,pa,p) in enumerate(BONES):
        if pa: nodes[BI[pa]]['children'].append(i)
    for n in nodes:
        if not n['children']: del n['children']
    ib=np.tile(np.eye(4,dtype=F),(len(BONES),1,1))
    for i,(b,_,p) in enumerate(BONES): ib[i,3,:3]=-p
    ibm=put(ib.reshape(-1,16),'MAT4',5126)
    mats=sorted({p['mat'] for p in parts}); meshes=[]; roots=[0]
    for p in parts:
        at=dict(POSITION=put(p['v'],'VEC3',5126,34962,True),NORMAL=put(p['n'],'VEC3',5126,34962),JOINTS_0=put(p['j'],'VEC4',5121,34962),WEIGHTS_0=put(p['w'].astype(F),'VEC4',5126,34962))
        if p['uv'] is not None: at['TEXCOORD_0']=put(p['uv'],'VEC2',5126,34962)
        meshes.append(dict(name=p['name'],primitives=[dict(attributes=at,indices=put(p['t'].reshape(-1),'SCALAR',5125,34963),material=mats.index(p['mat']))]))
        nodes.append(dict(name=p['name'],mesh=len(meshes)-1,skin=0)); roots.append(len(nodes)-1)
    g=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=roots)],nodes=nodes,meshes=meshes,materials=[dict(name=m) for m in mats],
           skins=[dict(joints=list(range(len(BONES))),inverseBindMatrices=ibm,skeleton=0)],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
    while len(buf)%4: buf.append(0)
    js=json.dumps(g).encode(); js+=b' '*(-len(js)%4)
    with open('raw.glb','wb') as f:
        f.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(buf))); f.write(struct.pack('<II',len(js),0x4E4F534A)+js); f.write(struct.pack('<II',len(buf),0x004E4942)+buf)
    json.dump({p['name']:p['ratio'] for p in parts},open('ratio.json','w'))
