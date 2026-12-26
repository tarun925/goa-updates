import xml.etree.ElementTree as E,collections,json
root=E.parse('/tmp/goa.xml')
N={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in root.findall('node')}
def tags(w):return {t.get('k'):t.get('v') for t in w.findall('tag')}
def pts(w): return [N[n.get('ref')] for n in w.findall('nd')] if w.tag=='way' else [N[w.get('id')]]
def mid(p):return [round(sum(q)/len(q),6) for q in zip(*p)]
from shapely.geometry import LineString,Polygon,Point,box
from shapely.ops import unary_union
import random,math
random.seed(143)
def xy(p):
 return [round((p[0]-73.809)*107250,1),round((15.4833-p[1])*110650,1)]
def listp(w):
 return [xy(v) for v in pts(w)]
ws={w.get('id'):w for w in root.findall('way')}
coast=listp(ws['590981193'])+listp(ws['280175971'])[1:53]
sea=Polygon(coast+ [[-4500,2300],[-4500,-3600],[2400,-3600]]).buffer(0)
view=box(-750,-1940,2260,1240)
roads=[];houses=[];zones=[];obstacles=[sea];trees=[]
kinds={'trunk':17,'primary':15,'secondary':13,'tertiary':11,'residential':7,'unclassified':7,'service':4,'footway':2,'pedestrian':4,'cycleway':2,'living_street':6,'path':1.7}
for w in ws.values():
 t=tags(w);p=listp(w)
 if len(p)<2:continue
 l=LineString(p)
 if not view.intersects(l):continue
 if 'highway' in t and t.get('highway') not in ('construction','proposed'):
  width=kinds.get(t['highway'],4)
  roads.append([width,p]);obstacles.append(l.buffer(width/2+2.4,quad_segs=2))
 elif t.get('waterway') in ('tidal_channel','stream','drain'):
  zones.append([0,p]);obstacles.append(l.buffer(7))
 elif len(p)>3 and p[0]==p[-1]:
  shape=Polygon(p).buffer(0)
  if 'building' in t:
   if shape.area<14 or not view.contains(shape.centroid):continue
   obstacles.append(shape.buffer(1.5));rect=shape.minimum_rotated_rectangle
   if rect.is_empty or not hasattr(rect,'exterior'): continue
   corners=list(rect.exterior.coords)[:4]
   h=round(random.uniform(7,18))
   try:h=float(t.get('height',float(t.get('building:levels',h/3))*3))
   except:pass
   houses.append([[[round(x,1),round(y,1)] for x,y in corners],max(5,min(h,45)),t.get('name','')])
  elif t.get('leisure') in ('park','garden','pitch','playground','swimming_pool') or t.get('natural') in ('beach','water','wood') or t.get('amenity')=='parking':
   kind=1 if t.get('natural')=='beach' else 2 if t.get('natural')=='water' or t.get('leisure')=='swimming_pool' else 3 if t.get('amenity')=='parking' else 4
   zones.append([kind,p]);obstacles.append(shape)
ex=unary_union(obstacles)
from shapely.prepared import prep
empty=prep(ex)
# Fill unmapped gaps with decorative greenery and illustrative architecture.
from shapely.affinity import rotate
fills=[]
for i in range(15000):
 x=random.randrange(-270,2100); y=random.randrange(-1810,980)
 if x<5 and y>70 or empty.intersects(Point(x,y)):continue
 if i%9==0 and x>50:
  a=random.randint(6,12);b=random.randint(6,10)
  q=rotate(box(x-a,y-b,x+a,y+b),random.choice([-42,-40,5,-16]))
  if not empty.intersects(q) and all(q.distance(f)>6 for f in fills[-80:]):
   fills.append(q)
   houses.append([[[round(x,1),round(y,1)] for x,y in list(q.exterior.coords)[:4]],random.randint(6,13),'illustrative'])
 else: trees.append([x,y,random.randint(6,17)])
for xx,yy in zip(coast,coast[1:]):
 a=LineString([xx,yy])
 for i in range(0,int(a.length),12):
  z=a.interpolate(i)
  if view.contains(z) and z.y<1000:trees.append([round(z.x)+random.randint(22,52),round(z.y)+random.randint(12,45),-random.randint(11,19)])
print(len(roads),len(houses),len(fills),len(trees),len(zones))
data=dict(roads=sorted(roads),houses=houses,trees=trees,zones=zones,coast=coast)
with open('dist/region.js','w') as f:f.write('const region='+json.dumps(data,separators=(',',':'))+';')
