import xml.etree.ElementTree as E,json
root=E.parse('/tmp/goa.xml')
def tags(o):return {t.get('k'):t.get('v') for t in o.findall('tag')}
nodes={o.get('id'):[round((float(o.get('lon'))-73.809)*107250,1),round((15.4833-float(o.get('lat')))*110650,1)] for o in root.findall('node')}
edges=[];poi=[]
for o in root.getroot():
 t=tags(o)
 if not t:continue
 path=[nodes[n.get('ref')] for n in o.findall('nd') if n.get('ref') in nodes]
 if t.get('highway') in 'primary secondary tertiary unclassified residential service living_street primary_link secondary_link tertiary_link'.split() and len(path)>1 and not any(t.get(k) in ['private','no'] for k in ['access','vehicle','motor_vehicle','motorcar']):
  direction=t.get('oneway','yes' if t.get('junction')=='roundabout' else 'no')
  if direction=='-1':path.reverse()
  edges.append([direction in ['yes','1','true','-1'],path])
 kind=t.get('amenity') or t.get('leisure') or t.get('tourism')
 if kind not in 'hospital pharmacy clinic park garden playground museum viewpoint attraction police library arts_centre'.split() or not t.get('name'):continue
 if o.tag=='node':p=nodes[o.get('id')]
 elif path:p=[round(sum(a)/len(a),1) for a in zip(*path)]
 else:continue
 if -380<p[0]<1610 and -1480<p[1]<570:poi.append([t['name'],kind,p])
print(poi)
open('dist/streets.js','w').write('const streets='+json.dumps(edges,separators=(',',':'))+'\nconst points='+json.dumps(poi))
