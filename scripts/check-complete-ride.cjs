// Virtual 60 Hz animation callbacks exercise the full playback logic.
// Render at checkpoints, so software WebGL can cover the entire trip.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const [url]=process.argv.slice(2)
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?
  ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  for(const gl of [false,true]){
   const errors=[]
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
   page.on('pageerror',err=>errors.push(err.message))
   await page.goto(url+(gl?'':'?renderer=canvas'))
   await page.evaluate(()=>document.querySelector('#skip-intro')?.click())
   if(gl)await page.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:90000})
   await page.evaluate(()=>{
    enterRide(false)
    document.querySelector('[data-action=voice]').click()
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=cb=>cb===advance?0:raf(cb)
   })
   for(const speed of [1,1.5,2]){
    const result=await page.evaluate(async speed=>{
     document.querySelector('[data-action=reset]').click()
     if(rate!==speed)document.querySelector('[data-action=rate]').click()
     if(rate!==speed)throw Error('Playback speed control')
     document.querySelector('[data-action=play]').click()
     const checkpoints=[0,195,390,652,970,1470,1610,2010,total]
     const ids=new Set(),start=lastTime
     let frames=0,delta=0,err=0
     while(playing&&frames<10000){
      const x=cam.x,z=cam.y
      advance(start+(++frames)*1000/60)
      delta=Math.max(delta,Math.hypot(x-cam.x,z-cam.y))
      if(currentId>=0)ids.add(currentId)
      if(metres>=checkpoints[0]){
       checkpoints.shift()
       await new Promise(requestAnimationFrame)
       const pt=at(metres),[u,v]=onGround(pt)
       if(!Number.isFinite(u+v)||u<0||u>W||v<0||v>H)throw Error('GPS offscreen')
       if(environment){
        const c=environment.camera
        const q=c.position.clone().set(pt[0],environment.height(pt),pt[1]).project(c)
        err=Math.max(err,Math.hypot(u-W*(q.x+1)/2,v-H*(1-q.y)/2))
       }
      }
     }
     return {speed,seconds:frames/60,ids:[...ids],delta,err,gl:!!environment,done:metres===total&&!playing&&!checkpoints.length,
      arrived:banner.innerText.includes('Arrived'),alerts:alerts.every(o=>ids.has(o.id))}
    },speed)
    console.log(result)
    assert(result.done&&result.arrived&&result.alerts&&result.gl===gl)
    assert(result.err<.5&&result.delta<1.8&&Math.abs(result.seconds*speed-149)<1)
   }
   assert.deepEqual(errors,[])
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
