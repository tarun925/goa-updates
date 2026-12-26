import fs from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import * as T from '../dist/vendor/three.module.min.js'
import {Batch} from '../dist/environment/mesh.js'
import {city} from '../dist/environment/scene.js'
const region=JSON.parse(fs.readFileSync('dist/region.js','utf8').split('=')[1].trim().replace(/;$/,''))
assert.equal(region.houses.length,2207)
assert.equal(region.roads.length,853)
const test=new Batch()
test.cap([[0,0],[10,0],[10,10],[0,10]],0,'#ccc',[[[1,1],[4,1],[4,4],[1,4]]])
let area=0
for(let i=0;i<test.v.length;i+=9){
 const [x,,z,u,,v,a,,b]=test.v.slice(i,i+9)
 area+=Math.abs((u-x)*(b-z)-(v-z)*(a-x))/2
}
assert.equal(area,91)
const scene=new T.Scene()
const roads=JSON.parse(gunzipSync(fs.readFileSync('dist/environment/roads.bin')))
const update=city(scene,{region,water:[],route:[]},roads)
const visible={intersectsSphere:()=>true}
for(const cam of [{x:10,y:0},{x:935,y:-1225},{x:1241,y:-867}]){
 while(update(cam,visible,1)){}
 for(const o of scene.children){
  const p=o.geometry.attributes.position
  assert(p.array.every(Number.isFinite))
  assert.equal(p.count%3,0)
 }
}
console.log('Courtyard area, road data and finite geometry passed',scene.children.length)
