const fs=require('fs'),vm=require('vm'),assert=require('assert')
const read=k=>fs.readFileSync('dist/'+k+'.js','utf8')
const map=read('map'),app=read('app')
const ctx={document:{querySelector:()=>({getContext(){}})},assert,console}
vm.runInNewContext(map.slice(0,map.indexOf('let W,H,X'))+map.slice(map.indexOf('const church='),map.indexOf('// Clear decorative'))+map.slice(map.indexOf('const activities='),map.indexOf('objects.push(...activities'))+read('streets')+'\n'+read('navigation')+'\n'+app.slice(app.indexOf('const places=[]'),app.indexOf('let collapsed='))+app.slice(app.indexOf('let alerts='),app.indexOf('function follow'))+`
const guidance={arrival(){}};function enterRide(){}
for(const [name,p] of localities){
 visitor=p
 for(const o of places){
  const trip=directions(p,o.p)
  assert(trip,name+' to '+o.name)
  if(name==='Miramar')console.log(o.name,Math.round(trip.length),Math.round(trip.gap))
  if(trip.length<3)continue
  plan={...trip,o,start:p};beginTrip()
  assert(dist(at(total),o.p)<241)
  assert(Number.isFinite(speedAt(total/2)))
  restoreTrip()
  assert(total>2150&&total<2151)
 }
}
console.log(places.length,'destinations checked from each preset')
`,ctx)
