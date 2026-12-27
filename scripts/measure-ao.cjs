// Paired mobile-view renders in one session. Use CHROMIUM and SOFTWARE=1 for SwiftShader.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?
  ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  await page.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}))
  await page.goto(process.argv[2])
  await page.evaluate(()=>document.querySelector('#skip-intro')?.click())
  await page.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:120000})
  const result=await page.evaluate(async()=>{
   const gl=document.querySelector('canvas').getContext('webgl2')
   const buf=new Uint8Array(4)
   center([215,-237],6)
   for(let i=0;i<18;i++){await new Promise(requestAnimationFrame);if(!frame)break}
   function sample(x){
    cam.x=x
    const t=performance.now()
    draw()
    // Force completion of GPU work, not just JavaScript command submission.
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)
    return [performance.now()-t,environment.stats.calls,environment.stats.triangles]
   }
   for(const state of [0,1]){environment.setAO(state);sample(215)}
   const samples=[[],[]]
   for(const state of [0,1,1,0]){
    environment.setAO(state)
    sample(214)
    for(const x of [215,217,219,221,223,225])samples[state].push(sample(x))
   }
   return samples
  })
  assert.equal(result[0].length,12)
  for(const [mode,data] of result.entries()){
   const sorted=data.map(d=>d[0]).sort((a,b)=>a-b)
   console.log({mode,medianMs:(sorted[5]+sorted[6])/2,meanMs:sorted.reduce((a,b)=>a+b)/sorted.length,data})
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
