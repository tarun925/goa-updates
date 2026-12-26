// Exercise the timeline without real-time sleeps or browser video support.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const source = fs.readFileSync('dist/intro.js', 'utf8')
function create() {
  let tick, skip, closed=false, inert=true
  const elements = {}
  const querySelector = name => elements[name] ||= {
    style:{}, firstElementChild:{style:{}},
    setAttribute(k,v){this[k]=v},
    addEventListener(event,fn){if(event==='click')skip=fn},
    pause(){}, play(){throw Error('Should not load video in reduced motion')},
    remove(){closed=true}, removeAttribute(key){if(key==='inert')inert=false},
    querySelector, contains:()=>false, classList:{add(){}}
  }
  const window={}
  vm.runInNewContext(source,{
    document:{getElementById:querySelector,querySelector},window,
    requestAnimationFrame(fn){tick=fn},cancelAnimationFrame(){tick=null},
    matchMedia:()=>({matches:true})
  })
  return {skip,ready:window.goaMapReady,frame(ms){tick(100+ms)},
    title:()=>elements['#caption h2'].textContent,
    percent:()=>elements['#percent'].textContent,
    open:()=>closed&&!inert}
}
const tour=create()
tour.ready()
for(const [i,name] of ['Palolem Beach','Immaculate Conception Church','Fort Aguada','Fontainhas'].entries()){
  tour.frame(2000*i)
  assert.equal(tour.title(),name)
  assert.equal(tour.percent(),25*i+'%')
  tour.frame(2000*i+1999)
  assert.equal(tour.title(),name)
  assert(!tour.open())
}
tour.frame(8000)
assert.equal(tour.percent(),'100%')
assert(tour.open())
for(const early of [true,false]){
  const test=create()
  if(!early)test.ready()
  test.frame(0)
  test.frame(720)
  test.skip()
  assert.equal(test.open(),!early)
  if(early)test.ready()
  assert(test.open())
}
console.log('Four two-second scenes, 100% completion, reduced motion and early skip passed')
