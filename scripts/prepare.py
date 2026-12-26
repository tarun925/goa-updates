"""Compile the local Panaji snapshot. Coordinates are metres east and south."""
import collections, gzip, json, random, xml.etree.ElementTree as E
import numpy as np
import pyproj, rasterio, shapely
from rasterio.windows import Window
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep
from heights import tiles

# Read only the full-resolution height band blocks fetched by heights.py.
tr = pyproj.Transformer.from_crs(4326,32643,always_xy=True)
x0,y0=371250,1714300
grid=np.zeros((7100,6900),np.float32)
for token in tiles:
    with rasterio.open('/tmp/tile_'+token+'.tif') as dataset:
        x,y=round((dataset.transform.c-x0)*2),round((y0-dataset.transform.f)*2)
        i,j=max(0,x),max(0,y)
        k,l=min(6900,x+25000),min(7100,y+25000)
        grid[j:l,i:k]=dataset.read(2,window=Window(i-x,j-y,k-i,l-j))

def height(shape, tags):
    if tags.get('building:levels','').isdigit():
        return round(3.2*int(tags['building:levels']),1),'levels'
    # Median over a grid of points inside the footprint. Exclude edges and
    # low returns, allowing for positional uncertainty in the 4 m model.
    a,b,c,d=shape.bounds
    x,y=np.meshgrid(np.arange(a+.75,c,1.75),np.arange(b+.75,d,1.75))
    mask=shapely.contains_xy(shape.buffer(-.5),x,y)
    u,v=tr.transform(73.809+x[mask]/107250,15.4833-y[mask]/110650)
    i,j=((u-x0)*2).astype(int),((y0-v)*2).astype(int)
    valid=(i>=0)&(j>=0)&(i<6900)&(j<7100)
    samples=grid[j[valid],i[valid]]
    keep=samples[(samples>=2.5)&(samples<=60)]
    if len(keep)>=max(3,len(samples)*.25):
        return round(float(np.median(keep)),1),'satellite'
    return (3.5 if shape.area<70 else 6.5 if shape.area<250 else 10),'fallback'

def xy(p):
    return [round((p[0]-73.809)*107250,1),round((15.4833-p[1])*110650,1)]
def tags(w):
    return {t.get('k'):t.get('v') for t in w.findall('tag')}
root=E.parse('/tmp/goa.xml')
nodes={n.get('id'):xy([float(n.get('lon')),float(n.get('lat'))]) for n in root.findall('node')}
ways={w.get('id'):w for w in root.findall('way')}
def points(w):
    return [nodes[n.get('ref')] for n in w.findall('nd')]
coast=points(ways['590981193'])+points(ways['280175971'])[1:53]
sea=Polygon(coast+[[-4500,2300],[-4500,-3600],[2400,-3600]]).buffer(0)
view=box(-750,-1940,2260,1240)
roads,houses,zones,trees,lamps,signals=[],[],[],[],[],[]
wood,barriers,buildings=[],[sea],[]
random.seed(723)
for n in root.findall('node'):
    p=nodes[n.get('id')]
    if not view.contains(Point(p)):continue
    t=tags(n)
    if t.get('natural')=='tree':trees.append([*p,12,1])
    if t.get('highway')=='street_lamp':lamps.append(p)
    if t.get('highway')=='traffic_signals':signals.append(p)

def add(shape,t,source):
    if shape.geom_type!='Polygon' or shape.area<14 or not view.contains(shape.centroid):return
    h,reason=height(shape,t)
    outline=shape.simplify(.32,preserve_topology=True)
    outline=shapely.orient_polygons(outline)
    p=[[round(x,1),round(y,1)] for x,y in list(outline.exterior.coords)[:-1]]
    if len(p)<3:return
    houses.append([p,h,t.get('name','') if source=='osm' else '',reason,source,t.get('roof:shape','')])
    buildings.append(shape)

widths={'primary':11,'secondary':9,'tertiary':8,'residential':6,'unclassified':6,'service':4,'footway':1.8,'cycleway':2,'steps':1.6,'pedestrian':4,'path':1.6}
for w in ways.values():
    t=tags(w);p=points(w)
    if len(p)<2 or not view.intersects(LineString(p)):continue
    if 'highway' in t and t['highway'] not in ('construction','proposed'):
        width=widths.get(t['highway'],4)
        if t.get('oneway')=='yes' and width>=8:width=7.2
        lanes=int(t.get('lanes',2 if width>=7 else 1))
        roads.append([width,p,lanes,t.get('surface',''),t.get('oneway')=='yes'])
        barriers.append(LineString(p).buffer(width/2+.65,quad_segs=2))
    elif t.get('waterway') in ('tidal_channel','stream','drain'):
        zones.append([0,p]);barriers.append(LineString(p).buffer(5))
    elif len(p)>3 and p[0]==p[-1]:
        poly=Polygon(p).buffer(0)
        if 'building' in t:add(poly,t,'osm')
        else:
            kind={'beach':1,'water':2,'wood':5,'wetland':6,'scrub':5,'grassland':4}.get(t.get('natural'))
            if t.get('leisure') in ('park','garden','pitch','playground','swimming_pool'):
                kind=2 if t['leisure']=='swimming_pool' else 4
            if t.get('amenity')=='parking':kind=3
            if kind:
                zones.append([kind,p])
                if kind in [1,2,3]:barriers.append(poly)
                if kind in [5,6]:wood.append(poly)

# Prioritize OSM. Reject overlapping image detections and encroachments on roads.
known=unary_union(buildings)
excluded=unary_union(barriers)
known_index=prep(known);excluded_index=prep(excluded)
extra=[]
for line in gzip.open('/tmp/ms.gz'):
    feature=json.loads(line)
    ring=feature['geometry']['coordinates'][0]
    if not view.buffer(50).contains(Point(xy(ring[0]))):continue
    shape=Polygon(list(map(xy,ring))).buffer(0)
    if shape.is_empty or not view.contains(shape.centroid):continue
    if known_index.intersects(shape) and known.intersection(shape).area>shape.area*.08:continue
    if excluded_index.intersects(shape) and excluded.intersection(shape).area>shape.area*.12:continue
    if shape.area>12 and shape.intersects(known):shape=shape.difference(known)
    if shape.geom_type!='Polygon' or len(shape.interiors)>0:continue
    add(shape,{},'microsoft')

clear=prep(unary_union([excluded,*buildings]).buffer(1))
groves=prep(unary_union(wood))
# Synthetic canopy within wooded areas and additional roadside landscaping.
for _ in range(47000):
    x=random.randrange(-380,2150);y=random.randrange(-1740,1080)
    pt=Point(x,y)
    if not groves.contains(pt) and random.random()>.17:continue
    if clear.contains(pt):continue
    trees.append([x,y,random.randint(7,17)])
for a,b in zip(coast,coast[1:]):
    edge=LineString([a,b])
    for i in range(0,int(edge.length),8):
        pt=edge.interpolate(i)
        if not view.contains(pt):continue
        for j in range(2):
            x=round(pt.x)+random.randint(21,55);y=round(pt.y)+random.randint(6,38)
            if clear.contains(Point(x,y)):continue
            if not sea.contains(Point(x,y)) and not known_index.contains(Point(x,y)):trees.append([x,y,-random.randint(10,18)])
data=dict(roads=sorted(roads),houses=houses,trees=trees,zones=zones,coast=coast,lamps=lamps,signals=signals)
print({key:len(v) for key,v in data.items()})
print(collections.Counter((b[4],b[3]) for b in houses))
with open('dist/region.js','w') as out:out.write('const region='+json.dumps(data,separators=(',',':'))+';')
