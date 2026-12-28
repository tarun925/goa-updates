// Local ENU approximation in metres, south-positive. All camera distances are in metres.
const xy=(lon,lat)=>[(lon-73.809)*107250,(15.4833-lat)*110650],canvas=document.querySelector('#world'),g=canvas.getContext('2d')

// Stay on the through road past Kala Academy.
const trace=[[8884,82517],[8908,82761],[8914,83183],[8886,83242],[8877,83296],[8882,83350],[8901,83401],[8932,83445],[8975,83481],[9025,83506],[9080,83517],[9119,83518],[9159,83511],[9196,83498],[9230,83478],[9451,83711],[10018,84369],[10484,84892],[11596,86139],[11647,86196],[11669,86220],[11690,86243],[12177,86771],[12930,87617],[13124,87836],[14473,89391],[14507,89430],[14594,89533],[15486,90506],[15545,90570],[15945,91007],[16888,92068],[17159,92373],[17264,92491],[17313,92546],[17334,92570],[17586,92854],[17852,93153],[17949,93295],[18074,93596],[18241,94013],[18284,94118],[18370,94093],[18494,94052],[18670,93993],[18964,93896],[19280,93800],[19559,93698],[19602,93682],[19783,93632],[19838,93614],[20653,93371],[20534,92771],[20489,92564],[20425,92056],[20386,91758],[20347,91665],[20239,91473]].map(([a,b])=>xy(73.8+a/1e6,15.4+b/1e6))

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
let lengths=[0],destination=null
// Cut only a few metres from each sharp junction to keep the arrow on the road.
function soften(points) {
 const result=[points[0]]
 for(let i=1;i<points.length-1;i++){
   const a=points[i-1],b=points[i],c=points[i+1]
   const inset=Math.min(7,dist(a,b)*.42,dist(b,c)*.42)
   const edge=p=>b.map((x,j)=>x+(p[j]-x)*inset/dist(p,b))
   const u=edge(a),v=edge(c)
   if(dist(u,v)>1.995*inset){result.push(b);continue}
   for(let n=0;n<=8;n++){
    const t=n/8
    result.push(b.map((x,j)=>(1-t)**2*u[j]+2*t*(1-t)*x+t*t*v[j]))
   }
 }
 result.push(points.at(-1))
 return result
}
let route=soften(trace)
for(let i=1;i<route.length;i++) lengths.push(lengths.at(-1)+dist(route[i-1],route[i]))
let total=lengths.at(-1)
function at(m){let i=1;m=clamp(m,0,total);while(lengths[i]<m&&i<route.length-1)i++;let a=route[i-1],b=route[i],q=(m-lengths[i-1])/(lengths[i]-lengths[i-1]);return a.map((v,k)=>v+(b[k]-v)*q)}
// Playback metres per second on the compressed timeline. Interpolate smoothly
// between road sections, braking before hazards and recovering after each one.
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const zone=(m,start,end,approach,exit)=>ease((m-start+approach)/approach)*ease((end+exit-m)/exit)
const crossing=total-128
let trafficStart=960,trafficEnd=1170
let limits=[
 // entry, exit, braking distance, acceleration distance, playback speed
 [0,2,1,38,8],[73,116,38,42,9],
 [195,204,85,58,5.8],[400,409,92,60,5.8],
 [653,675,100,62,8],[trafficStart,trafficEnd,145,98,12],
 [1590,1660,118,85,11],[1918,1931,55,52,8],
 [crossing-6,crossing+5,72,48,6.5],[total,total,60,1,1.8]
]
function speedAt(m){
 let speed=26
 for(const [a,b,brake,recover,cap] of limits)
   speed=Math.min(speed,26-(26-cap)*zone(m,a,b,brake,recover))
 return speed
}
let W,H,X,Y,F,k,s,c,tilt,cosT,sinT,cam={x:-16,y:-28,zoom:1,angle:.23,three:true},frame=0
function size(){W=canvas.clientWidth;H=canvas.clientHeight;let d=Math.min(devicePixelRatio,2);canvas.width=W*d;canvas.height=H*d;g.setTransform(d,0,0,d,0,0)}
function mapScale(zoom){return Math.min(W/480,H/790)*zoom}
function project([x,y],h=0){
 x-=cam.x;y-=cam.y
 const f=x*s-y*c,r=x*c+y*s
 const sc=touring?k*F/Math.max(.12*F,F+(f*sinT-h*cosT)*k):k
 return [X+r*sc,Y-(f*cosT+h*sinT)*sc,sc,f]
}
let seed=2468
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[Math.floor(rnd()*a.length)]
function path(a){g.beginPath();for(let i=0;i<a.length;i++)g.lineTo(a[i][0],a[i][1])}
function poly(a,color){path(a);g.closePath();g.fillStyle=color;g.fill()}
function stroke(a,color,w){path(a);g.strokeStyle=color;g.lineWidth=w;g.stroke()}
function oval(x,y,w,h,color){g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill()}
// Layer small, lit leaf clusters over a shaded crown. Palm fronds are drawn
// separately to preserve their silhouettes when the map is zoomed in.
const sprites=[]
function greenery(palm){
 const cv=document.createElement('canvas');cv.width=160;cv.height=184
 const t=cv.getContext('2d')
 function disc(x,y,r,color){t.fillStyle=color;t.beginPath();t.arc(x,y,r,0,Math.PI*2);t.fill()}
 t.lineCap='round'
 t.strokeStyle='#513e2b';t.lineWidth=palm?5:9
 const cx=76+rnd()*14,cy=palm?52+rnd()*16:87
 t.beginPath();t.moveTo(80,178);t.quadraticCurveTo(66,136,cx,cy);t.stroke()
 t.lineWidth=2;t.strokeStyle='#b6a37b';t.stroke()
 const hue=76+rnd()*39
 if(!palm){
  const tone=pick([0,-6,3,-2])
  disc(80,89,51,'#1b3729')
  const lobes=Array.from({length:40},()=>{
   const angle=rnd()*6.28,r=Math.sqrt(rnd())*54
   return [80+r*Math.cos(angle),82+r*Math.sin(angle),13+rnd()*14,r]
  }).sort((a,b)=>b[3]-a[3])
  for(const [x,y,r] of lobes){
   const shade=clamp(28+tone+(155-x-y)*.13,17,41)
   disc(x,y,r,'hsl('+hue+',31%,'+(shade-9)+'%)')
   for(let i=0;i<105;i++){
    const a=rnd()*6.28,d=Math.sqrt(rnd())*r,dx=Math.cos(a)*d,dy=Math.sin(a)*d
    const l=clamp(shade+5-(dx+dy)*.5+rnd()*15-d*.43,12,63)
    disc(x+dx,y+dy,1+rnd()*4.2,'hsl('+(hue+rnd()*12-l*.23)+','+(31+rnd()*19)+'%,'+l+'%)')
   }
  }
 }else{
  for(let j=0;j<19;j++){
   const a=j*2.4,dx=(48+rnd()*22)*Math.cos(a),dy=44*Math.sin(a)+22
   const light=26+11*rnd()-dx*.11
   for(let m of [-1,1]){
    for(let n=1;n<39;n++){
     let z=n/39,u=cx+dx*z,v=cy+dy*z-Math.sin(z*Math.PI)*22
     const s=Math.sin(Math.PI*z)*(.78+.54*rnd())
     t.strokeStyle='hsl('+(hue+rnd()*14)+',44%,'+(light+rnd()*18-9)+'%)'
     t.lineWidth=1.5;t.beginPath();t.moveTo(u,v)
     t.lineTo(u+(dx*.15-Math.sin(a)*m*10)*s,v+(14+Math.cos(a)*m*9)*s);t.stroke()
    }
   }
   t.beginPath();t.moveTo(cx,cy);t.quadraticCurveTo(cx+dx*.5,cy+dy*.5-42,cx+dx,cy+dy)
   t.strokeStyle='#c6be7777';t.lineWidth=1.3;t.stroke()
  }
 }
 sprites.push(cv)
}
for(let i=0;i<20;i++)greenery(i>=12)
const objects=region.houses.map(([p,h,name,source,provider,shape])=>{
 const xy=p.reduce((a,b)=>[a[0]+b[0]/p.length,a[1]+b[1]/p.length],[0,0])
 const tone=pick(['#d5c7b1','#e2d6c2','#e6ddd0','#c79065','#ddd4bb','#eee6d6','#deb470','#d7a086','#c4d0ce'])
 const roof=shape==='gabled'||(h<13&&rnd()<.62)?pick(['#9a4f36','#994a35','#b96749','#994630','#985542']):'#fff2d2'
 return {p,h,xy,tone,roof,name,source,provider}
}).filter(o=>!o.name.includes('Inez Church')&&o.name!=='Kala Mandir')
region.trees.forEach(([x,y,r])=>objects.push({xy:[x,y],h:Math.abs(r),tree:r<0||rnd()<.2?12+Math.floor(rnd()*8):Math.floor(rnd()*12)}))
region.lamps.forEach(p=>objects.push({xy:p,h:7,lamp:true}))
region.signals.forEach(p=>objects.push({xy:p,h:5,lamp:true,signal:true}))
const shore=region.coast,water=[...shore,[-4300,3000],[-4300,-4600],[2400,-4600]]
// Sculta meshes are baked once. Project only the parts visible at this scale.
function model(name,x,y,z,angle,color,wheel=false){
 const {vertices,faces}=models[name],u=Math.cos(angle),v=Math.sin(angle)
 const points=vertices.map(([i,j,h])=>{
   if(wheel)[j,h]=[-h,j]
   return project([x+i*u-j*v,y+i*v+j*u],z+h)
 })
 for(const face of faces){
  const a=points[face[0]],b=points[face[1]],d=points[face[2]]
  if((b[0]-a[0])*(d[1]-a[1])<=(b[1]-a[1])*(d[0]-a[0]))continue
  const ring=face.map(i=>points[i])
  const side=face.some(i=>vertices[i][2]!==vertices[face[0]][2])
  poly(ring,color)
  if(side&&!wheel)poly(ring,ring.reduce((n,q)=>n+q[0],0)/ring.length>project([x,y],z)[0]?'#15253255':'#471d1030')
 }
}
const cars=[]
for(const [width,path,,surface,oneway] of region.roads){
 if(width<6||surface==='dirt')continue
 const cumulative=[0]
 for(let i=1;i<path.length;i++)cumulative.push(cumulative.at(-1)+dist(path[i-1],path[i]))
 const length=cumulative.at(-1)
 if(length<48)continue
 const bounds=[Infinity,Infinity,-Infinity,-Infinity]
 for(const [x,z] of path){
  bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z)
  bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z)
 }
 const count=Math.max(1,Math.floor(length/(width>=7?78:162)))
 for(const dir of oneway?[1]:[1,-1]){
  const speed=width>=7?8.7:6.1
  for(let i=0;i<count;i++){
   const offset=(i+rnd()*.55)*length/count
   // Reuse the same lane slots and random sequence as the original traffic.
   const id=cars.length
   const type=width>=8&&length>220&&id%9===0?'bus':id%4===1?'scooter':id%7===3?'taxi':'hatchback'
   cars.push({bounds,type,xy:path[0],h:1.6,car:true,tone:pick(['#eeeae2','#18677b','#e3a21b','#fafafa','#b63928','#8396a5','#303b47']),
    update(time){
     const m=(offset+speed*time)%length
     const t=dir===1?m:length-m
     let j=1
     while(j<path.length-1&&cumulative[j]<t)j++
     const a=path[j-1],b=path[j],len=cumulative[j]-cumulative[j-1]||1
     const f=(t-cumulative[j-1])/len,dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len
     const lane=oneway?0:dir*width*.23
     this.xy=[a[0]+dx*f*len+dy*lane,a[1]+dy*f*len-dx*lane]
     this.angle=Math.atan2(dir*dy,dir*dx)
     this.opacity=Math.min(1,m/9,(length-m)/9)
    }})
  }
 }
}
objects.push(...cars)
function vehicle(o){
 const [x,y]=o.xy,a=o.angle,u=Math.cos(a),v=Math.sin(a),scale=o.pos[2]
 const local=(i,j)=>[x+i*u-j*v,y+i*v+j*u]
 g.globalAlpha=o.opacity
 if(scale<1.8||!cam.three){
  block(x,y,4.6,2,1,a,0,'#424648',o.tone,true)
  block(x,y,2.35,1.6,.4,a,1,'#213746','#294352',true)
 }else{
  if(scale>3)for(const i of [-1.39,1.39])for(const j of [-.89,.89])model('tyre',...local(i,j),.38,a,'#1d2629',true)
  model('body',x,y,.79,a,o.tone)
  model('cabin',...local(-.14,0),1.43,a,'#294455')
  block(...local(-.14,0),1.98,1.16,.07,a,1.78,o.tone,o.tone,true)
  for(const i of [-1,1])for(const j of [-1,1]){
    const [l,t]=project(local(i*2.13,j*.56),1)
    oval(l,t,.23*scale,.13*scale,i>0?'#fff8c8':'#ff4437')
  }
 }
 g.globalAlpha=1
}
const calm=matchMedia('(prefers-reduced-motion: reduce)')
let clock=0,scheduled,hiddenAt=document.hidden?performance.now():null,hiddenTime=0
function animateMap(){
 if(document.hidden||calm.matches||playing||modal.open)return
 repaint()
}
function scheduleScene(){
 clearTimeout(scheduled)
 if(!calm.matches&&!playing&&!document.hidden&&!modal.open)
  scheduled=setTimeout(animateMap,cam.zoom>2?52:85)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  hiddenAt=performance.now();clearTimeout(scheduled)
  if(frame){cancelAnimationFrame(frame);frame=0}
 }else{
  if(hiddenAt!==null)hiddenTime+=performance.now()-hiddenAt
  hiddenAt=null;repaint()
 }
})
calm.addEventListener('change',repaint)
document.querySelector('#modal').addEventListener('close',repaint)
function block(x,y,w,d,h,angle,base=0,tone='#fff9e4',roof='#d86438',flat=false){
 const u=Math.cos(angle),v=Math.sin(angle)
 let p=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>[x+(u*a-v*b)/2,y+(u*b+v*a)/2])
 house(p,h,tone,roof,base,flat)
}
// Paint window bays once, then map them onto each visible wall in perspective.
function facade(style){
 const cv=document.createElement('canvas'),ctx=cv.getContext('2d')
 cv.width=100;cv.height=84
 const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 const balcony=style===1,modern=style===2
 const left=modern?6:balcony?18:26,w=100-2*left
 const glass=ctx.createLinearGradient(0,12,0,64)
 glass.addColorStop(0,'#132c35');glass.addColorStop(.45,'#285160');glass.addColorStop(1,'#92b1ad')
 rect(0,0,100,8,'#3c251c42')
 rect(left-4,12,w+8,57,'#fff9e5')
 rect(left,15,w,51,glass)
 rect(left,16,w,10,'#08181d45')
 rect(49,15,2,52,'#f2eacf')
 rect(left,31,w,2,'#e6e5da')
 if(!modern&&!balcony){
   for(const x of [6,76]){
    rect(x,14,18,52,'#235457')
    for(let j=17;j<65;j+=5)rect(x+2,j,14,1.7,'#639189')
   }
   rect(18,70,64,5,'#4b2e234b')
   rect(16,66,66,5,'#fff6da')
 }else{
   rect(3,52,94,25,'#5766637a')
   for(let j=4;j<100;j+=9)rect(j,49,2,24,'#1b3637')
   rect(1,48,98,3,'#263b37')
   rect(0,76,100,8,'#55372570')
   rect(0,70,100,7,'#fff9eb')
   if(balcony){
    rect(12,60,21,10,'#b35935')
    rect(11,54,23,7,'#477043')
    rect(16,50,11,8,'#607741')
   }
 }
 return cv
}
const bays=[0,1,2].map(facade)
const panels=new Map()
function windowPanel(style,cols,rows){
 const key=style*1000+cols*20+rows
 if(panels.has(key))return panels.get(key)
 const cv=document.createElement('canvas')
 cv.width=cols*40;cv.height=rows*34
 const t=cv.getContext('2d')
 t.imageSmoothingQuality='high'
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
  t.drawImage(bays[style],i*40,j*34,40,34)
 panels.set(key,cv)
 return cv
}
function facePanel(a,b,c,d,h,span,style){
 const len=dist(a,b),height=dist(a,d)
 if(len<6||height<4||h<2.8)return
 const cols=clamp(Math.round(span/4.2),1,20),rows=clamp(Math.round(h/3.35),1,12)
 function edge(pt,q,u){return [pt[0]+(q[0]-pt[0])*u,pt[1]+(q[1]-pt[1])*u]}
 if(len/cols<3.7||height/rows<3){
  for(let i=0;i<rows;i++){
    const f=(i+.5)/rows
    stroke([edge(a,d,f),edge(b,c,f)],'#39464780',height/rows*.42)
  }
  return
 }
 const texture=windowPanel(style,cols,rows)
 // Subdivide broad elevations only when perspective makes the sides diverge.
 const slices=Math.min(cols,Math.max(1,Math.ceil(Math.abs(height-dist(b,c))/2)))
 g.save()
 path([a,b,c,d]);g.clip()
 g.globalAlpha=.96
 for(let i=0;i<slices;i++){
  const u=i/slices,v=(i+1)/slices
  const l=edge(a,b,u),r=edge(a,b,v),lo=edge(d,c,u),ro=edge(d,c,v)
  const dx=(lo[0]+ro[0]-l[0]-r[0])*.5,dy=(lo[1]+ro[1]-l[1]-r[1])*.5
  g.save();g.transform(r[0]-l[0],r[1]-l[1],dx,dy,l[0],l[1])
  g.drawImage(texture,u*texture.width,0,texture.width/slices,texture.height,0,0,1,1)
  g.restore()
 }
 g.restore()
}
function house(p,h,tone,roof,base=0,flat=false){
 const top=p.map(q=>project(q,h+base)),bottom=p.map(q=>project(q,base))
 if(!cam.three){poly(bottom,roof);return}
 const cx=top.reduce((a,b)=>a+b[0],0)/p.length,cy=top.reduce((a,b)=>a+b[1],0)/p.length
 const terrace=flat||roof==='#fff2d2'||h>26
 for(let j=0;j<p.length;j++){
  const n=(j+1)%p.length,a=top[j],b=top[n],d=bottom[j],e=bottom[n]
  const dx=b[0]-a[0],dy=b[1]-a[1]
  if(dx*(d[1]-a[1])-dy*(d[0]-a[0])>0)continue
  const wall=[a,b,e,d]
  poly(wall,tone)
  if(!flat)facePanel(a,b,e,d,h,dist(p[j],p[n]),terrace?2:h>13?1:0)
  poly(wall,(a[0]+b[0])/2>cx?'#29374652':'#9a5c3110')
  if(h>6&&dist(a,b)>13)stroke([a,b],'#542b245c',1.8)
 }
 if(terrace||p.length!==4){
  poly(top,flat?roof:terrace?'#c3bcad':roof)
  if(!flat){
   const light=g.createLinearGradient(cx-12,cy-12,cx+10,cy+20)
   light.addColorStop(0,'#f5e6c63d');light.addColorStop(1,'#322c2842')
   poly(top,light)
  }
  if(h>4)stroke([...top,top[0]],'#fff2d5a8',.84)
  if(!flat&&p.length===4&&dist(top[0],top[2])>26){
   if(dist(p[0],p[1])>7&&dist(p[1],p[2])>7&&top[0][2]>2.1){
    const angle=Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0])
    const loc=f=>[p[0][0]*f+p[2][0]*(1-f),p[0][1]*f+p[2][1]*(1-f)]
    stroke([...top,top[0]],'#fff8e9',Math.min(3,top[0][2]*.42))
    const tank=loc(.69)
    model('tank',...tank,h+.9,angle,'#41555a')
    model('lid',...tank,h+1.85,angle,'#293a40')
    const vent=loc(.34)
    model('vent',...vent,h+.55,angle,'#c6c5b8')
    model('fan',...vent,h+1.12,angle,'#536366')
    return
   }
   const inset=top.map(([x,y])=>[cx+(x-cx)*.85,cy+(y-cy)*.85])
   stroke([inset[3],inset[0],inset[1]],'#6d5a494d',1.4)
   const center=[(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2]
   block(...center,5,4,2.1,Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),h,'#ada28e','#faf4e7',true)
  }
  return
 }
 let [a,b,c,d]=p;if(dist(a,b)<dist(b,c))[a,b,c,d]=[b,c,d,a]
 const lift=Math.min(6,dist(b,c)*.27),peak=f=>project([0,1].map(i=>((a[i]+d[i])*(1-f)+(b[i]+c[i])*f)/2),h+base+lift)
 const u=peak(.21),v=peak(.79)
 const pts=[a,b,c,d].map(q=>project(q,h+base)).map(([x,y])=>[cx+(x-cx)*1.045,cy+(y-cy)*1.045])
 const sides=[[pts[0],pts[1],v,u],[pts[1],pts[2],v,v],[pts[2],pts[3],u,v],[pts[3],pts[0],u,u]]
 sides.sort((a,b)=>a[0][1]+a[1][1]-b[0][1]-b[1][1])
 for(const side of sides){
  const [l,r,t,z]=side
  poly(side,roof)
  poly(side,(l[0]+r[0])*.5>cx?'#5724185c':'#ffd18b2b')
  if(dist(l,r)>15){
    const rows=clamp(Math.floor(dist(l,z)/2.3),3,22)
    for(let i=1;i<rows;i++){
     let f=i/rows
     stroke([[l[0]+(z[0]-l[0])*f,l[1]+(z[1]-l[1])*f],[r[0]+(t[0]-r[0])*f,r[1]+(t[1]-r[1])*f]],'#61240946',.68)
    }
    if(dist(l,r)>52){
     const n=Math.min(80,Math.floor(dist(l,r)/3))
     for(let j=1;j<n;j++){
      const t0=j/n
      stroke([[l[0]+(r[0]-l[0])*t0,l[1]+(r[1]-l[1])*t0],[z[0]+(t[0]-z[0])*t0,z[1]+(t[1]-z[1])*t0]],'#ffcc8e50',.82)
     }
    }
    stroke([l,z],'#ffc89895',.8);stroke([l,r],'#6e352872',.9)
  }
 }
 stroke([u,v],'#ffd49ab5',1)
}
const church=xy(73.82055,15.49117),kala=xy(73.81766,15.49452)
// Clear decorative trees and generated buildings inside the landmark sites.
for(let i=objects.length-1;i>=0;i--){
 const o=objects[i]
 if(o.car)continue
 if((Math.abs(o.xy[0]-kala[0])<42&&Math.abs(o.xy[1]-kala[1])<27)||
 (Math.abs(o.xy[0]-church[0])<22&&Math.abs(o.xy[1]-church[1])<31))objects.splice(i,1)
}
objects.push({xy:church,landmark:'church',h:40},{xy:kala,landmark:'kala',h:25})
// Fictional evening activities on the Campal leg, visible only in the ride.
const activities=[
  {xy:[712,-906],kind:'stage',from:1182,to:1330,name:'Sunset DJ set',time:'6 pm',hours:'6 – 9 pm',
    description:'An open-air DJ set on the Campal waterfront, with a small dance floor and sunset views over the Mandovi.'},
  {xy:[816,-1028],kind:'market',from:1340,to:1485,name:'Night market',time:'7 pm',hours:'7 – 10 pm',
    description:'Browse Goan pottery, handmade jewellery and local snacks at a lantern-lit market on the way to Kala Academy.'}
]
function activityAt(m){
  return activities.find(o=>m>=o.from && m<o.to)
}
objects.push(...activities.map(item=>({xy:item.xy,h:10,activity:item.kind})))
function drawActivity(o){
  const [x,y]=o.xy
  const p=(a,b,z)=>project([x+a,y+b],z)
  const part=(a,b,w,d,h,z,color,roof=color)=>block(x+a,y+b,w,d,h,0,z,color,roof,true)
  const lamp=(a,b,z,r,col)=>{
    const [u,v,k]=p(a,b,z)
    oval(u,v,k*r*1.65,k*r*1.65,col+'55')
    oval(u,v,k*r,k*r,col)
  }
  if(o.activity==='stage'){
    part(0,0,24,14,.8,0,'#412545','#624661')
    part(0,-5,20,1,9,1,'#301c4f')
    // Lit equaliser bars behind the decks.
    for(let j=-6;j<=6;j++){
      const height=2+Math.sin(j*4.1)**2*4.2
      part(j*1.23,-4.2,.8,.5,height,2,['#ef78ce','#ffd673','#7cdeff'][(j+6)%3])
    }
    for(const side of [-1,1]){
      part(side*10,1,3,3,7,1,'#292236')
      for(const z of [2.7,5.9])lamp(side*10,2.5,z,.85,'#e2abfe')
    }
    part(0,1,8,3,3,1,'#311a50','#f4bad4')
    part(0,-5,24,3,.7,10,'#61299e','#da68d6')
    for(let j=-3;j<=3;j++)lamp(j*3,-3.3,10,.64,'#fff8b5')
  }else{
    for(const [a,b,col] of [[-10,-4,'#d55927'],[0,-4,'#0e988b'],[10,-4,'#e44d52'],[-5,6,'#e79731'],[5,6,'#188688']]){
      part(a,b,7,5,3,0,'#9b5432','#ffc86d')
      for(const side of [-1,1])part(a+side*3,b,.42,.5,4,2,'#764022')
      for(let j=0;j<7;j++){
        const u=a-4.2+j*1.2
        poly([p(u,b-3,5),p(u+1.2,b-3,5),p(u+1.2,b,8),p(u,b,8)],j%2?'#fff6cd':col)
        poly([p(u,b,8),p(u+1.2,b,8),p(u+1.2,b+3,5),p(u,b+3,5)],j%2?'#fffef7':col)
      }
    }
  }
  const cable=[]
  for(let j=-6;j<=6;j++)cable.push(p(j*2.5,10,6+.09*j*j))
  for(const side of [-1,1])stroke([p(15*side,10,0),p(15*side,10,9.3)],'#664329',1.6)
  stroke(cable,'#554232',1)
  for(let j=-6;j<=6;j++)lamp(j*2.5,10,5.8+.09*j*j,.52,'#ffef96')
}
// Landmark details use local coordinates relative to the footprint centre.
function special(o){
 const [x,y]=o.xy
 const part=(dx,dy,w,d,h,base,wall,roof='#fff1d8')=>block(x+dx,y+dy,w,d,h,0,base,wall,roof,true)
 const line=(q,color,width)=>stroke(q.map(([dx,dy,h])=>project([x+dx,y+dy],h)),color,width)
 const arch=(dx,dy,z,w,h,color)=>{
  const a=[[dx-w/2,dy,z],[dx+w/2,dy,z]]
  for(let j=0;j<=12;j++){
   const angle=j*Math.PI/12
   a.push([dx+Math.cos(angle)*w/2,dy,z+h-w/2+Math.sin(angle)*w/2])
  }
  poly(a.map(([a,b,c])=>project([x+a,y+b],c)),color)
 }
 if(!cam.three){part(0,0,o.landmark==='church'?30:72,42,10,0,'#f9e8ce','#cb7555');return}
 if(o.landmark==='church'){
  const ivory='#fffdf3',trim='#e2d1b1'
  part(0,19,43,20,1,0,'#b1a486','#d8c7ad')
  for(let i=0;i<4;i++)part(0,25-i,30,2,.6,i*.6,trim)
  block(x,y-3,25,45,19,0,0,ivory,'#ac5037')
  part(0,18,32,6,23,1,ivory)
  for(let z of [3,14,23])part(0,18,33,7.6,1,z,trim)
  for(let j=-1;j<=1;j++){
   arch(j*7,21.15,2.4,5,9,'#c7ab89')
   arch(j*7,21.2,2.4,4,8.4,'#51392c')
   arch(j*7,21.2,16,3.4,5,'#445052')
  }
  for(let dx of [-10.5,-3.5,3.5,10.5])part(dx,21,1.2,1.1,20,3,ivory)
  part(0,18,15,6,3,24,ivory);part(0,18,11,6,2.4,27,ivory)
  arch(0,21.5,24,8,7,ivory);arch(0,21.6,25,3.2,4,'#bca06a')
  for(let dx of [-14,14]){
   part(dx,18,8,9,34,0,ivory)
   for(let z of [2,14,23,32])part(dx,18,9.5,10,1.2,z,trim)
   for(let z of [6,16,25])arch(dx,22.6,z,3.7,5.7,'#334247')
   part(dx,18,6.7,7,3,34,ivory)
   block(x+dx,y+18,7,7,1,0,37,ivory,'#bb633c')
  }
  for(let dx of [-14,0,14]){
   const z=dx?39:31
   line([[dx,18,z],[dx,18,z+5]],'#714933',1.65)
   line([[dx-1.7,18,z+3.4],[dx+1.7,18,z+3.4]],'#714933',1.55)
  }
 }else{
  // Low auditorium, stepped foyer, exposed brick and open shaded arcades.
  const brick='#b96643',stucco='#ffe7ba',shade='#2c4947'
  part(0,0,79,46,1.3,0,brick,'#d5b992')
  part(-7,-8,59,26,17,1,brick,'#c99063')
  part(-10,-9,46,21,7,18,brick,'#e6bc83')
  part(-10,-9,47,22,.9,25,stucco)
  part(-23,-9,12,15,3,25.9,brick,'#f5d6a0')
  for(let q=-26;q<10;q+=3)part(q,2,1.3,1.2,5,19,'#743e2e')
  part(0,6,69,14,11,1,shade,'#c8a179')
  part(0,10,74,14,1,12,stucco,'#ffdfaa')
  part(0,15,72,12,.85,7,stucco,'#d8ac7c')
  for(let dx=-34;dx<=34;dx+=4){
   part(dx,16,1.5,3,11,1,brick)
   part(dx,19,1.3,2,6,1,stucco)
  }
  part(27,-4,15,22,15,1,brick,'#e1b281')
  part(27,-4,16,23,.7,16,stucco)
  for(let i=0;i<4;i++)part(4,25-i,22,1.6,.42,i*.42,'#bd8f6e','#ffdfb7')
  part(-23,19,16,4,7.3,1,brick)
  const [a,b,scale]=project([x-23,y+21],5)
  if(scale>1.2){
   g.save();g.translate(a,b);g.rotate(-.15);g.fillStyle='#fff9e6';g.font='bold '+(scale*1.55)+'px sans-serif';g.textAlign='center';g.fillText('KALA ACADEMY',0,0);g.restore()
  }
 }
}
const seaDots=Array.from({length:2800},()=>[rnd()*2200-1300,rnd()*2400-1450,rnd()*7+1])
const boats=[[-331,-115],[-183,-268],[-160,-535],[12,-608],[300,-845],[520,-1010],[-420,295]]
const roadBounds=region.roads.map(([w,p,lanes,surface,oneway])=>{
 let x=0,y=0,r=0
 for(const pt of p){x+=pt[0]/p.length;y+=pt[1]/p.length}
 for(const pt of p)r=Math.max(r,dist(pt,[x,y]))
 const offsets=[0]
 for(let i=1;i<p.length;i++)offsets.push(offsets[i-1]+dist(p[i-1],p[i]))
 return {w,p,x,y,r:r+w+3,lanes,surface,oneway,offsets}
})
// Reject distant objects against the side planes before allocating a projection.
function inView(x,y,r){
 x-=cam.x;y-=cam.y
 const depth=x*s-y*c
 if(!touring)return Math.abs(x*c+y*s)<r+(W*.53+12)/k &&
   depth+r>(Y-H)/(k*cosT)&&depth-r<Y/(k*cosT)
 return depth+r> -F/k && Math.abs(x*c+y*s)<r+(W*.53+12)*(1/k+(depth+r)*sinT/F)
}
// A local procedural ground texture, sampled in world space to avoid sliding
// under the vehicle. It is illustrative and contains no satellite photographs.
function groundTexture(){
 const tile=document.createElement('canvas')
 tile.width=tile.height=1792
 const pen=tile.getContext('2d')
 pen.fillStyle='#b5ae8d';pen.fillRect(0,0,1792,1792)
 for(const level of [24,64,190,640,1792]){
  const a=document.createElement('canvas');a.width=a.height=level
  const t=a.getContext('2d'),pixels=t.createImageData(level,level)
  for(let i=0;i<pixels.data.length;i+=4){
    const tone=rnd()*125,grass=rnd()*30
    pixels.data[i]=86+tone*.79-grass
    pixels.data[i+1]=95+tone*.86
    pixels.data[i+2]=62+tone*.73-grass*.5
    pixels.data[i+3]=255
  }
  t.putImageData(pixels,0,0)
  pen.globalAlpha=level===24?.68:level>250?.20:.36
  pen.drawImage(a,0,0,1792,1792)
 }
 return tile
}
const terrain=groundTexture()
function ground(){
 const u=cam.x*c+cam.y*s,v=cam.y*c-cam.x*s
 const span=4200,unit=terrain.width/span
 if(!touring){
  g.drawImage(terrain,(u+1750-X/k)*unit,(v+2330-Y/(k*cosT))*unit,
    W*unit/k,H*unit/(k*cosT),0,0,W,H)
  return
 }
 for(let i=0;i<H;i+=3){
   const q=Y-i-1.5,depth=q*F/(k*(cosT*F-q*sinT))
   const scale=k*F/(F+depth*k*sinT)
   if(scale<.1)continue
   const width=W/scale,step=3*k/(scale*scale*cosT)
   g.drawImage(terrain,(u+1750-X/scale)*unit,(v+2330-depth-step/2)*unit,width*unit,step*unit,0,i,W,3.08)
 }
}
// A repeatable fine-grain layer over the projected land and road materials.
function grainTexture(){
 const cv=document.createElement('canvas')
 cv.width=cv.height=256
 const ctx=cv.getContext('2d'),pixels=ctx.createImageData(256,256)
 for(let i=0;i<pixels.data.length;i+=4){
  const l=rnd()>.51?245:23
  pixels.data.set([l,l,l,rnd()*32],i)
 }
 ctx.putImageData(pixels,0,0)
 return g.createPattern(cv,'repeat')
}
const grain=grainTexture()
function coastDetail(line){
 g.save()
 for(let i=0;i<3;i++){
  const phase=(clock*.25+i/3)%1
  g.globalAlpha=.45*(1-phase)
  g.setLineDash([14+12*i,4,24,11])
  g.lineDashOffset=clock*3
  stroke(line,'#e5fffc',Math.max(1,(1+phase*23)*k))
 }
 g.restore()
}
function beachDetail(p){
 const [x,y,z]=project(p[0])
 if(!Number.isFinite(x+y+z))return
 g.save();path(p.map(v=>project(v)));g.clip()
 const sand=g.createLinearGradient(0,0,W,H)
 sand.addColorStop(0,'#f2dfa8');sand.addColorStop(.58,'#e4c084');sand.addColorStop(1,'#c59a60')
 g.fillStyle=sand;g.fillRect(0,0,W,H)
 for(let i=0;i<1200;i++){
  const [u,v,r]=project([-460+((i*137.81)%610),-440+((i*71.043)%1420)])
  if(u<0||u>W||v<0||v>H)continue
  oval(u,v,r*2.4,r*.43,i%2?'#fff9df53':'#90623e25')
 }
 g.restore()
}
function roadSurface(){
 const segments=[]
 for(const {w,p,x,y,r,lanes,surface,oneway,offsets} of roadBounds){
  if(!inView(x,y,r))continue
  const color=surface==='dirt'||surface==='unpaved'?'#ac9476':surface==='paving_stones'?'#b5aca0':w<3?'#c6b99e':w<5?'#93928c':w<7?'#7e807c':'#595f60'
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i]
    const u=project(a),v=project(b)
    if(Math.max(u[0],v[0])< -45||Math.min(u[0],v[0])>W+45||Math.max(u[1],v[1])< -10||Math.min(u[1],v[1])>H)continue
    const len=dist(a,b)
    if(len<.3)continue
    const nx=(b[1]-a[1])/len,ny=(a[0]-b[0])/len
    const shift=(pt,z)=>project([pt[0]+nx*z,pt[1]+ny*z])
    const strip=(z)=>[shift(a,-z),shift(a,z),shift(b,z),shift(b,-z)]
    const scale=(u[2]+v[2])*.5
    segments.push({u,v,w,lanes,oneway,scale,color,strip,len,offset:offsets[i-1]})
    if(w>=4){
     poly(strip(w/2+1.55),'#706c63')
     stroke([u,v],'#b4ad9e',(w+2.5)*scale*.88)
    }
  }
 }
 for(const {u,v,w,lanes,oneway,scale,color,strip,len,offset} of segments){
   const q=strip(w/2)
   stroke([u,v],color,w*scale*.8)
   poly(q,color)
   if(w<7||w*scale<4)continue
   const [a,b,c,d]=strip(w/2-.36)
   stroke([a,d],'#eee5cdba',Math.max(.45,.19*scale))
   stroke([b,c],'#eee5cdba',Math.max(.45,.19*scale))
   if(lanes>1){
     const along=touring?scale:dist(u,v)/len
     g.setLineDash([3*along,4.5*along])
     g.lineDashOffset=touring?0:offset*along
     stroke([u,v],oneway?'#ece9dbaa':'#f6eac6b0',Math.max(.6,.25*scale))
     g.setLineDash([]);g.lineDashOffset=0
   }
 }
}
function lamp(o){
 const a=project(o.xy),b=project(o.xy,o.h)
 if(a[2]<.85)return
 stroke([a,b],'#3b4544',Math.max(.7,a[2]*.24))
 stroke([b,[b[0]+2*a[2],b[1]-.4*a[2]]],'#c8c5af',Math.max(1,.35*a[2]))
 if(o.signal){g.fillStyle='#202622';g.fillRect(b[0]-2,b[1],4,8)}
}

function drawRoute(){
 const projected=path=>path.map(p=>project(p))
 g.lineJoin='round';g.lineCap='round'
 if(touring||filter==='Traffic'){
 let seg=(a,b)=>projected([at(a),...route.filter((_,i)=>lengths[i]>a&&lengths[i]<b),at(b)])
 stroke(seg(0,total),'#fbf7e8',9);stroke(seg(0,total),'#008c88',6)
 if(Number.isFinite(trafficStart)){stroke(seg(Math.max(0,trafficStart-150),trafficStart),'#ffbb36',6);stroke(seg(trafficStart,trafficEnd),'#f65240',6)}
 if(touring&&metres>0)stroke(seg(0,metres),'#566b76',6)
 }

}
let environment=null,transition=null
function useCanvas(error){
 console.warn('Returning to Canvas',error)
 environment?.dispose()
 environment=null;canvas.style.opacity='';transition=null;repaint()
}
function switchView(three){
 if(environment&&!calm.matches)transition={start:performance.now(),tilt,angle:Math.atan2(s,c)}
 cam.three=three;cam.angle=three?.23:0;repaint()
}
function draw(){
 if(document.querySelector('#app').classList.contains('regional-active'))return
 clock=calm.matches?0:(performance.now()-hiddenTime)/1000
 scheduleScene()
 X=W*.48;Y=H*.465;F=H*.82;k=mapScale(cam.zoom);tilt=cam.three?.878:0;
 let angle=cam.angle
 if(transition){
  const t=ease((performance.now()-transition.start)/470)
  tilt=transition.tilt+(tilt-transition.tilt)*t
  angle=transition.angle+(angle-transition.angle)*t
  if(t<1)repaint();else transition=null
 }
 cosT=Math.cos(tilt);sinT=Math.sin(tilt);s=Math.sin(angle);c=Math.cos(angle)
 if(environment){
  try{
   if(environment.draw({W,H,F,k,X,Y,cam,tilt,angle,clock,still:calm.matches,perspective:touring,moving:playing,events:touring||filter==='Events'||filter==='Explore'}))repaint()
   canvas.style.opacity=touring||filter==='Traffic'?'1':'0'
   g.clearRect(0,0,W,H)
   drawRoute()
   markers()
   return
  }catch(e){useCanvas(e)}
 }
 let grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#629e7d');grad.addColorStop(.37,'#adbc87');grad.addColorStop(1,'#dfcc9e');g.fillStyle=grad;g.fillRect(0,0,W,H)
 ground()
 let projected=a=>a.map(p=>project(p))
 const ocean=projected(water)
 grad=g.createLinearGradient(0,0,W*.4,H);grad.addColorStop(0,'#1c5363');grad.addColorStop(.56,'#237e83');grad.addColorStop(1,'#4caca7')
 poly(ocean,grad);g.save();g.clip()
 let shoreLine=projected(shore)
 for(let i=9;i>0;i--)stroke(shoreLine,'#88d6b415',i*13*k)
 for(const [x,y,w] of seaDots){
  if(!inView(x,y,10))continue
  const a=project([x+Math.sin(clock*.85+y)*1.3,y]);if(a[0]<0||a[0]>W||a[1]<0||a[1]>H)continue
  g.globalAlpha=.58+.38*Math.sin(clock*1.7+x);g.fillStyle=w<4?'#faffff5e':'#bafff524';g.fillRect(a[0],a[1],w*a[2],.85)
 }
 g.globalAlpha=1;coastDetail(shoreLine)
 for(const b of boats){
 const [x,y,z]=project(b);g.save();g.translate(x,y);g.rotate(-.28+.035*Math.sin(clock+x));g.scale(z,z)
 oval(0,2,11,3,'#104e6377');poly([[-11,-2],[11,-2],[6,2],[-7,2]],'#fff3d4');poly([[0,-19],[0,-4],[8,-4]],'#fffbe8');poly([[-1,-15],[-1,-4],[-7,-4]],'#ffb56b');g.restore()
 }
 g.restore();g.lineJoin='round';g.lineCap='round'
 for(const [kind,p] of region.zones){let a=projected(p)
  if(kind===1)beachDetail(p);else if(kind===0)stroke(a,'#48aaa3',10*k);else poly(a,['','#d7bc8fd9','#4b827d','#bdb39bbb','#6b924fa1','#385937b5','#355e4ab0'][kind])
 }
 stroke(shoreLine,'#d3e2c8a0',3*k);stroke(shoreLine,'#fff',1.2*k)
 roadSurface()
 g.fillStyle=grain;g.fillRect(0,0,W,H)
 drawRoute()
 let visible=[]
 for(let o of objects){
  if(o.car)o.update(clock)
  if(o.activity&&!touring&&filter!=='Events'&&filter!=='Explore')continue
  if(!inView(o.xy[0],o.xy[1],o.tree!=null?o.h:85))continue
  const a=project(o.xy),r=o.h*a[2]
  if(a[0]<-260||a[0]>W+260||a[1]<-65||a[1]>H+r+55||(touring&&a[3]<-F/k))continue
  if(o.tree!=null&&(r<4||a[1]<-5||a[1]>H-110+r))continue
  o.pos=a;visible.push(o)
  if(o.p&&cam.three){
   const shade=projected(o.p.map(([x,y])=>[x+o.h*.53,y+o.h*.31]))
   const base=projected(o.p)
   poly(shade,'#14212858')
   for(let i=0;i<base.length;i++){
    const j=(i+1)%base.length
    poly([shade[i],base[i],base[j],shade[j]],'#223e371d')
   }
  }
  else if(o.tree!=null){oval(a[0]+r*.31,a[1]+r*.1,r*.5,r*.22,'#11261940');oval(a[0],a[1],r*.19,r*.09,'#102b1a69')}
  else oval(a[0]+r*.19,a[1]+r*.08,r*.43,r*.17,'#11261960')
 }
 visible.sort((a,b)=>b.pos[3]-a.pos[3])
 for(const o of visible){
 let [x,y,z]=o.pos,r=o.h*z
 if(o.tree!=null){
   const sway=r>28?Math.sin(clock*1.2+o.xy[0])*.012:0
   g.drawImage(sprites[o.tree],x-r*(.56+sway),y-r*(cam.three?1:.65),r*1.12,r*1.14)
  }
 else if(o.lamp)lamp(o)
 else if(o.activity)drawActivity(o)
 else if(o.landmark)special(o)
 else if(o.car)vehicle(o)
 else house(o.p,o.h,o.tone,o.roof)
 }
 if(cam.three){let fog=g.createLinearGradient(0,0,0,H*.43);fog.addColorStop(0,'#dcf5efd0');fog.addColorStop(.43,'#ddf7ec50');fog.addColorStop(1,'#f7fff500');g.fillStyle=fog;g.fillRect(0,0,W,H*.43)}
 markers()
}
function repaint(){if(!document.hidden&&!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
