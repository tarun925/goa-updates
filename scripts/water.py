"""Offline Stage 10. Local metres, existing region.js coastline, no external imagery."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

data = json.loads(Path('dist/region.js').read_text().split('=',1)[1].rstrip(';\n'))
out = Path('dist/environment')
size = (1536,2048)
def pixels(p):
    return [((x+768)/2,(z+2176)/2) for x,z in p]

# Distance to the actual line segments. Only shading uses this field.
d = np.full(size[::-1], 112., dtype=np.float32)
coast = pixels(data['coast'])
for (x,y),(u,v) in zip(coast,coast[1:]):
    j,i = np.ogrid[max(0,int(min(y,v))-58):min(size[1],int(max(y,v))+59),
                   max(0,int(min(x,u))-58):min(size[0],int(max(x,u))+59)]
    if not i.size or not j.size:
        continue
    a,b = u-x,v-y
    t = np.clip(((i-x)*a+(j-y)*b)/max(.000001,a*a+b*b),0,1)
    d[j,i] = np.minimum(d[j,i],2*np.hypot(i-x-a*t,j-y-b*t))
sand = Image.new('L',size)
for k,p in data['zones']:
    if k==1:
        ImageDraw.Draw(sand).polygon(pixels(p),255)
# Scan-convert at sample centres to avoid rounding the sign near a narrow inlet.
ocean = np.zeros_like(d,dtype=bool)
for (x,y),(u,v) in zip(coast,coast[1:]):
    for row in range(max(0,int(np.ceil(min(y,v)))),min(size[1],int(np.ceil(max(y,v))))):
        cut = x+(u-x)*(row-y)/(v-y)
        ocean[row,:max(0,int(np.ceil(cut)))] ^= True
signed = np.where(np.asarray(ocean),d,-d)
red = np.clip(np.round(32+2*signed),0,255).astype('uint8')
green = gaussian_filter(np.asarray(sand,dtype=float),3).astype('uint8')
Image.fromarray(np.stack((red,green,red*0),axis=-1)).save(out/'tideline.webp',lossless=True)

# Periodic height derivatives and a separate foam breakup channel.
rng = np.random.default_rng(10482)
def noise(s):
    n = gaussian_filter(rng.normal(size=(256,256)),s,mode='wrap')
    return n/n.std()
h = noise((3,7))+.32*noise((1.6,3))+.09*noise(.9)
channels = [np.roll(h,1,i)-np.roll(h,-1,i) for i in [1,0]]+[noise(5)+.65*noise(1)]
tex = np.stack([np.clip(128+c/c.std()*40,0,255) for c in channels],axis=-1)
Image.fromarray(tex.astype('uint8')).save(out/'ripples.png')
