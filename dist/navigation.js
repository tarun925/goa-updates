// Directed road segments with virtual access points along the first and last edges.
const network=new Map(),segments=[]
for(const [one,path] of streets){
 let prev
 for(const p of path){
  const key=p.join()
  if(!network.has(key))network.set(key,{p,out:[]})
  const node=network.get(key)
  if(prev&&prev!==node){
   const length=dist(prev.p,p)
   prev.out.push([node,length])
   if(!one)node.out.push([prev,length])
   segments.push({a:prev,b:node,one,length})
  }
  prev=node
 }
}
function snap(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1]
 const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1)
 const q=[a[0]+dx*t,a[1]+dy*t]
 return {q,t,d:dist(q,p)}
}
function access(p){
 const options=segments.map(e=>({...snap(p,e.a.p,e.b.p),e})).sort((a,b)=>a.d-b.d)
 return options.filter(o=>o.d<=Math.min(240,options[0].d+45)).slice(0,30)
}
function directions(start,end){
 const starts=access(start),ends=access(end),open=new Set(),cost=new Map(),parent=new Map()
 function visit(node,value,from){
  if(value>=(cost.get(node)??Infinity))return
  cost.set(node,value);parent.set(node,from);open.add(node)
 }
 let best=Infinity,path
 for(const s of starts){
  const {a,b,length,one}=s.e
  visit(b,s.d*18+(1-s.t)*length,{p:s.q})
  if(!one)visit(a,s.d*18+s.t*length,{p:s.q})
  for(const f of ends)if(f.e===s.e&&(!one||s.t<=f.t)){
   const value=(s.d+f.d)*18+dist(s.q,f.q)
   if(value<best){best=value;path=[s.q,f.q]}
  }
 }
 while(open.size){
  let u
  for(const v of open)if(!u||cost.get(v)<cost.get(u))u=v
  open.delete(u)
  const value=cost.get(u)
  if(value>=best)break
  for(const [v,w] of u.out)visit(v,value+w,u)
  for(const f of ends){
   if(u!==f.e.a&&(f.e.one||u!==f.e.b))continue
   const score=value+dist(u.p,f.q)+18*f.d
   if(score>=best)continue
   best=score;path=[f.q]
   for(let v=u;v;v=parent.get(v))path.push(v.p)
   path.reverse()
  }
 }
 if(!path)return null
 const line=path.filter((p,i)=>!i||dist(p,path[i-1])>.001)
 return {line,length:line.reduce((n,p,i)=>i?n+dist(p,line[i-1]):0,0),gap:dist(end,line.at(-1)),offset:dist(start,line[0])}
}
let plan=null
function review(id){
 const o=places[id],trip=directions(visitor,o.p)
 if(!trip)return dialog(o.name,'<p>No connected road in the pilot area.</p>')
 plan={...trip,o,start:visitor}
 const short=trip.length<3
 dialog(o.name,'<p class="small">'+ico('Route')+near(visitor)+' · '+(short?'Already at the nearest road':fmt(trip.length)+' by road')+'</p>'+
 '<p>Simulated GPS ride to the nearest accessible road. '+(trip.offset>10?'Starts '+fmt(trip.offset)+' from your pin. ':'')+(trip.gap>10?'The destination is about '+fmt(trip.gap)+' from the end of the route.':'')+'</p><p class="small">Approximate route · No live navigation</p><div class="buttons"><button class="pill" data-action="show-'+id+'">Show on map</button>'+(short?'':'<button class="primary" data-action="start">'+ico('Play')+'Start</button>')+'</div>')
}
function along(p){
 let best={d:Infinity}
 for(let i=1;i<route.length;i++){
  const s=snap(p,route[i-1],route[i])
  if(s.d<best.d)best={d:s.d,m:lengths[i-1]+s.t*(lengths[i]-lengths[i-1])}
 }
 return best
}
let original
function beginTrip(){
 if(dist(plan.start,visitor)>20)return review(plan.o.id)
 original={route,lengths,total,limits,trafficStart,trafficEnd,alerts}
 destination=plan.o
 route=plan.line;lengths=[0]
 for(let i=1;i<route.length;i++)lengths.push(lengths[i-1]+dist(route[i-1],route[i]))
 total=lengths.at(-1)
 alerts=original.alerts.map(o=>({...o,...along(o.p)})).filter(o=>o.d<15&&o.m>5&&o.m<total-2).sort((a,b)=>a.m-b.m)
 trafficStart=alerts.find(o=>o.id===6)?.m??Infinity
 trafficEnd=Math.min(total,trafficStart+210)
 limits=[[0,1,1,25,6],[total,total,Math.min(55,total*.4),1,2],...alerts.map(o=>[o.m,o.id===6?trafficEnd:o.m+3,65,45,o.id===6?11:6])]
 enterRide(true)
 if(!alerts.length||alerts[0].m>320)guidance.arrival(destination.name,true)
}
function restoreTrip(){
 if(!destination)return
 ;({route,lengths,total,limits,trafficStart,trafficEnd,alerts}=original)
 destination=null
}
