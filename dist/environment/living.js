import * as T from '../vendor/three.module.min.js'
import {Batch} from './mesh.js'
import {direction} from './wind.js'

// A small launch following a closed offshore circuit. No route or alert objects.
export function launchPoint(t){
 const a=.024*t,along=141*Math.sin(a),across=31*Math.sin(a*.5)**2
 return [310+.78*along+.626*across,-948-.626*along+.78*across]
}
export const walks=[[60,2],[60,4],[63,0],[73,2]]
const tau=2*Math.PI
function mesh(parent,b){
 const m=b.finish()
 parent.add(m)
 return m
}
function launch(scene){
 const b=new Batch(),ivory='#eae5cf'
 b.solid([[-5,-1.48],[3,-1.48],[5.8,0],[3,1.48],[-5,1.48]],-.18,1.02,'#325768',ivory)
 b.box([-.3,0],5.3,2.48,.84,.6,ivory)
 b.box([-.3,0],5,2.34,1.44,.85,'#405663')
 for(let i=-2;i<=2;i++)b.box([i-.3,0],.1,2.4,1.44,.85,ivory)
 b.box([-.3,0],5.45,2.65,2.29,.14,ivory)
 b.cylinder([-4.1,0],.046,.84,3.28,'#928775')
 const hull=mesh(scene,b)
 const cloth=new T.PlaneGeometry(1.46,.74,12,3).translate(.73,-.37,0)
 const flag=new T.Mesh(cloth,new T.MeshLambertMaterial({side:T.DoubleSide,color:'#cf703c'}))
 flag.position.set(-4.1,4.1,0)
 hull.add(flag)
 const pos=cloth.attributes.position
 return (t,breeze)=>{
  const [x,z]=launchPoint(t),[u,v]=launchPoint(t+.05)
  hull.position.set(x,-1.2+.048*Math.sin(1.4*t),z)
  hull.rotation.set(.013*Math.sin(1.9*t),-Math.atan2(v-z,u-x),.009*Math.sin(t),'YXZ')
  flag.rotation.y=-Math.atan2(direction.y,direction.x)-hull.rotation.y
  for(let i=0;i<pos.count;i++){
   const q=pos.getX(i)
   pos.setZ(i,q*breeze.strength.value*(.16*Math.sin(q*6-t*4)+.052*Math.sin(q*11-t*7+pos.getY(i))))
  }
  pos.needsUpdate=true;cloth.computeVertexNormals()
 }
}
function flock(scene){
 const g=new T.BufferGeometry(),p=new T.Float32BufferAttribute(new Float32Array(4*6*3),3)
 g.setAttribute('position',p)
 const birds=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,color:'#66726e'}))
 birds.frustumCulled=false;scene.add(birds)
 return (t,cam)=>{
  birds.visible=Math.hypot(cam.x+221,cam.y+70)<570
  if(!birds.visible)return
  for(let i=0;i<4;i++){
   const a=t*.072+i*.086,x=-253+46*Math.sin(a)+i*1.5,z=-74+68*Math.cos(a)-i*3
   const h=19+1.7*i+2*Math.cos(a*2),yaw=Math.atan2(-68*Math.sin(a),46*Math.cos(a))
   const flap=.11+.37*Math.sin(t*10+i)*Math.max(0,Math.sin(t*.68+i))
   for(const s of [-1,1]){
    const j=i*6+(s>0?3:0)
    p.setXYZ(j,x,h,z);p.setXYZ(j+1,x-.3*Math.cos(yaw),h,z-.3*Math.sin(yaw))
    p.setXYZ(j+2,x-s*.85*Math.sin(yaw),h+flap,z+s*.85*Math.cos(yaw))
   }
  }
  p.needsUpdate=true
 }
}
function walker(scene,a,b,i){
 const body=new Batch(),skin='#935e42',shirt=['#bf795a','#628c97','#e5d7aa','#78749b'][i]
 body.box([0,0],.26,.39,.82,.58,shirt)
 body.cylinder([0,0],.13,1.4,.24,skin)
 body.cylinder([0,0],.137,1.59,.09,'#373231')
 const person=mesh(scene,body),limbs=[]
 for(const side of [-1,1])for(const arm of [true,false]){
  const limb=new Batch(),length=arm?.58:.81
  limb.box([0,0],arm?.1:.14,arm?.096:.136,-length,length,arm?skin:'#414959')
  if(!arm)limb.box([.03,0],.23,.14,-length,.09,'#382e2b')
  const part=mesh(person,limb)
  part.position.set(0,arm?1.34:.82,side*(arm?.245:.105))
  limbs.push([part,side*(arm?-1:1)])
 }
 const dx=b[0]-a[0],dz=b[1]-a[1],yaw=Math.atan2(dz,dx),len=Math.hypot(dx,dz)
 return (t,cam)=>{
  const phase=t*2.9/len+i*1.6,f=.5+.39*Math.sin(phase)
  const x=a[0]+f*dx,z=a[1]+f*dz
  person.visible=Math.hypot(x-cam.x,z-cam.y)<165
  if(!person.visible)return
  const step=Math.sin(f*len*4.7)
  person.position.set(x,.028+.023*step*step,z)
  person.rotation.y=-yaw-Math.PI*T.MathUtils.smoothstep(-Math.cos(phase),-.09,.09)
  for(const [part,s] of limbs)part.rotation.z=s*.29*step
 }
}
export function living(scene,region,breeze){
 const sail=launch(scene),birds=flock(scene)
 const people=walks.map(([road,j],i)=>{
  const [width,path]=region.roads[road]||[]
  return width===1.8&&path[j+1]?walker(scene,path[j],path[j+1],i):()=>{}
 })
 return (clock,cam)=>{
  sail(clock,breeze);birds(clock,cam)
  for(const move of people)move(clock,cam)
 }
}
