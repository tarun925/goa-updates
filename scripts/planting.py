"""Optional offline Stage 03 refresh from the committed region and street polygons."""
import collections
import gzip
import json
import math
import random
from pathlib import Path

from shapely import LineString, Point, Polygon, STRtree, box, union_all

out = Path('dist/environment')
region = json.loads(Path('dist/region.js').read_text().split('=', 1)[1].strip().rstrip(';'))
roads = json.loads(gzip.decompress((out/'roads.bin').read_bytes()))
rng = random.Random(75125)
coast = LineString(region['coast'])
blocks = [Polygon(region['coast']+[[-4300, 3000], [-4300, -4600], [2400, -4600]])]
blocks += [Polygon(p).buffer(0) for p, *_ in region['houses']]
blocks += [box(883,-1276,973,-1171), box(1209,-906,1270,-837),
           box(697,-916,727,-896), box(800,-1039,832,-1017)]
zones = collections.defaultdict(list)
for k, p in region['zones']:
    poly = Polygon(p).buffer(0) if k else LineString(p).buffer(5)
    if k <= 3:
        blocks.append(poly)
    else:
        zones[k].append(poly)

def ring(points):
    return [(x*.01,y*.01) for x,y in points]

for k, p, *holes in roads:
    if k < 5:
        blocks.append(Polygon(ring(p),[ring(h) for h in holes]).buffer(0))
footprint_index=STRtree(blocks)
print("Mapped on blocked surface",[(x,z) for x,z,h,*tag in region["trees"] if tag and footprint_index.query(Point(x,z),predicate="intersects").size])
# Keep sight lines clear at shared junctions, crossings and roundabouts.
nodes = collections.Counter(tuple(p) for w,line,*_ in region['roads'] if w>=4 for p in line)
blocks.extend(Point(p).buffer(8) for p,n in nodes.items() if n>1)
blocks.extend(Point(p).buffer(5) for p in region['signals'])
blocks.append(Point(10,0).buffer(32))
index = STRtree(blocks)
cover = {k:union_all(v) for k,v in zones.items()}
stems = collections.defaultdict(list)
rows = []
conflicts = []
def add(x,z,h,kind,source):
    x,z = round(x,1),round(z,1)
    p = Point(x,z)
    radius = [2.5,1.6,3.5,4.6,4.6,2.3,1,.6,.4][kind]
    cell = int(x//10),int(z//10)
    if source:
        for i in range(cell[0]-1,cell[0]+2):
            for j in range(cell[1]-1,cell[1]+2):
                for u,v,r in stems[i,j]:
                    if math.hypot(u-x,v-z) < .92*(r+radius):
                        return
    # Check geometry, not a bounding rectangle. Include all rendered road rings.
    if index.query(p,predicate='dwithin',distance=radius+.45).size:
        if source:
            return
        conflicts.append((x,z))
    stems[cell].append((x,z,radius))
    rows.append([x,z,round(h,1),kind,source]+([1] if source==0 and footprint_index.query(p,predicate="intersects").size else []))

def species(p,coastal=False):
    if coastal or coast.distance(p)<55:
        return rng.choice([0,0,0,1,5,5])
    if cover[5].contains(p):
        return rng.choice([2,3,4,2,0,5])
    return rng.choice([0,1,2,2,4,1,3])

# Mapped tree points have an explicit fourth flag. Keep each exactly once.
for x,z,h,*tag in region['trees']:
    if tag:
        add(x,z,h,species(Point(x,z)),0)
for x,z,h,*tag in region['trees']:
    if not tag:
        add(x,z,abs(h),species(Point(x,z),h<0),1)
trees = len(rows)
for k in (5,6,4):
    for p in zones[k]:
        a,b,c,d=p.bounds
        if (c-a)*(d-b)>2e6:
            continue
        for _ in range(int((c-a)*(d-b)/(28 if k==5 else 47))):
            x,z=rng.uniform(a,c),rng.uniform(b,d)
            if not (-470<x<2220 and -1930<z<1250 and p.contains(Point(x,z))):
                continue
            draw=rng.random()
            if draw<(.36 if k==5 else .13):
                add(x,z,rng.uniform(7,16),species(Point(x,z)),2)
            elif draw<.64:
                add(x,z,rng.uniform(.7,2.2),6,2)
            else:
                add(x,z,rng.uniform(.24,.75),8,2)
for w,line,*_ in region['roads']:
    if w<6:
        continue
    road=LineString(line)
    for side in (-1,1):
        for m in range(9,int(road.length)-6,11):
            p=road.interpolate(m)
            q=road.interpolate(m+1)
            d=side*(w/2+rng.uniform(3.4,6.7))
            x,z=p.x+(q.y-p.y)*d,p.y+(p.x-q.x)*d
            k=rng.choice([1,2,0,7,7,7,6,8])
            add(x,z,rng.uniform(7,14) if k<6 else rng.uniform(.45,1.3) if k!=8 else .42,k,3)
assert len([r for r in rows if not r[4]])==43
print('Mapped points inside buffer',conflicts)
print(len(rows),collections.Counter(q[3] for q in rows), collections.Counter(q[4] for q in rows))
print([r for r in rows if r[3]==0 and -140<r[0]<0 and -100<r[1]<0][:8])
(out/'planting.bin').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
