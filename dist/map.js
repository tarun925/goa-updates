// Local ENU approximation in metres, south-positive. All camera distances are in metres.
const xy=(lon,lat)=>[(lon-73.809)*107250,(15.4833-lat)*110650],canvas=document.querySelector('#world'),g=canvas.getContext('2d',{alpha:false})

// Stay on the through road past Kala Academy.
const trace=[[8884,82517],[8908,82761],[8914,83183],[8886,83242],[8877,83296],[8882,83350],[8901,83401],[8932,83445],[8975,83481],[9025,83506],[9080,83517],[9119,83518],[9159,83511],[9196,83498],[9230,83478],[9451,83711],[10018,84369],[10484,84892],[11596,86139],[11647,86196],[11669,86220],[11690,86243],[12177,86771],[12930,87617],[13124,87836],[14473,89391],[14507,89430],[14594,89533],[15486,90506],[15545,90570],[15945,91007],[16888,92068],[17159,92373],[17264,92491],[17313,92546],[17334,92570],[17586,92854],[17852,93153],[17949,93295],[18074,93596],[18241,94013],[18284,94118],[18370,94093],[18494,94052],[18670,93993],[18964,93896],[19280,93800],[19559,93698],[19602,93682],[19783,93632],[19838,93614],[20653,93371],[20534,92771],[20489,92564],[20425,92056],[20386,91758],[20347,91665],[20239,91473]].map(([a,b])=>xy(73.8+a/1e6,15.4+b/1e6))

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),lengths=[0]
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
const route=soften(trace)
for(let i=1;i<route.length;i++) lengths.push(lengths.at(-1)+dist(route[i-1],route[i]))
const total=lengths.at(-1)
function at(m){let i=1;m=clamp(m,0,total);while(lengths[i]<m&&i<route.length-1)i++;let a=route[i-1],b=route[i],q=(m-lengths[i-1])/(lengths[i]-lengths[i-1]);return a.map((v,k)=>v+(b[k]-v)*q)}
// Playback metres per second on the compressed timeline. Interpolate smoothly
// between road sections, braking before hazards and recovering after each one.
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const zone=(m,start,end,approach,exit)=>ease((m-start+approach)/approach)*ease((end+exit-m)/exit)
const crossing=total-128
const trafficStart=960,trafficEnd=1170
const limits=[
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
function project([x,y],h=0){
 x-=cam.x;y-=cam.y
 const f=x*s-y*c,r=x*c+y*s,sc=k*F/Math.max(.12*F,F+(f*sinT-h*cosT)*k)
 return [X+r*sc,Y-(f*cosT+h*sinT)*sc,sc,f]
}
let seed=2468
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[Math.floor(rnd()*a.length)]
function path(a){g.beginPath();for(let i=0;i<a.length;i++)g.lineTo(a[i][0],a[i][1])}
function poly(a,color){path(a);g.closePath();g.fillStyle=color;g.fill()}
function stroke(a,color,w){path(a);g.strokeStyle=color;g.lineWidth=w;g.stroke()}
function oval(x,y,w,h,color){g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill()}
const sprites=[]
function greenery(palm){
 let cv=document.createElement('canvas');cv.width=128;cv.height=160;const t=cv.getContext('2d')
 function disc(x,y,r,color){t.fillStyle=color;t.beginPath();t.arc(x,y,r,0,Math.PI*2);t.fill()}
 t.lineCap='round'
 if(!palm){
 const base=pick([86,97,116,133,77,145])
 for(let j=0;j<170;j++){
 let a=rnd()*6.28,r=Math.sqrt(rnd())*43,x=62+Math.cos(a)*r,y=95+Math.sin(a)*r
 disc(x,y,4+rnd()*12,'hsl('+(base+rnd()*17)+', '+(35+rnd()*23)+'%,'+(31+(137-x-y)*.22+rnd()*20)+'%)')
 }
 }else{
 t.strokeStyle='#674526';t.lineWidth=6;t.beginPath();t.moveTo(64,153);t.quadraticCurveTo(56,114,65,64);t.stroke()
 for(let j=0;j<13;j++){
 const a=j*2.4,dx=(50+rnd()*12)*Math.cos(a),dy=37*Math.sin(a)+12
 for(let n=0;n<32;n++){
 let u=n/32,xx=63+dx*u,yy=65+dy*u-Math.sin(u*Math.PI)*21
 t.strokeStyle='hsl('+(81+30*rnd())+',55%,'+(22+j*1.9+rnd()*12)+'%)';t.lineWidth=2.4
 for(const m of [-1,1]){t.beginPath();t.moveTo(xx,yy);t.lineTo(xx+dx*.12+Math.sin(a)*m*9*(1-u),yy+dy*.2+Math.cos(a)*m*11*(1-u)+7);t.stroke()}
 }
 }
 }
 sprites.push(cv)
}
for(let i=0;i<20;i++)greenery(i>=12)
const objects=region.houses.map(([p,h,name])=>({p,h:h*1.38,xy:[(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2],tone:pick(['#fff8e7','#ffefc5','#fff9e6','#e8a566','#fce9be','#fff8e8','#ebc372','#dfa385','#bde0dd']),roof:pick(['#ae5639','#ad452a','#cc7046','#fff2d2','#b44e38','#fff2d2','#c25d3e']),name})).filter(o=>!o.name.includes('Inez Church')&&o.name!=='Kala Mandir')
region.trees.forEach(([x,y,r])=>objects.push({xy:[x,y],h:Math.abs(r)*1.37,tree:r<0||rnd()<.23?12+Math.floor(rnd()*8):Math.floor(rnd()*12)}))
const shore=region.coast,water=[...shore,[-4300,3000],[-4300,-4600],[2400,-4600]]
// Interior tree clusters between the recreation ground and the beach.
for(let i=0;i<170;i++){
 let x=rnd()*125-175,y=rnd()*145-156
 if(x+y*.54> -179 && x+y*.26< -56)objects.push({xy:[x,y],h:rnd()*13+11,tree:i%20})
}
let fronds=[]
for(let i=0;i<shore.length-1;i++){
 let a=shore[i],b=shore[i+1],n=dist(a,b)/9
 for(let j=0;j<n;j++){
  const x=a[0]+(b[0]-a[0])*j/n,y=a[1]+(b[1]-a[1])*j/n
  if(y>950||y< -1760)continue
  for(let q=0;q<2;q++)fronds.push({xy:[x+22+rnd()*39,y+12+rnd()*32],h:16+rnd()*14,tree:12+(i+j+q)%8})
 }
}
objects.push(...fronds)
const cars=[]
for(let i=0;i<33;i++){
 let m=rnd()*total,p=at(m),a=at(m-4),b=at(m+4),angle=Math.atan2(b[1]-a[1],b[0]-a[0])
 cars.push({xy:p,h:2.4,car:true,angle,tone:pick(['#f9f7ee','#005664','#f09531','#ffffff','#bd442d','#7096ac'])})
}
objects.push(...cars)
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
 cv.width=cols*24;cv.height=rows*20
 const t=cv.getContext('2d')
 t.imageSmoothingQuality='high'
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
  t.drawImage(bays[style],i*24,j*20,24,20)
 panels.set(key,cv)
 return cv
}
function facePanel(a,b,c,d,h,span,style){
 const len=dist(a,b),height=dist(a,d)
 if(len<6||height<4||h<=4)return
 const cols=clamp(Math.round(span/4.2),1,20),rows=clamp(Math.round(h/4.4),1,12)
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
 g.globalAlpha=.87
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
 const cx=top.reduce((a,b)=>a+b[0],0)/4,cy=top.reduce((a,b)=>a+b[1],0)/4
 const terrace=flat||roof==='#fff2d2'||h>26
 for(let j=0;j<4;j++){
  const n=(j+1)%4,a=top[j],b=top[n],d=bottom[j],e=bottom[n]
  const dx=b[0]-a[0],dy=b[1]-a[1]
  if((dx*(cy-a[1])-dy*(cx-a[0]))*(dx*(d[1]-a[1])-dy*(d[0]-a[0]))>0)continue
  const wall=[a,b,e,d]
  poly(wall,tone)
  if(!flat)facePanel(a,b,e,d,h,dist(p[j],p[n]),terrace?2:h>13?1:0)
  poly(wall,(a[0]+b[0])/2>cx?'#29374652':'#9a5c3110')
  if(h>6&&dist(a,b)>13)stroke([a,b],'#542b245c',1.8)
 }
 if(terrace){
  poly(top,flat?roof:'#e2d5bf')
  if(h>4)stroke([...top,top[0]],'#fff9e8',1.3)
  if(!flat&&dist(top[0],top[2])>26){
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
const roadBounds=region.roads.map(([w,p])=>{
 let x=0,y=0,r=0
 for(const pt of p){x+=pt[0]/p.length;y+=pt[1]/p.length}
 for(const pt of p)r=Math.max(r,dist(pt,[x,y]))
 return {w,p,x,y,r:r+w+3}
})
// Reject distant objects against the side planes before allocating a projection.
function inView(x,y,r){
 x-=cam.x;y-=cam.y
 const depth=x*s-y*c
 return depth+r> -F/k && Math.abs(x*c+y*s)<r+(W*.53+12)*(1/k+(depth+r)*sinT/F)
}
function draw(){
 X=W*.48;Y=H*.465;F=H*.82;k=Math.min(W/480,H/790)*cam.zoom;tilt=cam.three?.878:0;cosT=Math.cos(tilt);sinT=Math.sin(tilt);s=Math.sin(cam.angle);c=Math.cos(cam.angle)
 let grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#629e7d');grad.addColorStop(.37,'#adbc87');grad.addColorStop(1,'#dfcc9e');g.fillStyle=grad;g.fillRect(0,0,W,H)
 let projected=a=>a.map(p=>project(p))
 const ocean=projected(water)
 grad=g.createLinearGradient(0,0,W*.4,H);grad.addColorStop(0,'#1c8297');grad.addColorStop(.56,'#0faaa8');grad.addColorStop(1,'#59d5c2')
 poly(ocean,grad);g.save();g.clip()
 let shoreLine=projected(shore)
 for(let i=9;i>0;i--)stroke(shoreLine,'#80f9dc20',i*13*k)
 for(const [x,y,w] of seaDots){
  if(!inView(x,y,10))continue
  const a=project([x,y]);if(a[0]<0||a[0]>W||a[1]<0||a[1]>H)continue
  g.fillStyle=w<4?'#faffff5e':'#bafff524';g.fillRect(a[0],a[1],w*a[2],.85)
 }
 for(const b of boats){
 const [x,y,z]=project(b);g.save();g.translate(x,y);g.rotate(-.28);g.scale(z,z)
 oval(0,2,11,3,'#104e6377');poly([[-11,-2],[11,-2],[6,2],[-7,2]],'#fff3d4');poly([[0,-19],[0,-4],[8,-4]],'#fffbe8');poly([[-1,-15],[-1,-4],[-7,-4]],'#ffb56b');g.restore()
 }
 g.restore();g.lineJoin='round';g.lineCap='round'
 for(const [kind,p] of region.zones){let a=projected(p)
  if(kind===0)stroke(a,'#48aaa3',10*k);else poly(a,['','#f3cf92','#46b3b6','#e2c998','#8dbb62'][kind])
 }
 stroke(shoreLine,'#efffdce0',4*k);stroke(shoreLine,'#fff',1.2*k)
 const roadPaths=[]
 for(const {w,p,x,y,r} of roadBounds){
  if(!inView(x,y,r))continue
  let a=projected(p)
  if(a.every(q=>q[0]<-30)||a.every(q=>q[0]>W+30)||a.every(q=>q[1]<0)||a.every(q=>q[1]>H))continue
  roadPaths.push([w,a])
 }
 for(const casing of [true,false])for(const [w,a] of roadPaths){
  for(let i=1;i<a.length;i++){
  let u=a[i-1],v=a[i],width=(u[2]+v[2])*.5*w
  if(Math.max(u[0],v[0])< -width||Math.min(u[0],v[0])>W+width||Math.max(u[1],v[1])< -width||Math.min(u[1],v[1])>H+width)continue
  if(casing){if(w>3)stroke([u,v],'#efe2c3',width*1.3+2);continue}
  stroke([u,v],w>=11?'#8c918b':w>=4?'#bab8a6':'#e8dcc0',width*1.08)
  if(w>=11){g.setLineDash([5*k,5*k]);stroke([u,v],'#fff9d1',Math.max(.6,width*.053));g.setLineDash([])}
  }
 }
 if(touring||filter==='Traffic'){
 let seg=(a,b)=>projected([at(a),...route.filter((_,i)=>lengths[i]>a&&lengths[i]<b),at(b)])
 stroke(seg(0,total),'#fff9eb',13);stroke(seg(0,total),'#009c94',9)
 stroke(seg(810,trafficStart),'#ffbb36',9);stroke(seg(trafficStart,trafficEnd),'#f65240',9)
 if(touring&&metres>0)stroke(seg(0,metres),'#667b80',7)
 }
 let visible=[]
 for(let o of objects){
  if(!inView(o.xy[0],o.xy[1],o.tree!=null?o.h:85))continue
  const a=project(o.xy),r=o.h*a[2]
  if(a[0]<-130||a[0]>W+130||a[1]<-65||a[1]>H+r+55||a[3]<-F/k)continue
  if(o.tree!=null&&(r<5||a[1]<-5||a[1]>H-110+r))continue
  o.pos=a;visible.push(o)
  if(o.p){
   const shade=projected(o.p.map(([x,y])=>[x+o.h*.53,y+o.h*.31]))
   const base=projected(o.p)
   poly(shade,'#24393646')
   for(let i=0;i<4;i++){
    const j=(i+1)%4
    poly([shade[i],base[i],base[j],shade[j]],'#223e371d')
   }
  }
  else oval(a[0]+r*.19,a[1]+r*.08,r*.43,r*.17,'#112f203d')
 }
 visible.sort((a,b)=>b.pos[3]-a.pos[3])
 for(const o of visible){
 let [x,y,z]=o.pos,r=o.h*z
 if(o.tree!=null)g.drawImage(sprites[o.tree],x-r*.47,y-r*(cam.three?1:.65),r*.94,r*1.12)
 else if(o.landmark)special(o)
 else if(o.car)block(...o.xy,5.8,2.8,2.3,o.angle,0,'#434b50',o.tone,true)
 else house(o.p,o.h,o.tone,o.roof)
 }
 if(cam.three){let fog=g.createLinearGradient(0,0,0,H*.43);fog.addColorStop(0,'#dcf5efd0');fog.addColorStop(.43,'#ddf7ec50');fog.addColorStop(1,'#f7fff500');g.fillStyle=fog;g.fillRect(0,0,W,H*.43)}
 markers()
}
function repaint(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
