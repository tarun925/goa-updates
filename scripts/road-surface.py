"""Optional offline cache refresh with Shapely 2.1.2. Run from repository root."""
import gzip,json
from pathlib import Path
from shapely import Polygon,LineString,union_all,box,get_parts,STRtree
from shapely.ops import substring
region=json.loads(Path("dist/region.js").read_text().split('=',1)[1].strip().rstrip(';'))
buildings=union_all([Polygon(p,more[5] if len(more)>5 else []).buffer(0) for p,*more in region['houses']])
roads=[(w,LineString(p),lanes,one) for w,p,lanes,_,one in region['roads']]
def merge(seq):
    return union_all(list(seq),grid_size=.001)
def band(l,w):
    return l.buffer(w,quad_segs=3)
asphalt=merge(band(l,w/2) for w,l,*_ in roads if w>=4)
paths=merge(band(l,w/2) for w,l,*_ in roads if w<4)
wide=merge(band(l,w/2+1.55) for w,l,*_ in roads if w>=6)
pad=buildings.buffer(.025,quad_segs=2)
drive=asphalt-pad
walk=paths-asphalt-pad
side=wide-asphalt-paths-pad
kerb=band(asphalt.boundary,.21)&side
# Retain the planted islands between divided carriageways and inside circles.
islands=merge(Polygon(r) for g in get_parts(asphalt) for r in g.interiors
              if 4<Polygon(r).area<1300 and (Polygon(r).area/r.length<2 or Polygon(r).contains(box(9,-1,11,1))))
median=islands-paths-pad
side=side-median
kerb=kerb | (band(asphalt.boundary,.22)&median)
layers=[drive,walk,side,median,kerb]
for i,s in enumerate(layers):
    assert s.intersection(buildings).area<1e-5
# Paint centre dashes with phase continuous through bends. Leave junctions clear.
shapes=[band(l,w/2+.5) for w,l,*_ in roads]
tree=STRtree(shapes)
marks=[]
for i,(w,l,lanes,one) in enumerate(roads):
    if w<6 or lanes<2:continue
    other=merge(shapes[j] for j in tree.query(l) if j!=i and roads[j][0]>=4)
    for n in range(1,lanes):
        line=l.offset_curve(w*(n/lanes-.5)) if n*2!=lanes else l
        if line.geom_type!='LineString':continue
        for m in range(2,int(line.length-2),7):
            seg=substring(line,m,min(m+3,line.length))
            if seg.length and not seg.intersects(other):marks.append(seg.buffer(.085,cap_style='flat'))
layers.append(merge(marks)&drive)
# Split long irregular polygon rings into local cells before browser triangulation.
def ring(r):
    return [[round(x*100),round(y*100)] for x,y in list(r.coords)[:-1]]
out=[]
for i,s in enumerate(layers):
    for p in get_parts(s):
        if p.geom_type!='Polygon':continue
        a,b,c,d=[int(v//192) for v in p.bounds]
        for x in range(a,c+1):
            for y in range(b,d+1):
                for q in get_parts(p&box(x*192,y*192,x*192+192,y*192+192)):
                    if q.geom_type=='Polygon' and q.area>.01:
                        out.append([i,ring(q.exterior),*[ring(h) for h in q.interiors]])
Path('dist/environment/roads.bin').write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0))
print(len(roads),len(out),len(marks))
