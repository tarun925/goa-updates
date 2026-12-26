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
  '\nlet metres=0,currentId=-1,spoken="",playing=true,voice=true;\n'+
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
