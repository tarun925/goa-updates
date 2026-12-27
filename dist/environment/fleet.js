import * as T from '../vendor/three.module.min.js'
import {Batch} from './mesh.js'

// One batched geometry per variant. Local +X points along the lane.
function build(type){
 const b=new Batch(),glass='#34505b',dark='#303337',ivory='#efece2'
 const box=(x,y,z,l,h,w,c)=>b.box([x,z],l,w,y,h,c)
 function wheel(x,z,r,w){
  const point=(i,s)=>[x+r*Math.cos(i*Math.PI/6),r+.013+r*Math.sin(i*Math.PI/6),z+s*w*.5]
  for(let i=0;i<12;i++){
   b.quad(point(i,-1),point(i,1),point(i+1,1),point(i+1,-1),dark)
   for(const s of [-1,1])b.tri([x,r,z+s*w*.5],point(i,s),point(i+1,s),'#434749')
  }
 }
 if(type==='scooter'){
  for(const x of [-.58,.58])wheel(x,0,.235,.14)
  box(-.04,.26,0,1.34,.12,.39,dark)
  box(-.33,.38,0,.79,.32,.45,'#496585')
  box(.5,.34,0,.18,.56,.43,'#496585')
  box(.54,.9,0,.19,.13,.63,dark)
  box(.646,.91,0,.04,.1,.24,ivory)
  box(-.28,.7,0,.71,.1,.42,dark)
  box(-.05,.79,0,.33,.55,.42,'#937553')
  for(const s of [-1,1]){
   box(.14,.69,s*.21,.4,.17,.14,dark)
   box(.29,.36,s*.2,.15,.37,.14,dark)
   box(.23,1.01,s*.22,.51,.11,.1,'#937553')
  }
  b.cylinder([.015,0],.157,1.32,.32,dark)
  box(.166,1.37,0,.055,.15,.21,glass)
 }else{
  const bus=type==='bus',l=bus?8.2:4.1,w=bus?2.35:1.72
  const body=bus?'#cf7044':ivory
  for(const x of [-1,1])for(const s of [-1,1])wheel(x*(bus?2.52:1.34),s*w*.48,bus?.43:.31,.22)
  box(0,bus?.48:.35,0,l,bus?1.06:.58,w,body)
  if(bus){
   box(0,1.54,0,l,1.05,w,glass)
   for(let i=-4;i<=4;i++)box(i*.96,1.54,0,.082,1.05,w+.02,ivory)
   box(0,2.59,0,l,.23,w,ivory)
   box(-1,2.82,0,2.8,.16,1.45,'#bcbcbc')
   box(0,1.24,0,l+.01,.13,w+.02,ivory)
  }else{
   box(-.16,.93,0,2.64,.49,1.58,glass)
   box(-.16,1.42,0,2.52,.1,1.58,'#e4aa29')
   box(.05,1.52,0,.31,.15,.59,'#ffc443')
   box(-.21,.93,0,.1,.49,1.62,dark)
  }
  for(const s of [-1,1]){
   box(l*.5,.68,s*w*.36,.04,.12,.27,'#f4e9c7')
   box(-l*.5,.68,s*w*.36,.04,.14,.26,'#a72e24')
  }
 }
 return b.finish().geometry
}

export function fleet(scene,cars){
 const groups=new Map()
 for(const type of ['scooter','taxi','bus']){
  const count=cars.filter(c=>c.type===type).length
  if(!count)continue
  const mesh=new T.InstancedMesh(build(type),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),count)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  scene.add(mesh);groups.set(type,mesh)
 }
 return groups
}
