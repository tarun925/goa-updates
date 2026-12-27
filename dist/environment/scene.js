import {fleet} from './fleet.js'
import {vehicleContacts} from './occlusion.js'
import {S,paint} from './materials.js'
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
export function city(scene,{region,route},roads,shared,ao){
 const tiles=new Map()
 function cell([x,z]){
  const i=Math.floor(x/128),j=Math.floor(z/128),key=i*10000+j
  if(!tiles.has(key))tiles.set(key,{batch:new Batch(),houses:[],x:128*i+64,z:128*j+64})
  return tiles.get(key)
 }
 for(const [kind,...rings] of roads){
  const [p,...holes]=rings.map(r=>r.map(([x,z])=>[x*.01,z*.01]))
  const b=cell(p[0]).batch,h=[0,.025,.125,.1,.16,.012][kind]
  const tone=paint([S.asphalt,S.paver,S.paver,S.grass,S.concrete,S.stripe][kind],['#595d60','#bdad96','#c6bfb1','#869c64','#e1dbca','#fbf4db'][kind])
  if(kind===0||kind===5)b.cap(p,h,tone,holes)
  else b.solid(p,-.04,h+.04,tone,tone,holes)
 }
 // Pavements, stripes and roads are receivers only. Avoid rasterising
 // coplanar surfaces into the light depth map without splitting the batches.
 for(const t of tiles.values())t.streetVertices=t.batch.v.length/3
 for(const data of region.houses){
  const o=style(data),t=cell(o.center)
  t.houses.push(o);shell(t.batch,o)
 }
 for(const p of region.lamps)cell(p).batch.box(p,.16,.16,0,7,paint(S.metal,'#636769'))
 for(const p of region.signals){
  const b=cell(p).batch
  b.box(p,.18,.18,0,4.5,paint(S.paint,'#434642'));b.box(p,.47,.52,3.5,1.35,paint(S.paint,'#273137'))
 }
 const cells=[...tiles.values()],clear=clearance(region)
 for(const t of cells){
  const mesh=t.batch.finish(shared)
  const start=t.streetVertices||0
  mesh.receiveShadow=true
  mesh.castShadow=start<mesh.geometry.attributes.position.count
  if(start&&mesh.castShadow){
   mesh.onBeforeShadow=()=>mesh.geometry.setDrawRange(start,Infinity)
   mesh.onAfterShadow=()=>mesh.geometry.setDrawRange(0,Infinity)
  }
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
    if(ao)b.contact=new Path2D()
    for(const o of t.houses)detail(b,o,clear)
    t.foot=b.contact
    t.details=b.finish(shared);t.details.castShadow=t.details.receiveShadow=true;scene.add(t.details)
   }
   if(t.details){
    if(near!==t.contactActive){ao?.detail(t,near?t.foot:null);t.contactActive=near}
    t.details.visible=near
    if(distance>630){
     scene.remove(t.details);t.details.geometry.dispose();t.details=null;t.foot=null
    }
   }
  }
  return pending
 }
}

export function traffic(scene,{cars,models},ao){
 const variants=fleet(scene,cars)
 const contact=vehicleContacts(scene,cars.length)
 const radius=Math.max(...models.tyre.vertices.map(v=>-v[1]))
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
  mesh.frustumCulled=false;mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh);return mesh
 })
 const visible=new T.Sphere(new T.Vector3(),16)
 return (clock,cam,frustum)=>{
  for(const m of variants.values())m.count=0
  for(const m of meshes)m.count=0
  contact.material.opacity=ao.level.value
  contact.visible=ao.level.value>0
  contact.count=0
  for(const car of cars){
   const [left,top,right,bottom]=car.bounds
   if(cam.x<left-730||cam.x>right+730||cam.y<top-730||cam.y>bottom+730)continue
   car.update(clock)
   const [x,z]=car.xy,a=car.angle
   if(Math.hypot(cam.x-x,cam.y-z)>720||car.opacity<.1)continue
   visible.center.set(x,1,z)
   if(!frustum.intersectsSphere(visible))continue
   const put=(m,u,y,v,sx=1,sz=1)=>{
    tmp.position.set(x+u*Math.cos(a)-v*Math.sin(a),y,z+u*Math.sin(a)+v*Math.cos(a))
    tmp.rotation.y=-a;tmp.scale.set(sx,1,sz);tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix)
   }
   if(contact.visible&&Math.hypot(cam.x-x,cam.y-z)<245)put(contact,0,.002,0,
    car.type==='bus'?1.85:car.type==='scooter'?.41:1,car.type==='bus'?1.32:car.type==='scooter'?.27:1)
   if(variants.has(car.type)){put(variants.get(car.type),0,0,0);continue}
   meshes[0].setColorAt(meshes[0].count,color.set(car.tone))
   put(meshes[0],0,.79,0);put(meshes[1],-.14,1.43,0)
   for(const u of [-1.39,1.39])for(const v of [-.89,.89])put(meshes[2],u,radius,v)
  }
  for(const m of variants.values())if(m.count)m.instanceMatrix.needsUpdate=true
  contact.instanceMatrix.needsUpdate=true
  for(const m of meshes){
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
 }
}

// Keep the two fictional Campal events at their existing coordinates.
export function venues(scene,activities,shared){
 const b=new Batch()
 for(const {xy:[x,z],kind} of activities){
  const n=kind==='stage'?1:4,w=n===1?12:4
  for(let i=0;i<n;i++){
   const a=x+(i-(n-1)/2)*5
   b.box([a,z],w,4,0,.64,paint(S.wood,'#896750'))
   for(const j of [-1,1])b.box([a+j*(w/2-.2),z],.19,.2,.6,3, paint(S.wood,'#493f38'))
   b.box([a,z],w+.42,4.4,3.58,.34,n===1?'#564c66':i%2?'#b66244':'#f6dbb6')
   b.box([a,z+1],w*.81,1,.64,1.25,n===1?'#433552':'#ad7150')
  }
 }
 const mesh=b.finish(shared)
 mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh)
 return visible=>mesh.visible=visible
}
