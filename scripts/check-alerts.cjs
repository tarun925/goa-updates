// Simulate a foreground ride without a speaker or a browser.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = name => fs.readFileSync('dist/'+name+'.js','utf8')
const audio = [], indicator = {}, unit = {}, status = {}
const banner = {
  classList: {contains:()=>false, add(){}, remove(){}, toggle(){}},
  querySelector:sel=>sel==='em'?indicator:unit, style:{setProperty(){}}
}
const scene = {
  banner, document:{querySelector:()=>({getContext:()=>null}),hidden:false},
  window:{speechSynthesis:{cancel(){}},SpeechSynthesisUtterance:class{}},
  matchMedia:()=>({matches:true}),clearTimeout, setTimeout:fn=>fn(),
  $:()=>status, ico:()=>'', record:key=>audio.push(key)
}
const map=read('map'),app=read('app')
const run=vm.runInNewContext(map.slice(0,map.indexOf('let W,H,X'))+
  '\nconst kala=[], church=[];\n'+app.slice(app.indexOf('const places=[]'),app.indexOf('let filter='))+
  '\nlet touring=true,rate=1,metres=0,currentId=-1,spoken="",playing=true,voice=true;\n'+
  app.slice(app.indexOf('const alerts='),app.indexOf('function follow'))+
  '\n'+read('alerts')+
  '\nguidance.speak=record; (m,on=true,play=true)=>{metres=m;voice=on;playing=play;updateBanner();return currentId}',scene)
assert.equal(run(0,false),15)
assert.equal(run(0,true,false),15)
assert.equal(audio.length,0)
assert.equal(indicator.textContent,'200 m')
for(let m=0;m<=2151;m++) {
  run(m)
  if(m===151) assert.equal(indicator.textContent,'49 m')
  if(m===200) assert.equal(indicator.textContent,'Here')
}
assert.deepEqual(audio,['raised','raised','works','traffic','crossing'])
for (const key of [...audio,'enabled']) assert(fs.statSync('dist/voice/'+key+'.mp3').size>0)
console.log('Muted, paused, approach and voice sequence checks passed')

// Run the actual ride clock with only the rendering and audio device stubbed.
for(const rate of [1,1.5,2]){
  const events=[]
  const ctx={...scene,rate,performance:{now:()=>0},requestAnimationFrame(){},
    cancelAnimationFrame(){},record:(key,ms)=>events.push([key,ms])}
  const simulate=vm.runInNewContext(map.slice(0,map.indexOf('let W,H,X'))+
    '\nconst kala=[],church=[];\n'+app.slice(app.indexOf('const places=[]'),app.indexOf('let filter='))+
    '\nlet metres=0,touring=true,playing=false,voice=true,now=0;\n'+
    app.slice(app.indexOf('let lastTime'),app.indexOf('let rate='))+
    app.slice(app.indexOf('const alerts='),app.indexOf('function follow'))+
    app.slice(app.indexOf('function advance('),app.indexOf('function enterRide('))+
    map.slice(map.indexOf('const activities='),map.indexOf('objects.push(...activities'))+
    '\n'+read('alerts')+`
    function playIcon(){}
    function rideTo(m){metres=m;updateBanner()}
    guidance.ring=()=>{record('bell',now);return true}
    guidance.speak=key=>record(key,now)
    clearAlert()
    play()
    for(now=0;metres<total&&now<160000;now+=1000/60){
      advance(now)
      if(activityAt(metres)&&alertsById[currentId])throw Error('Event overlaps road warning')
    }
    [activityAt(1260)?.kind,activityAt(1410)?.kind,activityAt(1500)]
    `,ctx)
  assert.deepEqual([...simulate],['stage','market',undefined])
  assert.deepEqual(events.map(([key])=>key),['bell','raised','bell','raised','bell','works','bell','traffic','bell','crossing'])
  const lead=events.filter((_,i)=>i%2).map(([,ms],i)=>Math.round(ms-events[i*2][1]))
  console.log(rate+'× chime lead times (ms)',lead)
  assert(lead.every(ms=>ms>=930&&ms<=1070))
}
