"""Convert a SolarPlot OBJ ZIP to bounded 1.5 km mesh tiles and an overview.
Run: python scripts/solarplot.py path/to/export.zip
Requires numpy, scipy, Pillow. Geometry coordinates: metres, Y up, -Z north.
"""
import sys,zipfile,struct,gzip,json
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from scipy.spatial import cKDTree
root=Path(__file__).resolve().parents[1]/'dist/solarplot'
root.mkdir(exist_ok=True)
layers=['terrain','water','green','sand','roads','buildings','roofs']
colors=['#a7b789','#5ca9b4','#74965f','#e5cc9c','#777b78','#d9cbb8','#aa765d']
size=15000; tile=1500
archive=zipfile.ZipFile(sys.argv[1]); nam=next(n for n in archive.namelist() if n.endswith('.obj'))
verts=[]; faces={k:[] for k in layers}; trees=[]; group=''
with archive.open(nam) as src:
 for l in src:
  if l.startswith(b'o '):group=l[2:].decode().strip()
  elif l.startswith(b'v '):
   v=tuple(map(float,l.split()[1:4])); verts.append(v)
  elif l.startswith(b'f ') and group in faces:
   a=[int(x.split(b'/')[0])-1 for x in l.split()[1:]]
   faces[group].extend((a[0],a[i],a[i+1]) for i in range(1,len(a)-1))
v=np.asarray(verts,dtype=np.float32);del verts
f={k:np.asarray(a,dtype=np.int32) for k,a in faces.items()};del faces
print('Loaded',len(v),'vertices;', {k:len(a) for k,a in f.items()},flush=True)
# Low detail map image: directly rasterize the source's measured feature layers.
R=3072
img=Image.new('RGB',(R,R),colors[0]);draw=ImageDraw.Draw(img)
for k,color in zip(layers[1:],colors[1:]):
 p=v[f[k]][:,:,[0,2]]* (R/size);p[:,:,1]+=R
 for tri in p:draw.polygon([tuple(t) for t in tri],fill=color)
img=img.convert('RGBA');alpha=Image.new('L',(R,R));ImageDraw.Draw(alpha).ellipse((0,0,R-1,R-1),fill=255);img.putalpha(alpha);img.save(root/'overview.webp',quality=88)
terrain=v[:f['terrain'].max()+1]; tree=cKDTree(terrain[:,[0,2]])
# nearest sampled elevation, coarse enough for overview; actual detail comes from tiles.
n=101; xx,zz=np.meshgrid(np.linspace(0,size,n),np.linspace(-size,0,n))
_,idx=tree.query(np.c_[xx.ravel(),zz.ravel()])
height=terrain[idx,1].reshape(n,n)
(root/'height.bin').write_bytes(np.round(height*10).astype('<u2').tobytes())
# Tile each source layer by triangle centroid. Retain original topology; indexed
# vertices stored at 0.1m precision relative to tile origin, with signed 32-bit offsets for long water triangles.
groups={}
for k in layers:
 a=f[k]; center=v[a][:,:,[0,2]].mean(axis=1)
 ij=np.clip(np.floor((center+[0,size])/tile).astype(int),0,9)
 key=ij[:,0]+10*ij[:,1]
 for cell in np.unique(key):
  groups.setdefault(int(cell),{})[k]=a[key==cell]
manifest={}
for cell,parts in sorted(groups.items()):
 i,j=cell%10,cell//10; origin=np.array([i*tile,0,j*tile-size])
 buf=bytearray(struct.pack('<I',len(parts)))
 for k,a in parts.items():
  ids,indices=np.unique(a.ravel(),return_inverse=True)
  positions=np.round((v[ids]-origin)*10)
  q=positions.astype('<i4');ind=indices.astype('<u4')
  buf+=struct.pack('<III',layers.index(k),len(ids),len(ind))+q.tobytes()+ind.tobytes()
 name=f'tile-{i}-{j}.bin'; compressed=gzip.compress(buf,compresslevel=6,mtime=0);(root/name).write_bytes(compressed)
 manifest[f'{i},{j}']={'file':name,'bytes':len(compressed)}
meta={'source':nam,'center':[15.51555,73.81439],'size':size,'shape':'circle','radius':size/2,'tile':tile,'grid':n,'layers':layers,'colors':colors,'tiles':manifest,'triangles':{k:len(a) for k,a in f.items()}}
(root/'manifest.json').write_text(json.dumps(meta,separators=(',',':')))
print('Generated',len(manifest),'tiles',sum(t['bytes'] for t in manifest.values()),'bytes',flush=True)
