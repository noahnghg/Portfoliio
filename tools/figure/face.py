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
        soft(im,lambda d:el(d,(s*.066,1.405),(.026,.018)),(232,140,118),.012,.42)
        soft(im,lambda d:el(d,(s*.050,1.470),(.034,.017)),(196,138,110),.009,.34)
        soft(im,lambda d:el(d,(s*.128,1.445),(.012,.030)),(222,140,115),.006,.6)
    soft(im,lambda d:el(d,(0,1.412),(.019,.010)),(226,142,116),.007,.45)
    soft(im,lambda d:el(d,(0,1.399),(.021,.0035)),(176,112,90),.0028,.6)
    soft(im,lambda d:el(d,(0,1.334),(.024,.004)),(196,138,112),.005,.6)
    for s in (-1,1):
        cx,cy=.0505,1.4595
        up=curve([(cx-.0225,cy-.0035),(cx-.010,cy+.0175),(cx+.012,cy+.0165),(cx+.0235,cy+.0025)]); lo=curve([(cx+.0235,cy+.0025),(cx+.012,cy-.0125),(cx-.010,cy-.0125),(cx-.0225,cy-.0035)])
        d=ImageDraw.Draw(im)
        if blink:
            mid=curve([(cx-.0225,cy-.004),(cx-.008,cy-.011),(cx+.012,cy-.010),(cx+.0235,cy-.001)],80); stroke(d,px(mid,s),.0021,.0009,(40,26,26))
        else:
            m=Image.new('L',(S,S),0); ImageDraw.Draw(m).polygon(px(np.vstack([up,lo]),s),fill=255); m=m.filter(ImageFilter.GaussianBlur(1.2))
            e=Image.new('RGB',(S,S),(247,243,240)); de=ImageDraw.Draw(e)
            def disc(c,r,f): de.ellipse([X(s*c[0])-r*U,Y(c[1])-r*U,X(s*c[0])+r*U,Y(c[1])+r*U],fill=f)
            disc((cx-.0005,cy+.0015),.0122,(38,22,18)); disc((cx-.0005,cy+.0005),.0098,(74,44,31)); disc((cx-.0005,cy+.0015),.0064,(14,9,10))
            sh=Image.new('L',(S,S),0); stroke(ImageDraw.Draw(sh),px(up,s),.0042,.003,150); e.paste((60,36,34),(0,0),sh.filter(ImageFilter.GaussianBlur(.0016*U)))
            de.ellipse([X(s*cx-.0052)-.0030*U,Y(cy+.0062)-.0030*U,X(s*cx-.0052)+.0030*U,Y(cy+.0062)+.0030*U],fill=(255,255,255))
            de.ellipse([X(s*cx+.0045)-.0013*U,Y(cy-.0045)-.0013*U,X(s*cx+.0045)+.0013*U,Y(cy-.0045)+.0013*U],fill=(226,214,210))
            im.paste(e,(0,0),m); d=ImageDraw.Draw(im)
            stroke(d,px(curve([(cx-.0228,cy-.0036),(cx-.010,cy+.0178),(cx+.012,cy+.0172),(cx+.0262,cy+.0040)],90),s),.0021,.0008,(28,18,20))
            stroke(d,px(curve([(cx-.018,cy+.0085),(cx-.006,cy+.0215),(cx+.012,cy+.0205),(cx+.0255,cy+.0095)],90),s),.0006,.0002,(168,108,86))
            stroke(d,px(lo[4:-4],s),.0005,.0002,(186,124,104))
        bw=curve([(cx-.0215,1.4925),(cx-.004,1.5025),(cx+.012,1.5035),(cx+.030,1.4945)],110)
        stroke(d,px(bw,s),.0040,.0011,(30,24,28))
    # a small closed smile
    d=ImageDraw.Draw(im)
    U1=curve([(-.031,1.3625),(-.014,1.3725),(-.004,1.3725),(0,1.3705)]); U2=curve([(0,1.3705),(.004,1.3725),(.014,1.3725),(.031,1.3635)])
    L=curve([(.031,1.3635),(.018,1.3400),(-.018,1.3395),(-.031,1.3625)])
    m=Image.new('L',(S,S),0); ImageDraw.Draw(m).polygon(px(np.vstack([U1,U2,L])),fill=255); m=m.filter(ImageFilter.GaussianBlur(.0011*U))
    im.paste((214,122,112),(0,0),m)
    soft(im,lambda d:el(d,(0,1.3515),(.013,.0028)),(240,166,154),.0024,.6)
    d=ImageDraw.Draw(im); stroke(d,px(curve([(-.0345,1.3650),(-.016,1.3565),(.016,1.3565),(.0345,1.3665)],120)),.0011,.0009,(120,52,52))
    return im.resize((1024,1024),Image.LANCZOS)
face(0).save('../../public/figure/face.webp',quality=86); face(1).save('../../public/figure/blink.webp',quality=86)
