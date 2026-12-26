import {heightField,patch} from '../dist/environment/terrain.js'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const region=JSON.parse(readFileSync('dist/region.js','utf8').split('=')[1].trim().replace(/;$/,''))
const bytes=gunzipSync(readFileSync('dist/environment/terrain.bin'))
const field=heightField(new Int8Array(bytes))
function grade(paths,scale){
 let bad=0,max=0,points=0,first
 for(const path of paths){
  for(let i=0;i<path.length;i++){
   const [a,b]=path[i], [c,d]=path[(i+1)%path.length]
   const steps=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)*scale))
   for(let j=0;j<steps;j++){
    const p=[(a+(c-a)*j/steps)*scale,(b+(d-b)*j/steps)*scale]
    const h=Math.abs(field.sample(p))
    if(h>1e-6){bad++;max=Math.max(max,h);first??=p}
    points++
   }
  }
 }
 console.log({bad,max,points,first})
 assert.equal(bad,0)
}
grade(region.houses.map(h=>h[0]),1)
const roads=JSON.parse(gunzipSync(readFileSync('dist/environment/roads.bin')))
grade(roads.flatMap(q=>q.slice(1)),.01)
assert.throws(()=>heightField(new Int8Array(4)),/Invalid/)
assert.equal(field.sample([0,-20]),0)
assert(field.sample([-214,84])< -1.1)
assert(field.sample([-97,84])>.1)
let near=0,far=0
for(const [x,z] of [[-256,0],[-128,0],[384,-896],[768,-1280],[768,-896]]){
 for(const fine of [true,false]){
  const g=patch(field,x,z,fine,1),p=g.getAttribute('position')
  const indices=g.index.array
  let total=0
  for(let i=0;i<p.count;i++){
   const h=field.sample([p.getX(i),p.getZ(i)])
   assert(Math.abs(h-p.getY(i))<.00001)
  }
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2]
   const area=((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-
    (p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a)))/2
   assert(area>0)
   total+=area
  }
  assert.equal(total,128*128)
  if(fine)near+=indices.length/3
  else far+=indices.length/3
  g.dispose()
 }
}
assert(far<near)
console.log('Terrain grade, profiles, face winding, patch area and LOD passed',{near,far})
