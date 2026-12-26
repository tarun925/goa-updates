import * as T from '../vendor/three.module.min.js'
import {Batch,edge} from './mesh.js'
import {style,shell,detail} from './buildings.js'

export async function roadData(){
 const r=await fetch(new URL('./roads.bin',import.meta.url))
 if(!r.ok)throw Error('Road cache unavailable')
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
// Approximate clearance for optional outside entries. Road surfaces themselves
// are cut against footprints offline in scripts/road-surface.py.
function clearance(region){
 const grid=new Map(),key=(x,z)=>Math.floor(x/10)*10000+Math.floor(z/10)
 function index(r,p){
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],e=edge(a,b)
   for(let s=0;s<=e.length+5;s+=5){
    const [x,z]=e.point(Math.min(s,e.length)),k=key(x,z)
    if(!grid.has(k))grid.set(k,[])
    grid.get(k).push([a,b,r])
   }
  }
 }
 for(const [w,p] of region.roads)index(w/2+1.6,p)
 for(const [p] of region.houses)index(0,[...p,p[0]])
 return ([x,z],r)=>{
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   for(const [[a,b],[c,d],w] of grid.get(key(x+i*10,z+j*10))||[]){
    const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
    if((a+u*t-x)**2+(b+v*t-z)**2<(r+w)**2)return false
   }
  }
  return true
 }
}
export function city(scene,{region,water,route},roads){
 const base=new Batch()
 base.cap([[-8000,-8000],[8000,-8000],[8000,8000],[-8000,8000]],-.04,'#abb18e')
 base.cap(water,-.032,'#559caa')
 for(const [kind,p] of region.zones){
  if(kind)base.cap(p,-.012-kind*.002,['','#e7cfa2','#689fa7','#b9b6a6','#94ab78','#829c70','#72967b'][kind])
  else for(let i=1;i<p.length;i++){
   const e=edge(p[i-1],p[i])
   base.box(e.point(e.length/2),e.length+.4,9,-.03,.025,'#6b9d9d',e.angle)
  }
 }
 // Paint the coplanar land cover in author order. Keep depth for elevated geometry.
 const ground=base.finish()
 ground.material=ground.material.clone()
 ground.material.depthWrite=false
 ground.renderOrder=-10
 scene.add(ground)
 const tiles=new Map()
 function cell([x,z]){
  const i=Math.floor(x/128),j=Math.floor(z/128),key=i*10000+j
  if(!tiles.has(key))tiles.set(key,{batch:new Batch(),houses:[],x:128*i+64,z:128*j+64})
  return tiles.get(key)
 }
 for(const [kind,...rings] of roads){
  const [p,...holes]=rings.map(r=>r.map(([x,z])=>[x*.01,z*.01]))
  const b=cell(p[0]).batch,h=[0,.025,.125,.1,.16,.012][kind]
  const tone=['#595d60','#bdad96','#c6bfb1','#869c64','#e1dbca','#fbf4db'][kind]
  if(kind===0||kind===5)b.cap(p,h,tone,holes)
  else b.solid(p,-.04,h+.04,tone,tone,holes)
 }
 for(const data of region.houses){
  const o=style(data),t=cell(o.center)
  t.houses.push(o);shell(t.batch,o)
 }
 for(const p of region.lamps)cell(p).batch.box(p,.16,.16,0,7,'#636769')
 for(const p of region.signals){
  const b=cell(p).batch
  b.box(p,.18,.18,0,4.5,'#434642');b.box(p,.47,.52,3.5,1.35,'#273137')
 }
 const cells=[...tiles.values()],clear=clearance(region)
 for(const t of cells){
  const mesh=t.batch.finish()
  scene.add(mesh);delete t.batch
  t.priority=route.some(([x,z])=>Math.hypot(t.x-x,t.z-z)<140)
 }
 return (cam,frustum,amount)=>{
  let quota=3,pending=false
  for(const t of cells){
   if(!t.houses.length)continue
   const distance=Math.hypot(cam.x-t.x,cam.y-t.z)
   const near=distance<95+amount*(t.priority?235:155)&&amount>0&&
    frustum.intersectsSphere(new T.Sphere(new T.Vector3(t.x,12,t.z),113))
   if(near&&!t.details){
    if(!quota){pending=true;continue}
    quota--
    const b=new Batch()
    for(const o of t.houses)detail(b,o,clear)
    t.details=b.finish();scene.add(t.details)
   }
   if(t.details){
    t.details.visible=near
    if(distance>630){
     scene.remove(t.details);t.details.geometry.dispose();t.details=null
    }
   }
  }
  return pending
 }
}

// Reuse existing artwork until the foliage stage.
export function trees(scene,{objects,sprites}){
 const cv=document.createElement('canvas');cv.width=800;cv.height=736
 sprites.forEach((s,i)=>cv.getContext('2d').drawImage(s,i%5*160,Math.floor(i/5)*184))
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
 const m=new T.MeshBasicMaterial({map,alphaTest:.46,side:T.DoubleSide})
 const data=objects.filter(o=>o.tree!=null)
 const g=new T.PlaneGeometry(1,1)
 const offsets=new Float32Array(data.length*2)
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 tile;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv = (tile + uv) / vec2(5.,4.);')
 }
 g.setAttribute('tile',new T.InstancedBufferAttribute(offsets,2))
 const mesh=new T.InstancedMesh(g,m,data.length)
 const tmp=new T.Object3D()
 data.forEach(({xy:[x,z],h,tree},i)=>{
  tmp.position.set(x,h*.46,z)
  tmp.scale.set(h*1.04,h*1.14,1)
  tmp.rotation.set(-.66,-.23,0,'YXZ')
  tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix)
  offsets.set([tree%5,3-Math.floor(tree/5)],i*2)
 })
 scene.add(mesh)
}
export function traffic(scene,{cars,models}){
 const tmp=new T.Object3D(),color=new T.Color()
 const meshes=['body','cabin','tyre'].map(name=>{
  const {vertices,faces}=models[name],v=[]
  for(const f of faces)for(let i=1;i<f.length-1;i++)for(const j of [f[0],f[i],f[i+1]]){
   const [x,z,y]=vertices[j]
   v.push(x,...(name==='tyre'?[z,-y]:[y,z]))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals()
  const mesh=new T.InstancedMesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,color:name==='body'?0xffffff:name==='cabin'?0x334856:0x282c2e}),cars.length*(name==='tyre'?4:1))
  mesh.frustumCulled=false;scene.add(mesh);return mesh
 })
 return (clock,cam)=>{
  for(const m of meshes)m.count=0
  for(const car of cars){
   car.update(clock)
   const [x,z]=car.xy,a=car.angle
   if(Math.hypot(cam.x-x,cam.y-z)>720||car.opacity<.1)continue
   const put=(m,u,y,v)=>{
    tmp.position.set(x+u*Math.cos(a)-v*Math.sin(a),y,z+u*Math.sin(a)+v*Math.cos(a))
    tmp.rotation.y=-a;tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix)
   }
   meshes[0].setColorAt(meshes[0].count,color.set(car.tone))
   put(meshes[0],0,.79,0);put(meshes[1],-.14,1.43,0)
   for(const u of [-1.39,1.39])for(const v of [-.89,.89])put(meshes[2],u,.38,v)
  }
  for(const m of meshes){
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
 }
}

// Keep the two fictional Campal events at their existing coordinates.
export function venues(scene,activities){
 const b=new Batch()
 for(const {xy:[x,z],kind} of activities){
  const n=kind==='stage'?1:4,w=n===1?12:4
  for(let i=0;i<n;i++){
   const a=x+(i-(n-1)/2)*5
   b.box([a,z],w,4,0,.64,'#896750')
   for(const j of [-1,1])b.box([a+j*(w/2-.2),z],.19,.2,.6,3, '#493f38')
   b.box([a,z],w+.42,4.4,3.58,.34,n===1?'#564c66':i%2?'#b66244':'#f6dbb6')
   b.box([a,z+1],w*.81,1,.64,1.25,n===1?'#433552':'#ad7150')
  }
 }
 const mesh=b.finish()
 scene.add(mesh)
 return visible=>mesh.visible=visible
}
