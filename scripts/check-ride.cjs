// Run with node scripts/check-ride.cjs from the project root.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const code = fs.readFileSync('dist/map.js', 'utf8')
const ride = fs.readFileSync('dist/app.js','utf8')
const context = { document: { querySelector: () => ({getContext: () => null}) } }
const {route, at, total, speedAt, crossing, trafficStart, trafficEnd} =
  vm.runInNewContext(code.slice(0,code.indexOf('let W,H,X')) +
    '\n;({route,at,total,speedAt,crossing,trafficStart,trafficEnd})', context)
assert(total > 2145 && total < 2155)
assert.equal(route.length,new Set(route.map(p => p.join(','))).size)
for(let m = 1450; m < 1810; m++){
  assert(at(m+1)[0] >= at(m)[0], 'Route turned back at Kala Academy')
}
for(const m of [200,405,660,trafficStart,crossing]){
  assert(speedAt(m)<speedAt(m-65))
  assert(speedAt(m)<speedAt((m===trafficStart?trafficEnd:m)+52))
}
for(let m=1;m<total;m++){
  assert(Math.abs(speedAt(m)-speedAt(m-1))<1)
  assert(Math.hypot(...at(m).map((x,i)=>x-at(m-1)[i]))<=1.000001)
}
assert(!/\bdemo\b|speed breaker/i.test(ride))
for(const rate of [1,1.5,2]){
  let m=0,seconds=0
  const dt=rate/60
  while(m<total && seconds<240){
    m+=dt*speedAt(m+dt*speedAt(m)/2)
    seconds+=1/60
  }
  assert(m>=total && Math.abs(seconds*rate-149)<1)
  console.log(rate+'×',seconds.toFixed(1)+' seconds',total.toFixed(1)+' metres')
}
