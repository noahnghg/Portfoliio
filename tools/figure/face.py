from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
S=2048; U=S/.32
X=lambda x:(x+.16)*U; Y=lambda y:S-(y-1.27)*U
SKIN=(236,190,158)
def soft(img,shape,col,blur,alpha):
    m=Image.new('L',(S,S),0); shape(ImageDraw.Draw(m)); m=m.filter(ImageFilter.GaussianBlur(blur*U)).point(lambda v:int(v*alpha))
    img.paste(Image.new('RGB',(S,S),col),(0,0),m)
def curve(pts,n=40):
    from numpy import linspace
    P=np.array(pts,float); t=np.linspace(0,1,n)[:,None]
    if len(P)==3: return (1-t)**2*P[0]+2*t*(1-t)*P[1]+t*t*P[2]
    return (1-t)**3*P[0]+3*t*(1-t)**2*P[1]+3*t*t*(1-t)*P[2]+t**3*P[3]
def px(a,s=1): return [(X(s*p[0]),Y(p[1])) for p in a]
def el(d,c,r): d.ellipse([X(c[0]-r[0]),Y(c[1]+r[1]),X(c[0]+r[0]),Y(c[1]-r[1])],fill=255)
def stroke(d,pts,w0,w1,fill):   # tapered line
    n=len(pts)
    for i,(x,y) in enumerate(pts):
        t=i/(n-1); w=(w0+(w1-w0)*abs(2*t-1)**1.6)*U; d.ellipse([x-w,y-w,x+w,y+w],fill=fill)
def face(blink):
    im=Image.new('RGB',(S,S),SKIN)
    for s in (-1,1):
        soft(im,lambda d:el(d,(s*.066,1.405),(.026,.018)),(226,146,120),.014,.20)
        soft(im,lambda d:el(d,(s*.050,1.470),(.034,.017)),(190,132,104),.009,.40)
        soft(im,lambda d:el(d,(s*.128,1.445),(.012,.030)),(222,144,118),.006,.45)
    soft(im,lambda d:el(d,(0,1.412),(.019,.010)),(224,150,122),.007,.25)
    soft(im,lambda d:el(d,(0,1.399),(.021,.0035)),(176,112,90),.0028,.6)
    soft(im,lambda d:el(d,(0,1.342),(.020,.0035)),(192,136,110),.005,.6)
    for s in (-1,1):
        cx,cy=.0505,1.4595
        up=curve([(cx-.0235,cy-.0050),(cx-.010,cy+.0180),(cx+.013,cy+.0190),(cx+.0245,cy+.0040)]); lo=curve([(cx+.0245,cy+.0040),(cx+.013,cy-.0120),(cx-.008,cy-.0130),(cx-.0235,cy-.0050)])
        d=ImageDraw.Draw(im)
        if blink:
            mid=curve([(cx-.0225,cy-.004),(cx-.008,cy-.011),(cx+.012,cy-.010),(cx+.0235,cy-.001)],80); stroke(d,px(mid,s),.0021,.0009,(40,26,26))
        else:
            m=Image.new('L',(S,S),0); ImageDraw.Draw(m).polygon(px(np.vstack([up,lo]),s),fill=255); m=m.filter(ImageFilter.GaussianBlur(1.2))
            e=Image.new('RGB',(S,S),(247,243,240)); de=ImageDraw.Draw(e)
            def disc(c,r,f): de.ellipse([X(s*c[0])-r*U,Y(c[1])-r*U,X(s*c[0])+r*U,Y(c[1])+r*U],fill=f)
            disc((cx-.0005,cy+.0015),.0130,(38,22,18)); disc((cx-.0005,cy+.0005),.0106,(82,49,33)); disc((cx-.0005,cy+.0015),.0064,(14,9,10))
            sh=Image.new('L',(S,S),0); stroke(ImageDraw.Draw(sh),px(up,s),.0042,.003,150); e.paste((60,36,34),(0,0),sh.filter(ImageFilter.GaussianBlur(.0016*U)))
            de.ellipse([X(s*cx-.0052)-.0030*U,Y(cy+.0062)-.0030*U,X(s*cx-.0052)+.0030*U,Y(cy+.0062)+.0030*U],fill=(255,255,255))
            de.ellipse([X(s*cx+.0045)-.0013*U,Y(cy-.0045)-.0013*U,X(s*cx+.0045)+.0013*U,Y(cy-.0045)+.0013*U],fill=(226,214,210))
            im.paste(e,(0,0),m); d=ImageDraw.Draw(im)
            stroke(d,px(curve([(cx-.0238,cy-.0051),(cx-.010,cy+.0183),(cx+.013,cy+.0197),(cx+.0268,cy+.0056)],90),s),.0019,.0009,(28,18,20))
            stroke(d,px(curve([(cx-.019,cy+.0055),(cx-.007,cy+.0218),(cx+.012,cy+.0228),(cx+.0265,cy+.0105)],90),s),.0006,.0002,(168,108,86))
            stroke(d,px(lo[4:-4],s),.0005,.0002,(186,124,104))
        bw=curve([(cx-.0245,1.4900),(cx-.006,1.4965),(cx+.014,1.5015),(cx+.033,1.4935)],110); b=px(bw,s)
        for i,(x,y) in enumerate(b): w=np.interp(i/109,[0,.12,.6,1],[.0034,.0046,.0042,.0010])*U; d.ellipse([x-w,y-w,x+w,y+w],fill=(34,27,30))
    # a small closed smile
    d=ImageDraw.Draw(im)
    U1=curve([(-.028,1.3640),(-.013,1.3722),(-.004,1.3728),(0,1.3712)]); U2=curve([(0,1.3712),(.004,1.3728),(.013,1.3725),(.028,1.3655)])
    L=curve([(.028,1.3655),(.014,1.3480),(-.014,1.3478),(-.028,1.3640)])
    m=Image.new('L',(S,S),0); ImageDraw.Draw(m).polygon(px(np.vstack([U1,U2,L])),fill=255); m=m.filter(ImageFilter.GaussianBlur(.0013*U))
    im.paste((208,138,120),(0,0),m)
    soft(im,lambda d:el(d,(0,1.3545),(.011,.0022)),(226,158,140),.0024,.5)
    # a quiet smile that lifts more on one side
    d=ImageDraw.Draw(im); stroke(d,px(curve([(-.0300,1.3648),(-.013,1.3600),(.013,1.3592),(.0335,1.3690)],120)),.0009,.0007,(118,58,52))
    return im.resize((1024,1024),Image.LANCZOS)
face(0).save('../../public/figure/face.webp',quality=86); face(1).save('../../public/figure/blink.webp',quality=86)
