"""Turns the renders in /tmp/rm into the pictures and the plan the page uses."""
import json
from PIL import Image
ROOT=__file__.rsplit('/',3)[0] if __file__.count('/')>2 else '../..'; o=ROOT+'/public/room/'; J={}
for l,h in(('wide',1200),('tall',1240)):
    j=json.load(open(f'/tmp/rm/{l}.json')); sights=json.load(open(ROOT+'/tools/room/sights.json'))[l]['signs']; J[l]=dict(**j['view'],wall=round(j['wall'],2),screens=j['screens'],signs={g['name']:[g['at'],round(g['top']+g['band']/2+.006,4),g['logo']] for g in sights})
    for k in('outside','wall','desk'):
        m=Image.open(f'/tmp/rm/{l}-{k}.png'); m=m.resize((round(h*j['view']['aspect']),h),Image.LANCZOS); m.save(f'{o}{l}-{k}.webp',quality=80 if k!='outside' else 70,alpha_quality=88,method=5)
m=Image.open('/tmp/rm/wide-gloves.png'); m=m.resize((720,800),Image.LANCZOS); m.save(o+'gloves.webp',quality=84,method=5)
json.dump(J,open(ROOT+'/app/_components/room/plan.json','w'),separators=(',',':'))
