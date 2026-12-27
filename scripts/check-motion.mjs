import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {model} from '../dist/environment/botany.js'
import {launchPoint,walks} from '../dist/environment/living.js'
import {wind} from '../dist/environment/wind.js'
import {gunzipSync} from 'node:zlib'
const read=name=>readFileSync('dist/'+name,'utf8')
const region=JSON.parse(read('region.js').split('=')[1].trim().replace(/;$/,''))
const map=read('map.js')
const cars=runInNewContext(map.slice(map.indexOf('let seed='),map.indexOf('function path('))+map.slice(map.indexOf('const cars=[]'),map.indexOf('objects.push(...cars)'))+';cars',{region,dist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])})
for(const kind of ['bus','taxi','scooter','hatchback']){
 const count=cars.filter(c=>c.type===kind).length
 console.log(kind,count);assert(count>0)
}
for(const c of cars){
 c.update(12);const at=c.xy
 c.update(28);c.update(12);assert.deepEqual(at,c.xy)
}
for(let k=0;k<9;k++)for(let l=0;l<3;l++){
 const {position,flex,stem}=model(k,l,0).attributes
 assert.equal(position.count,flex.count)
 assert.equal(flex.array.some(v=>v>0),l>0)
 for(let i=0;i<flex.count;i++)if(position.getY(i)<=0||k<2&&stem.getX(i))assert.equal(flex.getX(i),0)
}
const breeze=wind()
breeze.update(14,false);const p=breeze.drift.value.clone()
breeze.update(14,true);assert.equal(breeze.strength.value,0);assert.equal(breeze.drift.value.length(),0)
breeze.update(14,false);assert.deepEqual(p,breeze.drift.value)
function inside([x,y],ring){
 let hit=false
 for(let j=ring.length-1,i=0;i<ring.length;j=i++){
  const [a,b]=ring[j],[u,v]=ring[i]
  if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))hit=!hit
 }
 return hit
}
const water=[...region.coast,[-4300,3000],[-4300,-4600],[2400,-4600]]
for(let t=0;t<263;t+=.5){
 const [x,z]=launchPoint(t)
 for(const d of [-12,12])for(const e of [-12,12])assert(inside([x+d,z+e],water))
}
const paths=JSON.parse(gunzipSync(readFileSync('dist/environment/roads.bin'))).filter(([k])=>k===1)
for(const [i,j] of walks){
 const [width,line]=region.roads[i],a=line[j],b=line[j+1]
 assert.equal(width,1.8)
 for(let n=11;n<=89;n++){
  const p=a.map((v,k)=>v+(b[k]-v)*n/100)
  assert(!inside(p,water))
  assert(paths.some(([,outer,...holes])=>{
   const q=p.map(x=>x*100)
   return inside(q,outer)&&!holes.some(h=>inside(q,h))
  }),p.toString())
 }
}
console.log('Anchors, repeatability, water circuit and footpaths passed')

// Local +Z is south, so eastbound left is north and westbound left is south.
const lanes=runInNewContext(map.slice(map.indexOf('let seed='),map.indexOf('function path('))+
 map.slice(map.indexOf('const cars=[]'),map.indexOf('objects.push(...cars)'))+';cars',{
 region:{roads:[[8,[[0,0],[100,0]],2,'',false],[8,[[0,50],[100,50]],2,'',true]]},
 dist:()=>100})
assert.equal(lanes.length,3)
for(const c of lanes)c.update(10)
assert(lanes[0].xy[1]<0&&lanes[1].xy[1]>0)
assert.equal(lanes[2].xy[1],50)
assert(Math.cos(lanes[0].angle)>.99&&Math.cos(lanes[1].angle)<-.99)

// Simulate tab hide/restore with a controlled monotonic clock.
let change,timer=0,now=4200,renders=0,cancelled=0
const doc={hidden:false,addEventListener:(name,fn)=>{change=fn},querySelector:()=>({addEventListener(){}})}
const media={matches:false,addEventListener(){}}
const ops=runInNewContext(map.slice(map.indexOf('const calm='),map.indexOf('function block('))+
  ';({scheduleScene,animateMap,elapsed:()=>performance.now()-hiddenTime})',
  {document:doc,performance:{now:()=>now},matchMedia:()=>media,cam:{zoom:2},frame:7,playing:false,
   modal:{open:false},setTimeout(){timer=1;return 1},clearTimeout(){timer=0},cancelAnimationFrame(){cancelled++},repaint(){renders++}})
ops.scheduleScene();assert.equal(timer,1)
doc.hidden=true;change();assert.equal(cancelled,1);assert.equal(timer,0)
now+=50000;ops.animateMap();assert.equal(renders,0)
doc.hidden=false;change();assert.equal(ops.elapsed(),4200);assert.equal(renders,1)
media.matches=true;ops.scheduleScene();ops.animateMap()
assert.equal(timer,0);assert.equal(renders,1)
console.log('Lane direction, visibility pause and reduced-motion scheduling passed')
