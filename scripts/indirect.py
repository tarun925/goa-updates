"""Offline near-ground diffuse transport in the existing east/south metre frame."""
import gzip
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

out = Path('dist/environment')
# Use the same JS classification, colour space and eave height as the renderer.
program = """
import {readFileSync} from 'node:fs'
import {style,shell} from './dist/environment/buildings.js'
import {Batch} from './dist/environment/mesh.js'
const region=JSON.parse(readFileSync('dist/region.js','utf8').split('=')[1].trim().replace(/;$/,''))
console.log(JSON.stringify(region.houses.map(row=>{
 const b=new Batch(),o=style(row)
 shell(b,o)
 const [r,g,blue]=b.rgb
 return [o.p,o.holes,o.eave,.2126*r+.7152*g+.0722*blue]
})))
"""
houses = json.loads(subprocess.check_output(['node','--input-type=module','-e',program]))
size = 1536,2048
heights, albedo, asphalt = [Image.new('F',size) for _ in range(3)]
def fill(im,ring,holes,value,scale=1):
    def coords(points):
        return [((x*scale+768)/2,(z*scale+2176)/2) for x,z in points]
    draw=ImageDraw.Draw(im)
    draw.polygon(coords(ring),value)
    for hole in holes:
        draw.polygon(coords(hole),0)
for p,holes,h,rho in sorted(houses,key=lambda row: row[2]):
    fill(heights,p,holes,h)
    fill(albedo,p,holes,rho)
for kind,p,*holes in json.loads(gzip.decompress((out/'roads.bin').read_bytes())):
    if kind==0:
        fill(asphalt,p,holes,1,.01)

# Track the visible portion of progressively higher walls per azimuth. Only
# the part above the previous horizon contributes. Open edges never wrap.
height=np.asarray(heights)
occupied=height>0
ys,xs=np.where((gaussian_filter(height,4)>.001)&~occupied)
H=np.pad(height,14)
R=np.pad(np.asarray(albedo),14)
skyLoss=np.zeros_like(height)
bounce=np.zeros_like(height)
for angle in np.arange(16)*np.pi/8:
    horizon=np.zeros(xs.shape,np.float32)
    reflected=np.zeros_like(horizon)
    for step in (1,2,3,4,6,8,11,13):
        i,j=np.rint(step*np.array([np.cos(angle),np.sin(angle)])).astype(int)
        y,x=ys+14+j,xs+14+i
        d=2*np.hypot(i,j)
        h=np.maximum(H[y,x]-1.,0.)
        cover=h*h/(h*h+d*d)
        reflected+=np.maximum(cover-horizon,0.)*R[y,x]/(1+d/15)
        np.maximum(cover,horizon,out=horizon)
    skyLoss[ys,xs]+=horizon/16
    bounce[ys,xs]+=reflected/16

# Avoid dark seams from filtering against the interiors of buildings.
weight=np.maximum(gaussian_filter((~occupied).astype('f'),.82),.001)
wall=gaussian_filter(bounce,.82)/weight
loss=gaussian_filter(skyLoss,.82)/weight
road=gaussian_filter(np.asarray(asphalt),1.55)
assert np.all(wall<=loss+.0001) and np.max(loss)>.4 and np.max(road)>.6
# RGB = reflected wall energy, obscured sky, nearby road fraction.
pixels=np.stack((wall*1.6,loss,road),axis=2)
Image.fromarray(np.uint8(np.clip(pixels,0,1)*255+.5)).save(out/'indirect.webp',quality=96,method=6)
print(len(houses),'buildings,',len(xs),'outdoor probes,',(out/'indirect.webp').stat().st_size,'bytes')
