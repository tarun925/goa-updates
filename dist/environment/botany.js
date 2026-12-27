import * as T from '../vendor/three.module.min.js'

// A single cutout atlas shared by every species and distance band.
export function random(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
const tau=Math.PI*2
export function atlas(){
 const canvas=document.createElement('canvas'),r=random(14813)
 canvas.width=canvas.height=1024
 const g=canvas.getContext('2d')
 // Pack a vein mask into the redundant blue channel of the greyscale atlas.
 const veins=document.createElement('canvas')
 veins.width=veins.height=1024
 const ink=veins.getContext('2d')
 for(let tile=0;tile<16;tile++){
  ink.setTransform(1,0,0,1,tile%4*256+5,Math.floor(tile/4)*256+5)
  g.save()
  g.translate(tile%4*256+5,Math.floor(tile/4)*256+5)
  g.beginPath();g.rect(0,0,246,246);g.clip()
  function tint(v){g.fillStyle=g.strokeStyle='rgb('+v+','+v+','+v+')'}
  function leaf(x,y,u,v,w,b=0){
   const dx=u-x,dy=v-y,l=Math.hypot(dx,dy)||1,nx=dy/l,ny=-dx/l
   g.beginPath();g.moveTo(x,y)
   for(const s of [1,-1]){
    const a=b+s*w
    g.quadraticCurveTo(x+dx*.48+nx*a,y+dy*.48+ny*a,s>0?u:x,s>0?v:y)
   }
   g.fill()
   ink.lineWidth=tile<4&&y<0?4:Math.max(.7,w*.135)
   ink.beginPath();ink.moveTo(x,y)
   ink.quadraticCurveTo(x+dx*.48+nx*b,y+dy*.48+ny*b,u,v)
   ink.stroke()
  }
  if(tile<4){
   // Pinnate fronds. Each side has independent leaflet gaps and droop.
   for(const side of [-1,1])for(let y=13;y<242;y+=3+r()*2.4){
    const t=y/246
    if(r()<(tile===3?.22:.045))continue
    const span=(76+44*r())*Math.sin(Math.PI*t)**.55
    const x=123+span*side
    tint(138+r()*115);leaf(123,y,x,y+13+32*r(),6+r()*5,side*(r()*17-5))
   }
   tint(238);leaf(123,-16,123,256,6)
  }else if(tile===14){
   // Ring scars, fine longitudinal fissures and irregular patches of bark.
   tint(201);g.fillRect(0,0,246,246)
   for(let i=0;i<480;i++){
    tint(136+114*r());g.fillRect(r()*246,r()*246,1+r()*2,3+r()*19)
   }
   for(let y=4;y<246;y+=22+r()*9){
    for(let x=0;x<246;x++){
     const v=y+Math.sin(x*.037+y)*.9+r()*.8
     tint(97);g.fillRect(x,v,1,3);tint(252);g.fillRect(x,v+3,1,2)
    }
   }
  }else if(tile===15){
   tint(255);g.fillRect(0,0,246,246)
  }else if(tile===13){
   for(let i=0;i<100;i++){
    tint(120+r()*135);leaf(70+r()*106,0,r()*246,60+185*r(),3+5*r(),r()*44-22)
   }
  }else{
   const needle=tile>=11
   function spray(x,y,a,l,level){
    const u=x+l*Math.cos(a),v=y+l*Math.sin(a)
    tint(128);g.lineWidth=level+1;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
    if(level){
     for(const d of [-1,0,1])spray(u,v,a+d*(.46+r()*.52)+r()*.48-.24,l*(.57+.19*r()),level-1)
    }else{
     for(let i=0;i<(needle?21:12);i++){
      const t=r(),angle=a+(r()-.5)*3.6,length=needle?17+36*r():10+21*r()
      const px=x+t*(u-x),py=y+t*(v-y)
      tint(115+140*r())
      leaf(px,py,px+length*Math.cos(angle),py+length*Math.sin(angle),needle?1.8:5+r()*10,r()*6-3)
     }
    }
   }
   for(let i=0;i<7;i++)spray(123,120,tau*(i+r()*.6)/7,30+17*r(),2)
  }
  g.restore()
 }
 const pixels=g.getImageData(0,0,1024,1024),mask=ink.getImageData(0,0,1024,1024).data
 for(let i=2;i<pixels.data.length;i+=4)pixels.data[i]=mask[i+1]
 g.putImageData(pixels,0,0)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 return map
}

const V=T.Vector3
function offset(p,a,d,h){return new V(p.x+d*Math.cos(a),p.y+h,p.z+d*Math.sin(a))}
export function model(kind,level,seed){
 const r=random(539+kind*73+seed*1597),near=level===2,far=!level
 const verts=[],stems=[],colors=[],uv=[],indices=[]
 function quad(a,b,c,d,tile,tone,gain=1,t=0,u=1,stem=0){
  const n=verts.length/3,col=new T.Color(tone).multiplyScalar(gain)
  for(const p of [a,b,c,d]){
   stems.push(stem)
   verts.push(p.x,p.y,p.z)
   colors.push(col.r,col.g,col.b)
  }
  const x=(tile%4*256+6)/1024,y=1-(Math.floor(tile/4)*256+6)/1024,w=244/1024
  uv.push(x,y-w*t,x+w,y-w*t,x+w,y-w*u,x,y-w*u)
  indices.push(n,n+1,n+2,n,n+2,n+3)
 }
 function branch(a,b,ra,rb,tone,ring=false){
  const sides=near?(ring?9:5):3
  const dir=b.clone().sub(a).normalize(),side=new V(1,0,0).cross(dir).normalize(),up=dir.clone().cross(side)
  const rim=(p,d,i)=>p.clone().addScaledVector(side,d*Math.cos(i*tau/sides)).addScaledVector(up,d*Math.sin(i*tau/sides))
  for(let i=0;i<sides;i++)quad(rim(a,ra,i),rim(a,ra,i+1),rim(b,rb,i+1),rim(b,rb,i),ring?14:15,tone,.72+.24*Math.sin(i*tau/sides),0,1,1)
 }
 function fan(p,a,w,h,slope,tile,tone,gain){
  const l=offset(p,a,-h*.5,-slope*.5),v=offset(p,a,h*.5,slope*.5)
  quad(offset(l,a+1.571,-w*.5,0),offset(l,a+1.571,w*.5,0),
       offset(v,a+1.571,w*.5,0),offset(v,a+1.571,-w*.5,0),tile,tone,gain)
 }
 let anchor
 const root=new V(0,-.018,0)
 if(kind<2){
  const thin=kind===1,bend=(thin?.034:.079)*(seed?1.38:.72),radius=thin?.009:.014
  const trunk=t=>new V(bend*(t*t*1.5-.5*t),-.015+.825*t,.017*Math.sin(t*5))
  const steps=near?7:far?1:3
  for(let j=0;j<steps;j++)branch(trunk(j/steps),trunk((j+1)/steps),radius*(j?1:1.75),radius*.95,thin?'#a8a483':'#b59b7a',near)
  const p=trunk(1);anchor=p
  if(near)branch(trunk(.91),p,radius*1.3,radius*1.9,thin?'#8eab53':'#827039')
  const n=far?9:thin?14:18
  for(let i=0;i<n;i++){
   const age=i/n,a=i*2.4+r()*.32,dry=age>.86
   const length=(thin?.19:.32)*(.77+r()*.32)*(.55+.5*Math.sin(age*2.8))
   const curve=t=>offset(p,a+t*.11,length*t,(thin?.76:1)*((.52-.42*age)*t-(.26+.08*age)*t*t))
   const tile=dry?3:i%3,tone=dry?'#ac783c':age<.26?'#a4ba4c':age<.58?'#65943f':'#3d703b'
   const count=near?8:far?1:3,w=(thin?.045:.059)*(.8+.35*r())
   const edge=(t,s)=>offset(curve(t),a+1.57,w*s,-Math.abs(s)*.028*Math.sin(t*3.14))
   const gain=.8+.35*r()
   // Separate tapered pinnae break the planar silhouette at close range.
   // Use a separate stream so the skeleton stays stable between LODs.
   const pin=random(seed*379+i*517+9842)
   if(near)for(const sign of [-1,1])for(let n=1;n<25;n++){
    const t=(n+pin()*.64)/26
    if(pin()<(dry?.44:.14))continue
    const reach=w*(.75+pin()*.65)*Math.sin(Math.PI*t)**.62
    const a1=curve(t),a2=curve(t+.022)
    const dir=a+sign*(1.01+pin()*.46)
    const end=offset(a1,dir,reach,-reach*(.43+.94*pin()))
    quad(a1,a2,offset(end,a,.001,0),end,15,tone,gain*(.62+.55*pin()))
   }
   for(let j=0;j<count;j++){
    const t=j/count,u=(j+1)/count
    for(const side of near?[-1,1]:[1]){
     const l=near?Math.min(0,side):-1,b=near?Math.max(0,side):1
     const start=uv.length
     quad(edge(t,l),edge(t,b),edge(u,b),edge(u,l),tile,tone,gain*(side<0?.82:1),t,u)
     if(near){
      const mid=(uv[start]+uv[start+2])/2
      if(side<0)uv[start+2]=uv[start+4]=mid
      else uv[start]=uv[start+6]=mid
      const a0=curve(t),b0=curve(u)
      if(side>0)quad(offset(a0,a+1.57,-.002,0),offset(a0,a+1.57,.002,0),
       offset(b0,a+1.57,.001,0),offset(b0,a+1.57,-.001,0),15,'#a5a360')
     }
    }
   }
  }
 }else if(kind<6){
  const pine=kind===5,wide=kind===3||kind===4
  const tone=['#729540','#5c8949','#87a649','#537e5c'][kind-2]
  const spread=pine?.15:wide?.46:.33
  const fork=new V(.04*r(),pine?.81:wide?.32:.46,-.03)
  anchor=fork
  branch(root,fork,wide?.041:.025,.015,'#806b54')
  const n=far?5:near?13:8
  for(let i=0;i<n;i++){
   const t=i/n,a=i*2.4+r()*.65
   const origin=pine?fork.clone().multiplyScalar(.32+.65*t):fork
   const tip=offset(origin,a,spread*(.66+.32*r())*(1-t*.75),pine?.14:wide?.29+t*.23:.16+.26*t)
   const bend=origin.clone().lerp(tip,.57);bend.y-=.052
   if(far)branch(origin,tip,.012,.003,'#6b5540')
   if(!far){
    branch(origin,bend,.016,.009,'#736049')
    branch(bend,tip,.01,.004,'#75654d')
    if(near&&kind===3&&i%3===0)branch(bend,new V(bend.x+.016,0,bend.z),.004,.008,'#79644d')
   }
   const size=(pine?.23:wide?.41:.35)*(.78+.38*r())
   for(let j=0;j<(near?6:far?2:3);j++){
    const ang=a+j*2.38
    const end=offset(tip,ang,size*(near?.32:.13),size*(r()-.42)*.48)
    if(near)branch(bend,end,.006,.002,'#776349')
    const d=size*(near?.86:1.26)
    fan(end,ang,d,d*.93,d*(j%2?1.06:.18),pine?11+j%2:4+(i+j)%7,tone,(.62+.58*t)*(.8+.46*r()))
   }
  }
 }else{
  const grass=kind===8
  for(let j=0;j<(near?11:4);j++){
   const a=j*2.4,h=.4+.65*r()
   const tip=offset(root,a,.23,h*.36)
   fan(tip,a,grass?1.45:1.1,grass?.42:.93,h,grass?13:4+j%6,
    grass?'#9fa84f':kind===7&&j%3===0?'#bb6839':'#699141',.6+.55*r())
  }
 }
 const g=new T.BufferGeometry()
 // Fixed trunk cores, flexible outer branches, maximum travel at leaf tips.
 const flex=new Float32Array(stems.length)
 if(!far)for(let i=0;i<flex.length;i++){
  const x=verts[3*i],y=verts[3*i+1],z=verts[3*i+2]
  if(y<=.015)continue
  if(kind<2){
   if(!stems[i])flex[i]=.027*Math.min(1,Math.hypot(x-anchor.x,z-anchor.z,y-anchor.y)*3.2)
  }else if(kind<6){
   const radial=Math.hypot(x-anchor.x,z-anchor.z)
   flex[i]=.014*T.MathUtils.smoothstep(radial,.055,.42)*T.MathUtils.smoothstep(y,0,.25)
  }else flex[i]=(kind===8?.18:.075)*T.MathUtils.smoothstep(y,0,.78)
 }
 g.setAttribute('flex',new T.BufferAttribute(flex,1))
 g.setAttribute('stem',new T.Uint8BufferAttribute(stems,1))
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}
