import {S,paint} from './materials.js'
import {frame,edge} from './mesh.js'
// Anchor frames can also position future metre-scale glTF replacements.
export const anchors={
 academy:{origin:[875.5,-1202.6],angle:.322},
 church:{origin:[1217.6,-849.4],angle:.309}
}
export function landmark(b,name,ring){
 const {origin,angle}=anchors[name],pt=frame(origin,angle)
 const ivory=paint(S.wash,'#fff8de'),trim='#dbc6a2',glass=paint(S.glass,'#364748'),red=paint(S.roof,'#a35237')
 const box=(x,z,w,d,y,h,t)=>b.box(pt(x,z),w,d,y,h,t,angle)
 if(name==='academy'){
  // Follow the actual irregular roof perimeter with a shallow coping.
  for(let j=0;j<ring.length;j++){
   const e=edge(ring[j],ring[(j+1)%ring.length])
   b.box(e.point(e.length/2),e.length,.32,6.4,.54,trim,e.angle,ivory)
  }
  // Long shaded colonnade along the mapped southern auditorium wing.
  box(46,-5,91,10,6.4,.48,'#d9c7af')
  for(let i=1;i<92;i+=4){
   box(i,.27,.46,.54,0,6.4,paint(S.laterite,'#a96e4b'))
   box(i,0,.7,.94,5.5,.52,ivory)
   if(i<89)box(i+2,.03,3.54,.08,.4,5.4,glass)
  }
  for(const y of [3.2,6.1])box(46,.48,92,1.45,y,.34,ivory)
  box(55,-21,38,23,6.4,4.6,paint(S.laterite,'#b78a68'))
  box(55,-21,39,24,11,.43,'#f1ddbb')
  for(let i=0;i<5;i++)box(55,-29+i*4,35,1,11.43,.44,paint(S.metal,'#959f99'))
  // Recessed gallery and sun breakers on the upper block.
  box(55,-9.42,35,.22,7.25,2.6,glass)
  for(let i=38;i<=72;i+=2)box(i,-9.13,.24,.87,7,3.79,ivory)
  for(let i=0;i<3;i++)box(42,2+i*.48,23,1.5,0,.55-i*.16,trim)
  for(let i=0;i<16;i++)box(8+i*4,1.42,.48,1.24,.05,6.56,paint(S.laterite,'#c18159'))
  box(38,1.6,62,1.42,6.51,.44,ivory)
  for(let i=0;i<6;i++)box(73+i*2.6,-5,1.95,6,6.9,.3,paint(S.metal,'#87928f'))
  // Deepen the entrance without extending past the existing stair footprint.
  const timber=paint(S.wood,'#85513a')
  for(let i=0;i<9;i++)box(34.6+i*1.84,.66,1.66,.13,.55,2.67,timber)
  box(42,1.63,19.8,2.1,3.27,.29,ivory)
  for(let i=0;i<10;i++)box(33.6+i*1.84,1.18,.14,.18,.55,2.72,trim)
  for(let i=0;i<5;i++)box(55,-9.03,35,.77,7.34+i*.58,.102,trim)
  // Thin ribs give the long concrete cap a readable scale.
  for(let i=0;i<9;i++)box(39+i*4,-21,.16,22.8,11.43,.18,ivory)
  return
 }
 // A pitched roof along the two adjoining mapped church wings.
 const roof=(x,z,w,d,y)=>{
  const p=(u,v,h)=>{const [a,b]=pt(x+u,z+v);return [a,h,b]}
  for(const sign of [-1,1]){
   b.quad(p(-w/2,d/2*sign,y),p(w/2,d/2*sign,y),p(w/2-2,0,y+2.9),p(-w/2+2,0,y+2.9),red)
   b.tri(p(w/2*sign,-d/2,y),p(w/2*sign,d/2,y),p((w/2-2)*sign,0,y+2.9),red)
  }
 }
 roof(19.5,-33.5,39.7,22,10.05)
 // Hip over the nave. Tie its ridge into the transverse roof.
 const pt3=(x,z,y)=>{const [u,v]=pt(x,z);return [u,y,v]}
 for(const sign of [-1,1]){
  const x=8.8+sign*9.02
  b.quad(pt3(x,-3,10.12),pt3(x,-29,10.12),pt3(8.8,-29,13),pt3(8.8,-3,13),red)
  box(x,-13,.27,20,9.83,.35,ivory)
 }
 box(8.8,-16,.35,26,12.96,.17,red)
 box(19.5,-33.5,36,.28,12.91,.18,red)
 for(let i=0;i<8;i++){
  const x=19+i*2.62
  box(x,-22.65,.37,.83,0,10.1,trim)
  if(i<7)box(x+1.31,-22.85,1.12,.91,3.2,4.9,glass)
 }
 for(let i=0;i<5;i++)box(8.8,1+i*.41,16,.52,0,.67-i*.13,trim)
 // Twin belfries, plaster mouldings and a stepped central pediment.
 const arch=(x,y,w,h)=>{
  box(x,.26,w,.14,y,h-w/2,glass)
  const base=y+h-w/2
  for(const side of [-1,1])box(x+side*(w/2+.12),.4,.24,.39,y,h-w/2,trim)
  for(let j=0;j<16;j++){
   const r=w*.5,at=(a,d)=>pt3(x+d*Math.cos(a),.61,base+d*Math.sin(a))
   const a=j*Math.PI/16,c=(j+1)*Math.PI/16
   b.quad(at(a,r),at(c,r),at(c,r+.25),at(a,r+.25),trim)
  }
  for(let k=0;k<10;k++){
   const t=k*w/20
   box(x,.26,2*Math.sqrt(w*w/4-t*t),.15,y+h-w/2+t,w/20,glass)
  }
 }
 box(8.8,-2,17.6,4,0,12,ivory)
 for(const x of [2.35,15.25]){
  box(x,-2.25,4.7,4.5,0,18.7,ivory)
  for(const y of [1,6,11.8,17.9])box(x,-2.25,5.05,5.05,y,.39,trim)
  for(const y of [2,7,13])arch(x,y,1.95,3.7)
  for(let k=0;k<6;k++)box(x,.46,1.85,.22,13.22+k*.41,.13,paint(S.wood,'#705240'))
  for(const side of [-1,1])box(x+side*2.05,.22,.35,.51,.38,17.6,ivory)
  for(let j=0;j<5;j++)box(x,-2.25,4.5-j*.77,4.5-j*.77,18.7+j*.44,.44,red)
  box(x,-2.25,.18,.2,20.9,1.7,ivory);box(x,-2.25,1,.2,22,.18,ivory)
 }
 for(let i=0;i<4;i++)box(8.8,-1.7,9-i*1.6,3.4,12+i*.88,.9,ivory)
 for(const y of [0,6,11.7])box(8.8,0,8.6,.65,y,.36,trim)
 for(const x of [5.2,12.4])box(x,.08,.42,.6,0,12,ivory)
 arch(8.8,.35,3.6,5);arch(8.8,7.2,2.3,3.4)
 for(const s of [-1,1])box(8.8+s*.85,.39,1.65,.16,.42,3.22,paint(S.wood,'#75452f'))
 box(8.8,2.65,15,1.21,.01,.055,paint(S.paver,'#c9b495'))
 box(8.8,-1,.22,.2,15.6,2.4,trim);box(8.8,-1,1.6,.2,17.1,.22,trim)
}
