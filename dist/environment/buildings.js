import {S,paint} from './materials.js'
import {edge,mean} from './mesh.js'
import {landmark} from './landmarks.js'
const plaster=['#e5ccb0','#d6bfa7','#f0dfc3','#d6d6c9','#c4cfcb','#deaf87','#e6bf81'].map(t=>paint(S.plaster,t))
const tiles=['#ae5639','#a3543e','#bd6946','#944a36'].map(t=>paint(S.roof,t))
const trim=paint(S.wash,'#f8ecd6'),glass=paint(S.glass,'#425966'),rail=paint(S.paint,'#595953')
function inside([x,y],p){
 let hit=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j]
  if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit
 }
 return hit
}
// Style is illustrative. Derive each seed locally so cell order has no effect.
export function style([p,h,name,,,shape,holes=[]]){
 const center=mean(p),[x,z]=center
 const id=(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0
 const sides=p.map((a,i)=>edge(a,p[(i+1)%p.length]))
 const front=sides.reduce((a,b)=>a.length>b.length?a:b)
 const type=/hotel|resort|varanda do mar/i.test(name)?'hotel':
 /school|college|hospital|government|clinic|church|mandir/i.test(name)?'institution':
 /mall|bank|office|inox/i.test(name)||h>14&&id%5===0?'commercial':
 h>=11?'apartment':front.length<10&&id%3===0?'shop':id%3?'house':'villa'
 const pitched=!holes.length&&p.length===4&&p.every((a,i)=>{
  const b=p[(i+1)%4],c=p[(i+2)%4]
  return (b[0]-a[0])*(c[1]-b[1])>(c[0]-b[0])*(b[1]-a[1])
 })&&(shape==='gabled'||['house','villa','hotel'].includes(type))
 return {p,h,name,holes,id,center,sides,front,type,pitched}
}
const hasBalconies=type=>['apartment','hotel','villa'].includes(type)
const bayCount=length=>Math.max(1,Math.floor(length/3.25))
export function shell(b,o){
 const {p,h,name,holes,id,center,sides,type,pitched}=o
 const finish=type==='villa'?['#e0a353','#bd7362','#8eb1aa'].map(t=>paint(S.plaster,t))[id%3]:
 type==='institution'?trim:plaster[id%plaster.length]
 const wall={...finish,edge:Math.round(h*100)}
 if(hasBalconies(type)&&o.front.length>=2.6){
  const i=sides.indexOf(o.front)
  wall.bays={a:p[i],b:p[(i+1)%p.length],count:bayCount(o.front.length),sign:id%2?-1:1}
 }
 const roof=tiles[(id>>5)&3]
 if(pitched){
  // Convex hips: construct the two ridge ends inside opposite short edges.
  const shift=sides[0].length>sides[1].length?1:0
  const ring=p.map((_,i)=>p[(i+shift)%4])
  const rise=Math.min(3,h*.28,Math.min(...sides.map(s=>s.length))*.28)
  wall.edge=Math.round((h-rise)*100)
  b.solid(p,0,h-rise,wall)
  const ends=[0,2].map(i=>{
   const [x,z]=mean([ring[i],ring[i+1]])
   return [x*.62+center[0]*.38,h,z*.62+center[1]*.38]
  })
  const e=ring.map(([x,z])=>{
   const r=.44/Math.hypot(x-center[0],z-center[1])
   return [x+(x-center[0])*r,h-rise,z+(z-center[1])*r]
  })
  for(let i=0;i<4;i++){
   const a=e[i],c=e[(i+1)%4],r=ends[i>>1]
   b.tri(a,c,r,roof)
   if(i%2)b.tri(c,ends[1-(i>>1)],r,roof)
   b.panel([a[0],a[2]],[c[0],c[2]],h-rise-.16,.16,paint(S.wood,'#773e30'))
  }
  o.eave=h-rise
 }else{
  o.eave=h
  b.solid(p,0,h,wall,name.includes('Inez Church')?roof:['#c5bcab','#b9b6a9','#d6cfbd'][id%3],holes)
  for(const s of sides)if(s.length>1)b.panel(s.point(0,.02),s.point(s.length,.02),h-.26,.26,trim)
 }
 if(name==='Kala Mandir')landmark(b,'academy',p)
 if(name.includes('Inez Church')&&p.length===6)landmark(b,'church')
}
export function detail(b,o,clear){
 const {p,eave:h,name,id,center,sides,front,type,pitched,holes}=o
 if(name==='Kala Mandir'||name.includes('Inez Church'))return
 const floors=Math.max(1,Math.round(h/3.25)),step=h/floors
 const villa=type==='villa',store=type==='shop'||type==='commercial'
 for(const side of sides){
  const {length:l,point:q,angle:a}=side
  if(l<2.6)continue
  const box=(x,out,w,d,y,r,t)=>b.box(q(x,out),w,d,y,r,t,a)
  const pane=(x,out,w,y,r,t)=>b.panel(q(x-w/2,out),q(x+w/2,out),y,r,t)
  const n=bayCount(l),pitch=l/n
  for(let j=0;j<floors;j++){
   const y=j*step
   if(j&&side===front)box(l/2,.07,l,.16,y-.12,.16,trim)
   for(let i=0;i<n;i++){
    const x=(i+.5)*pitch,door=side===front&&!j&&i===Math.floor(n/2)
    const w=Math.min(pitch*.82,store?3.4:door?1.38:1.59)
    const sill=y+(door?0:step*.23),height=step*(door?.78:.51)
    // Reveal faces stand proud of the recessed pane.
    pane(x,.035,w,sill,height,door?paint(S.wood,'#674a37'):glass)
    if(side!==front)continue
    box(x,.09,w+.27,.28,sill+height,.15,trim)
    for(const k of [-1,1])box(x+k*w/2,.08,.11,.19,sill,height,trim)
    if(!door){
     pane(x,.05,.06,sill,height,trim)
     box(x,.12,w+.22,.3,sill-.1,.12,trim)
     if(villa)for(const k of [-1,1])pane(x+k*(w/2+.32),.045,.46,sill,height,paint(S.wood,'#406c68'))
    }
    if(j&&hasBalconies(type)&&i%2===id%2){
     const span=pitch*.86
     box(x,.54,span,1.12,y,.17,{...trim,edge:65535})
     for(const dy of [.5,1.12])box(x,1.05,span,.07,y+dy,.065,rail)
     for(let m=-2;m<=2;m++)box(x+m*span*.24,1.05,.055,.055,y,.99+.14,rail)
    }else if((j+i+id)%5===0&&!door&&!villa){
     box(x,.24,.84,.46,sill-.48,.42,paint(S.paint,'#e2e0d7'))
     pane(x,.48,.53,sill-.41,.26,paint(S.metal,'#8a928d'))
    }
    if(door&&clear(q(x,1.38),1.23)){
     for(let t=0;t<3;t++)box(x,.84-t*.3,1.9,.4,0,.12*(t+1),'#b9ac99')
     if(store||villa)box(x,.68,2.54,1.4,height+.15,.2,store?paint(S.paint,'#397971'):trim)
    }
   }
  }
  // An external stair flight on the blank end of selected low-rise blocks.
  if(side!==front&&l>7&&floors===2&&id%7===1&&
     [1,2,3,4,5,6].every(x=>clear(q(x,1.05),.93))){
   for(let i=0;i<17;i++){
    const top=(i+1)*step/17,x=1+i*.29
    box(x,.78,.29,1.45,0,top,'#b1ab9c')
    if(i%2===0)box(x,1.48,.06,.06,top,.94,rail)
    box(x,1.48,.31,.06,top+.91,.075,rail)
   }
   box(6.22,.78,.9,1.45,0,step,trim)
   pane(6.22,.04,1,step,step*.72,paint(S.wood,'#655341'))
  }
  if(side===front&&villa&&l>8&&Array.from({length:Math.ceil(l)+1},(_,i)=>clear(q(i,2.6),.8)).every(Boolean)){
   const gate=(Math.floor(n/2)+.5)*pitch
   for(const [u,v] of [[0,gate-1.3],[gate+1.3,l]])if(v>u)box((u+v)/2,2.6,v-u,.21,0,1.12,trim)
   for(const k of [-1,1])box(gate+k*1.3,2.6,.3,.3,0,1.55,wallTrim)
   for(let i=-6;i<=6;i++)box(gate+i*.19,2.6,.07,.08,0,1.1,rail)
   box(gate,2.6,2.6,.1,1.06,.07,rail)
  }
 }
 if(!pitched&&sides.length<=14){
  for(const {length,angle,point} of sides)
   boxParapet(b,length,angle,point,h)
 }
 if(!pitched&&front.length>7&&id%3!==0&&[[-1,-1],[1,1],[-1,1],[1,-1],[0,0]].every(([x,z])=>{
  const pt=[center[0]+x,center[1]+z]
  return inside(pt,p)&&!holes.some(r=>inside(pt,r))
 })){
  b.cylinder(center,.94,h,.13,'#978d80')
  b.cylinder(center,.83,h+.13,1.40,'#465459')
  if(Math.hypot(center[0]-123,center[1]+574)<140){
   // Ribbed tanks and short supply risers on the Campal roof decks.
   for(let i=0;i<4;i++)b.cylinder(center,.854,h+.32+i*.32,.055,'#35474b')
   b.cylinder([center[0]+.93,center[1]],.065,h,1.34,'#acae9c')
   b.cylinder(center,.36,h+1.66,.1,'#526061')
  }
  b.cylinder(center,.9,h+1.53,.13,'#29383a')
 }
}
const wallTrim=paint(S.laterite,'#d2b48f')

function boxParapet(b,length,angle,point,h){
 if(length>.6)b.box(point(length/2,-.095),length,.19,h,.34,'#c6b9a5',angle,trim)
}
