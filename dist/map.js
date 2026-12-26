// Local ENU approximation in metres, south-positive. All camera distances are in metres.
const xy=(lon,lat)=>[(lon-73.809)*107250,(15.4833-lat)*110650],canvas=document.querySelector('#world'),g=canvas.getContext('2d',{alpha:false})
const route=[]
// Full road trace, including the entrance to Kala Academy.
const trace=[[8884,82517],[8908,82761],[8914,83183],[8886,83242],[8877,83296],[8882,83350],[8901,83401],[8932,83445],[8975,83481],[9025,83506],[9080,83517],[9119,83518],[9159,83511],[9196,83498],[9230,83478],[9451,83711],[10018,84369],[10484,84892],[11596,86139],[11647,86196],[11669,86220],[11690,86243],[12177,86771],[12930,87617],[13124,87836],[14473,89391],[14507,89430],[14594,89533],[15486,90506],[15545,90570],[15945,91007],[16888,92068],[17159,92373],[17264,92491],[17313,92546],[17334,92570],[17586,92854],[17852,93153],[17949,93295],[18074,93596],[18033,93607],[17527,93756],[17465,93774],[17203,93162],[17560,92875],[17586,92854],[17852,93153],[17949,93295],[18074,93596],[18241,94013],[18284,94118],[18370,94093],[18494,94052],[18670,93993],[18964,93896],[19280,93800],[19559,93698],[19602,93682],[19783,93632],[19838,93614],[20653,93371],[20534,92771],[20489,92564],[20425,92056],[20386,91758],[20347,91665],[20239,91473]].map(([a,b])=>xy(73.8+a/1e6,15.4+b/1e6))
route.splice(0,route.length,...trace)
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),lengths=[0]
for(let i=1;i<route.length;i++) lengths.push(lengths.at(-1)+dist(route[i-1],route[i]))
const total=lengths.at(-1)
function at(m){let i=1;m=clamp(m,0,total);while(lengths[i]<m&&i<route.length-1)i++;let a=route[i-1],b=route[i],q=(m-lengths[i-1])/(lengths[i]-lengths[i-1]);return a.map((v,k)=>v+(b[k]-v)*q)}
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
const objects=region.houses.map(([p,h,name])=>({p,h:h*1.38,xy:[(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2],tone:pick(['#fff8e7','#ffefc5','#fff9e6','#f5a765','#fce9be','#fff8e8','#ffd77c','#f39b76','#bde0dd']),roof:pick(['#d66a37','#cb552c','#f59154','#fff2d2','#d05a32','#f9d9a3','#e98345']),name})).filter(o=>!o.name.includes('Inez Church'))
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
function house(p,h,tone,roof,base=0,flat=false){
 const top=p.map(q=>project(q,h+base)),bottom=p.map(q=>project(q,base))
 if(!cam.three){poly(bottom,roof);return}
 const cx=top.reduce((a,b)=>a+b[0],0)/4
 for(let j=0;j<4;j++){
 let n=(j+1)%4,a=top[j],b=top[n],d=bottom[j],e=bottom[n],len=dist(a,b)
 let center=project([(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2],base+h)
 if(((b[0]-a[0])*(center[1]-a[1])-(b[1]-a[1])*(center[0]-a[0]))*((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))>0)continue
 let wall=[a,b,e,d];poly(wall,tone);poly(wall,(a[0]+b[0])/2>cx?'#5b35274d':'#99552212')
 if(len>9&&dist(a,d)>5&&h>4){
 let cols=clamp(Math.round(dist(p[j],p[n])/5),2,11),rows=clamp(Math.round(h/5),1,7)
 function point(u,v){return [0,1].map(i=>(a[i]*(1-u)+b[i]*u)*(1-v)+(d[i]*(1-u)+e[i]*u)*v)}
 for(let r=0;r<rows;r++){
 for(let l=0;l<cols;l++){
 let q=(l+.27)/cols,z=(l+.7)/cols,t=(r+.25)/rows,s=(r+.82)/rows
 poly([point(q,t),point(z,t),point(z,s),point(q,s)],'#275254b0')
 }
 if(len>18)stroke([point(0,r/rows),point(1,r/rows)],'#fff5dd',1.4)
 }
 }
 }
 poly(top,roof)
 if(!flat&&roof!=='#fff2d2'){
 let [a,b,c,d]=p;if(dist(a,b)<dist(b,c))[a,b,c,d]=[b,c,d,a]
 const lift=Math.min(5,dist(b,c)*.22),peak=f=>project([0,1].map(i=>((a[i]+d[i])*(1-f)+(b[i]+c[i])*f)/2),h+base+lift)
 const u=peak(.19),v=peak(.81);let points=[a,b,c,d].map(q=>project(q,base+h))
 let sides=[[points[0],points[1],v,u],[points[1],points[2],v],[points[2],points[3],u,v],[points[3],points[0],u]]
 sides.sort((a,b)=>a[0][1]+a[1][1]-b[0][1]-b[1][1])
 sides.forEach(q=>{poly(q,roof);poly(q,q[0][0]+q[1][0]>cx*2?'#74220045':'#ffcb8c33')})
 stroke([u,v],'#ffd49a9c',.85)
 }else stroke([...top,top[0]],'#fffbe1',1)
}
const church=xy(73.82055,15.49117),kala=xy(73.81766,15.49452)
objects.push({xy:church,landmark:'church',h:40},{xy:kala,landmark:'kala',h:25})
function special(o){
 const [x,y]=o.xy
 if(o.landmark==='church'){
 block(x,y,24,42,23,0)
 block(x,y+18,31,7,27,0,0,'#fffef6','#ffffff',true)
 for(let i of [-1,1]){
 block(x+i*14,y+18,9,10,34,0,0,'#fffde8','#fff4de',true)
 block(x+i*14,y+18,7,8,6,0,34,'#fffef5','#e99b62')
 let a=project([x+14*i,y+18],41),b=project([x+14*i,y+18],46)
 if(cam.three){stroke([a,b],'#734929',1.6);stroke([[b[0]-2,b[1]+2],[b[0]+2,b[1]+2]],'#734929',1.6)}
 }
 }else{
 block(x,y,61,30,14,.2,0,'#cf7040','#fff1cb',true);block(x-6,y-5,49,17,9,.2,14,'#d37d48','#ffe6b7',true)
 }
}
const seaDots=Array.from({length:2800},()=>[rnd()*2200-1300,rnd()*2400-1450,rnd()*7+1])
const boats=[[-331,-115],[-183,-268],[-160,-535],[12,-608],[300,-845],[520,-1010],[-420,295]]
function draw(){
 X=W*.48;Y=H*.465;F=H*.82;k=Math.min(W/480,H/790)*cam.zoom;tilt=cam.three?.878:0;cosT=Math.cos(tilt);sinT=Math.sin(tilt);s=Math.sin(cam.angle);c=Math.cos(cam.angle)
 let grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#629e7d');grad.addColorStop(.37,'#b2c477');grad.addColorStop(1,'#e5ca8e');g.fillStyle=grad;g.fillRect(0,0,W,H)
 let projected=a=>a.map(p=>project(p))
 const ocean=projected(water)
 grad=g.createLinearGradient(0,0,W*.4,H);grad.addColorStop(0,'#1c8297');grad.addColorStop(.56,'#0faaa8');grad.addColorStop(1,'#59d5c2')
 poly(ocean,grad);g.save();g.clip()
 let shoreLine=projected(shore)
 for(let i=9;i>0;i--)stroke(shoreLine,'#80f9dc20',i*13*k)
 for(const [x,y,w] of seaDots){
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
 for(const casing of [true,false])for(const [w,p] of region.roads){
  let a=projected(p)
  if(a.every(q=>q[0]<-30)||a.every(q=>q[0]>W+30)||a.every(q=>q[1]<0)||a.every(q=>q[1]>H))continue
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
 stroke(seg(810,960),'#ffbb36',9);stroke(seg(960,1190),'#f65240',9)
 if(touring&&metres>0)stroke(seg(0,metres),'#667b80',7)
 }
 let visible=[]
 for(let o of objects){
  const a=project(o.xy),r=o.h*a[2]
  if(a[0]<-100||a[0]>W+100||a[1]<-60||a[1]>H+r+55||a[3]<-F/k)continue
  if(o.tree!=null&&r<4)continue
  o.pos=a;visible.push(o)
  if(o.tree==null&&o.p)poly(projected(o.p.map(([x,y])=>[x+o.h*.48,y+o.h*.26])),'#2a392344')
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
