import * as T from '../vendor/three.module.min.js'
import {atlas,model,random} from './botany.js'

export async function plantingData(){
 const r=await fetch(new URL('./planting.bin',import.meta.url))
 if(!r.ok)throw Error('Planting data unavailable')
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
}

// Reuse GPU buffers by species, model variant and distance. No scene nodes per tree.
export function foliage(scene,rows,height,library,breeze){
 const material=new T.MeshLambertMaterial({map:atlas(),emissive:0x080a04,vertexColors:true,side:T.DoubleSide,alphaTest:.31})
 material.alphaToCoverage=true
 library?.trunks(material)
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:material.map,alphaTest:material.alphaTest,side:T.DoubleSide})
 breeze?.bind(material)
 breeze?.bind(depth)
 const expanded=new T.Box3()
 const cells=new Map(),batches=new Map(),stats={}
 const m=new T.Matrix4(),color=new T.Color(),ball=new T.Sphere()
 // Soft contact directly under roots. Keep it below road grade and fade
 // it out with the higher detail levels.
 const cv=document.createElement('canvas');cv.width=cv.height=64
 const ctx=cv.getContext('2d'),shade=ctx.createRadialGradient(32,32,0,32,32,31)
 shade.addColorStop(0,'#15200d9c');shade.addColorStop(.19,'#17250f63')
 shade.addColorStop(.61,'#17250f35');shade.addColorStop(1,'#17250f00')
 ctx.fillStyle=shade;ctx.fillRect(0,0,64,64)
 const shadeMap=new T.CanvasTexture(cv);shadeMap.colorSpace=T.SRGBColorSpace
 const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false}),4096)
 contact.frustumCulled=false;contact.count=0;scene.add(contact)
 let amount=1
 // Illustrative low beds, inset well inside the mapped Miramar median.
 const seed=random(13049),beds=[]
 for(let j=0;j<112;j++){
  const theta=j*2.39996,r=j<30?Math.sqrt(j/30)*4.8:11.7+seed()*1.65
  beds.push([10.8+r*Math.cos(theta),-.34+r*Math.sin(theta),.39+seed()*.44,6+(j%3===0?1:0),1])
 }
 for(const [x,z,h,kind,source,blocked] of rows.concat(beds)){
  if(blocked)continue
  const key=Math.floor(x/64)*10000+Math.floor(z/64)
  if(!cells.has(key))cells.set(key,{items:[],box:new T.Box3()})
  const cell=cells.get(key)
  const r=random(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))
  const a=r()*Math.PI*2,s=h*(.77+.39*r()),y=height([x,z])+(Math.hypot(x-10.8,z+.34)<14?.1:0)
  const width=kind>5?Math.min(s,kind===8?.46:1):s
  cell.items.push({x,z,y,h,kind,variant:r()<.5?0:1,cos:Math.cos(a)*width,sin:Math.sin(a)*width,
   green:.77+.28*r(),red:.77+.31*r(),blue:.72+.36*r(),rank:source?r():0})
  cell.box.expandByPoint(new T.Vector3(x,y,z))
 }
 for(const t of cells.values())t.box.expandByScalar(22)
 function batch(kind,lod,variant){
  const id=kind*6+lod*2+variant
  if(!batches.has(id))batches.set(id,{lod,kind,geometry:model(kind,lod,variant),list:[]})
  return batches.get(id)
 }
 function update(cam,frustum,camera,scale,reach=0){
  for(const b of batches.values())b.list.length=0
  const perspective=camera.isPerspectiveCamera
  const cx=perspective?camera.position.x:cam.x,cz=perspective?camera.position.z:cam.y
  // Use projected size as well as map distance. In ride mode the camera
  // can be hundreds of metres behind the visitor's marker.
  const zoom=cam.zoom*scale,quality=amount*scale
  const eye=camera.position
  contact.count=0
  stats.near=stats.mid=stats.far=stats.calls=0
  for(const cell of cells.values()){
   if(!frustum.intersectsBox(expanded.copy(cell.box).expandByScalar(reach)))continue
   for(const t of cell.items){
    const {x,z,y,h,kind,rank}=t
    const dx=x-cx,dz=z-cz,d=Math.sqrt(dx*dx+dz*dz)
    const pixels=perspective?h*520/Math.hypot(d,eye.y-y):h*zoom*.82
    if(kind>=6&&(d>205*quality||pixels<1.5||rank>quality))continue
    if(d>1100||pixels<1.4||rank>.28+.72*amount)continue
    ball.center.set(x,y+h*.52,z);ball.radius=h*.84+1+(kind<6&&d<350?reach:0)
    if(!frustum.intersectsSphere(ball))continue
    const near=d<64*quality&&pixels>(kind<6?38:3)
    const mid=d<270*quality&&pixels>10
    if(d<270&&contact.count<4096&&quality>0){
     const size=(kind>=6?h*1.6:h*(kind<2?.52:.84))*Math.min(1,(270-d)/55)*quality
     m.makeScale(size,1,size).setPosition(x,y-.027,z)
     contact.setMatrixAt(contact.count++,m)
    }
    const lod=near?2:mid||kind>=6?1:0
    batch(kind,lod,lod===2||lod===1&&kind<2?t.variant:0).list.push(t)
    if(lod===2)stats.near++
    else if(lod===1)stats.mid++
    else stats.far++
   }
  }
  contact.instanceMatrix.needsUpdate=true
  if(contact.count)stats.calls++
  for(const b of batches.values()){
   const n=b.list.length
   if(!n){if(b.mesh)b.mesh.count=0;continue}
   if(!b.mesh||b.mesh.instanceMatrix.count<n){
    if(b.mesh){scene.remove(b.mesh);b.mesh.dispose()}
    b.mesh=new T.InstancedMesh(b.geometry,material,Math.max(32,2**Math.ceil(Math.log2(n))))
    b.mesh.customDepthMaterial=depth
    b.mesh.frustumCulled=false
    b.mesh.castShadow=b.lod>0&&b.kind<6
    b.mesh.receiveShadow=true
    b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(b.mesh)
   }
   const mesh=b.mesh
   mesh.count=n;stats.calls++
   for(let i=0;i<n;i++){
    const {x,z,y,h,cos,sin,red,green,blue}=b.list[i]
    m.set(cos,0,sin,x,0,h,0,y,-sin,0,cos,z,0,0,0,1)
    mesh.setMatrixAt(i,m)
    mesh.setColorAt(i,color.setRGB(red,green,blue))
   }
   mesh.instanceMatrix.needsUpdate=true
   mesh.instanceColor.needsUpdate=true
  }
 }
 return {update,stats,dispose(){depth.dispose()},
  setDetail(v){if(Number.isFinite(v))amount=Math.min(1,Math.max(0,v))},
  ground(){for(const c of cells.values())for(const t of c.items)t.y=height([t.x,t.z])}}
}
