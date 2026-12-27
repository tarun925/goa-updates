import * as T from '../vendor/three.module.min.js'
export const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const colors=new Map()
function color(t){
 if(!colors.has(t))colors.set(t,new T.Color(t).toArray())
 return colors.get(t)
}
export function edge(a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)||.001
 return {length,angle:Math.atan2(dz,dx),point:(d,out=0)=>
  [a[0]+(dx*d+dz*out)/length,a[1]+(dz*d-dx*out)/length]}
}
export function frame(p,angle=0){
 const c=Math.cos(angle),s=Math.sin(angle)
 return (x,z)=>[p[0]+x*c-z*s,p[1]+x*s+z*c]
}
export const mean=p=>p.reduce(([x,z],[i,j])=>[x+i/p.length,z+j/p.length],[0,0])
// XY plan coordinates are east and south. World Y is elevation.
export class Batch{
 v=[];rgb=[];kinds=[];edges=[];fronts=[];panels=[]
 tri(a,b,c,t){
  this.v.push(...a,...b,...c)
  const e=t.edge??0;this.edges.push(e,e,e)
  const id=t.kind??0;this.kinds.push(id,id,id)
  const k=color(t.tone??t);this.rgb.push(...k,...k,...k)
 }
 quad(a,b,c,d,t){this.tri(a,b,c,t);this.tri(a,c,d,t)}
 panel(a,b,y,h,t){
  if(t.kind===12||h<.55||y===0)this.panels.push([this.v.length/3,t.kind===12?0:h<.55?175:90])
  if(t.bays&&a===t.bays.a&&b===t.bays.b){
   const {count,sign}=t.bays
   this.fronts.push([this.v.length/3,100*sign,100*sign*(count+1)])
  }
  this.quad([a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]],t)
 }
 cap(p,h,t,holes=[]){
  const vec=r=>r.map(([x,z])=>new T.Vector2(x,z))
  const outer=vec(p),inner=holes.map(vec)
  const triangles=T.ShapeUtils.triangulateShape(outer,inner)
  const v=outer.concat(...inner).map(q=>[q.x,h,q.y])
  for(const [a,b,c] of triangles)this.tri(v[a],v[b],v[c],t)
 }
 solid(p,y,h,t,top=t,holes=[]){
  for(const r of [p,...holes])for(let j=0;j<r.length;j++)this.panel(r[j],r[(j+1)%r.length],y,h,t)
  this.cap(p,y+h,top,holes)
 }
 box(p,w,d,y,h,t,angle=0,top=t){
  const pt=frame(p,angle),r=[pt(-w/2,-d/2),pt(w/2,-d/2),pt(w/2,d/2),pt(-w/2,d/2)]
  if(this.contact&&y===0&&h>.1){
   this.contact.moveTo(...r[0])
   for(let i=1;i<4;i++)this.contact.lineTo(...r[i])
   this.contact.closePath()
  }
  for(let i=0;i<4;i++)this.panel(r[i],r[(i+1)%4],y,h,t)
  this.quad(...r.map(([x,z])=>[x,y+h,z]),top)
 }
 cylinder([x,z],r,y,h,t){
  this.solid(Array.from({length:12},(_,i)=>[x+r*Math.cos(i*Math.PI/6),z+r*Math.sin(i*Math.PI/6)]),y,h,t)
 }
 finish(shared=material){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
  g.setAttribute('surface',new T.Uint8BufferAttribute(this.kinds,1))
  g.setAttribute('weatherEdge',new T.Uint16BufferAttribute(this.edges,1))
  if(shared!==material){
   // The first two channels interpolate across panes, the third carries
   // vertex occlusion on low trim, reveals and architectural ledges.
   const panel=new Uint8Array(this.v.length)
   for(const [i,w] of this.panels)panel.set([0,0,w,255,0,w,255,255,0,0,0,w,255,255,0,0,255,0],i*3)
   g.setAttribute('contactPanel',new T.Uint8BufferAttribute(panel,3,true))
   const bays=new Int16Array(this.v.length/3)
   for(const [index,a,b] of this.fronts)bays.set([a,b,b,a,b,a],index)
   g.setAttribute('bayCoord',new T.Int16BufferAttribute(bays,1))
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
  this.v=this.rgb=this.kinds=this.edges=null
  return new T.Mesh(g,shared)
 }
}
