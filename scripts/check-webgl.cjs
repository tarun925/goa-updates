// Optional visual regression runner. Pass a served Stage 01 URL, output
// directory, and optionally a served baseline URL. Needs playwright-core.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const [url,out,baseline]=process.argv.slice(2)
const views=[[-154,58,1.75],[10,2,3.25],[123,-574,2.1],[935,-1225,3.8],[1241,-867,5.6]]
async function run(){
 fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,
  args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  for(const mode of baseline?['current','baseline']:['current']){
   const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.goto(mode==='current'?url:baseline)
   await page.evaluate(()=>document.querySelector('#skip-intro')?.click())
   if(mode==='current')await page.waitForFunction(()=>!!environment,null,{timeout:90000})
   for(const [i,view] of views.entries()){
    const stats=await page.evaluate(async ([x,y,z])=>{
     center([x,y],z)
     for(let f=0;f<30;f++){await new Promise(requestAnimationFrame);if(!frame)break}
     if(typeof environment==='undefined'||!environment)return null
     const camera=environment.camera,v=camera.position.clone()
     const error=Math.max(...places.map(({p})=>{
      const [u,w]=project(p)
      v.set(p[0],0,p[1]).project(camera)
      return v.z>0&&v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1?
       Math.hypot(u-W*(1+v.x)/2,w-H*(1-v.y)/2):0
     }))
     return {error,...environment.stats}
    },view)
    if(mode==='current'){assert(stats&&stats.error<.5);console.log(i,stats)}
    await page.waitForTimeout(350)
    await page.screenshot({path:out+'/'+mode+i+'.png'})
   }
   if(mode==='current'){
    const sample=await page.evaluate(async()=>{
     enterRide(false)
     const start=performance.now()
     for(let i=0;i<25;i++){
      rideTo(375+i*2)
      await new Promise(requestAnimationFrame)
     }
     return {fps:25000/(performance.now()-start),webgl:!!environment,metres,message:banner.innerText}
    })
    console.log(sample)
    assert(sample.webgl&&sample.metres===423&&sample.message.includes('Slow down'))
    await page.screenshot({path:out+'/ride.png'})
    await page.setViewportSize({width:1440,height:900})
    await page.evaluate(()=>{switchView(false);center(at(0),1.6)})
    await page.waitForTimeout(700)
    await page.screenshot({path:out+'/desktop.png'})
    await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await page.waitForFunction(()=>!environment)
    console.log('Context loss returned to Canvas')
   }
   assert.deepEqual(errors,[])
   await page.close()
  }
 }finally{await b.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
