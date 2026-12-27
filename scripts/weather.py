"""Regenerate Stage 05 masks from the committed local metre datasets."""
import gzip, json, math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from shapely import Polygon, LineString, STRtree, union_all, prepare

out=Path('dist/environment')
r=json.loads(Path('dist/region.js').read_text().split('=',1)[1].strip().rstrip(';'))
def read(name):
    return json.loads(gzip.decompress((out/name).read_bytes()))
rng=random.Random(215941)
def uv(p,scale=1):
    return [((x+768)/scale,(z+2176)/scale) for x,z in p]

# RGB: canopy, coconut canopy, windblown sand near mapped beaches.
canopy,palms,beach=[Image.new('L',(768,1024)) for _ in range(3)]
for x,z,h,k,_,*blocked in read('planting.bin'):
    if blocked or k>5: continue
    i,j=uv([(x,z)],4)[0]
    for channel in ([canopy,palms] if k==0 else [canopy]):
        ImageDraw.Draw(channel).ellipse((i-1,j-1,i+1,j+1),255)
for k,p in r['zones']:
    if k==1: ImageDraw.Draw(beach).polygon(uv(p,4),255)
def blur(im,s):
    return Image.fromarray(gaussian_filter(np.asarray(im),s))
Image.merge('RGB',(blur(canopy,.83),blur(palms,.7),blur(beach,11))).save(out/'exposure.webp',quality=92)

# Signed mask. Darker values are wheel tracks, lighter values are dusty margins.
# Merge cache tile cuts before drawing any boundaries.
def polygon(p,*holes):
    return Polygon(np.array(p)*.01,[np.array(h)*.01 for h in holes]).buffer(0)
layers=read('roads.bin')
drive=union_all([polygon(*g) for k,*g in layers if k==0])
marks=STRtree([polygon(*g) for k,*g in layers if k==5])
prepare(drive)
mask=Image.new('L',(3072,4096),128)
draw=ImageDraw.Draw(mask)
decals=[]
for w,p,lanes,*_ in r['roads']:
    if w<4: continue
    line=LineString(p)
    for i in range(lanes):
        for side in [-1,1]:
            curve=line.offset_curve(w*((i+.5)/lanes-.5)+side*.79)
            if curve.geom_type=='LineString' and len(curve.coords)>1:
                draw.line(uv(curve.coords),27)
    m=rng.uniform(4,29)
    while m<line.length-3:
        kind=rng.choices([0,1,2,3],[4,2,2,2])[0]
        length,width=[(.69,.38),(.62,.62),(rng.uniform(1.6,3.4),1.24),(2.15,.43)][kind]
        side=rng.choice([-1,1])
        offset=side*(w/2-.41 if kind==0 else rng.uniform(.22,.31)*w)
        a,b=line.interpolate(m-.6),line.interpolate(m+.6)
        angle=math.atan2(b.y-a.y,b.x-a.x)
        c,s=math.cos(angle),math.sin(angle)
        center=line.interpolate(m)
        x,z=center.x-s*offset,center.y+c*offset
        pad=Polygon([(x+c*u*length-s*v*width,z+s*u*length+c*v*width)
                     for u,v in [(-.55,-.55),(-.55,.55),(.55,.55),(.55,-.55)]])
        if drive.contains(pad) and not marks.query(pad,predicate='intersects').size and (kind or drive.boundary.distance(pad)<.45):
            decals.append([kind,round(x,3),round(z,3),round(angle,5),round(length,3),width])
        m+=rng.uniform(25,59)
for g in drive.geoms:
    for ring in [g.exterior,*g.interiors]:
        draw.line(uv(ring.coords),255,width=1)
# 1 m mask is sampled only on asphalt, including at cache boundaries.
data=mask.tobytes()
(out/'wear.bin').write_bytes(gzip.compress(data+json.dumps(decals,separators=(',',':')).encode(),mtime=0))
print('Road details',len(decals),[d for d in decals if math.dist(d[1:3],(215,-237))<48])

# Original monochrome coverage masks for ground litter. Keep a wrap margin.
leaves,fronds,stones=[Image.new('L',(1024,1024)) for _ in range(3)]
for im,count in [(leaves,195),(stones,115)]:
    pen=ImageDraw.Draw(im)
    for _ in range(count):
        x,y=rng.uniform(15,1009),rng.uniform(15,1009)
        a=rng.random()*math.tau
        c,s=math.cos(a),math.sin(a)
        l=rng.uniform(4,11) if im is leaves else rng.uniform(2,6)
        w=l*(.34 if im is leaves else .74)
        pen.polygon([(x+l*c*u-w*s*v,y+l*s*u+w*c*v) for u,v in [(-1,0),(-.2,1),(.45,.73),(1,0),(.1,-1),(-.48,-.72)]],rng.randint(140,255))
pen=ImageDraw.Draw(fronds)
for x,y,a in [(143,110,.5),(839,287,2.4),(382,683,-.67),(809,836,3.34)]:
    c,s=math.cos(a),math.sin(a)
    def xy(t,v=0):
        return x+193*t*c-s*(36*t*t+v),y+193*t*s+c*(36*t*t+v)
    pen.line([xy(i/50) for i in range(51)],255,3)
    for sign in (-1,1):
        for i in range(6,47):
            t=i/50
            w=sign*rng.uniform(17,39)*math.sin(math.pi*t)
            pen.line([xy(t),xy(t+.065,w*.76),xy(t+.14,w)],rng.randint(125,244),2)
Image.merge('RGB',(leaves,fronds,stones)).save(out/'litter.webp',lossless=True)
