import json,gzip,math,collections
from shapely import Polygon, union_all, prepare
from pathlib import Path
out=Path('dist/environment')
r=json.loads(gzip.decompress((out/'roads.bin').read_bytes()))
def ring(v):return [(x/100,z/100) for x,z in v]
def layer(kind):
 a=union_all([Polygon(ring(p),list(map(ring,h))).buffer(0) for k,p,*h in r if k==kind]);prepare(a);return a
drive,paint=layer(0),layer(5)
data=gzip.decompress((out/'wear.bin').read_bytes())
decals=json.loads(data[3072*4096:])
for k,x,z,a,l,w in decals:
 c,s=math.cos(a),math.sin(a)
 pad=Polygon([(x+c*u*l-s*v*w,z+s*u*l+c*v*w) for u,v in [(-.5,-.5),(-.5,.5),(.5,.5),(.5,-.5)]])
 assert drive.contains(pad) and not paint.intersects(pad)
print(collections.Counter(d[0] for d in decals))
