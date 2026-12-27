import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {model} from '../dist/environment/botany.js'
const region=JSON.parse(readFileSync('dist/region.js','utf8').split('=')[1].trim().replace(/;$/,''))
const rows=JSON.parse(gunzipSync(readFileSync('dist/environment/planting.bin')))
const originals=region.trees.filter(r=>r[3]).map(r=>r.slice(0,3))
assert.equal(originals.length,43)
assert.deepEqual(rows.filter(r=>!r[4]).map(r=>r.slice(0,3)),originals)
assert.equal(rows.filter(r=>r[5]).length,3)
assert.equal(new Set(rows.map(r=>r[3])).size,9)
for(let k=0;k<9;k++){
 const counts=[]
 for(let l=0;l<3;l++){
  const shape=model(k,l,0),copy=model(k,l,0)
  assert.deepEqual(shape.attributes.position.array,copy.attributes.position.array)
  const {position,uv,color}=shape.attributes
  assert.equal(position.count,color.count)
  assert.equal(position.count,uv.count)
  assert(position.array.every(Number.isFinite))
  assert(uv.array.every(t=>t>=0&&t<=1))
  assert(shape.index.array.every(i=>i<position.count))
  counts.push(shape.index.count/3)
 }
 assert(counts[0]<counts[2])
 console.log(k,counts)
}
console.log(rows.length,'plant records, all 43 original positions accounted for')
