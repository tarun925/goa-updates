// Same setup as check-webgl.cjs. Pass the URL of a served dist directory.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const [url,out]=process.argv.slice(2)
const levels=[7.5,7.5/1.3,7.5/1.3**2,7.5/1.3**3,1,.55]
const close=(a,b)=>assert(Math.abs(a-b)<.01,`${a} differs from ${b}`)
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
  args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  for(const webgl of [true,false]){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.goto(url+(webgl?'':'?renderer=canvas'))
   await page.evaluate(()=>document.querySelector('#skip-intro')?.click())
   if(webgl)await page.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:90000})
   const sample=()=>page.evaluate(async()=>{
    for(let i=0;i<8;i++){await new Promise(requestAnimationFrame);if(!frame)break}
    // Sample a carriageway cross-section and points along the lane marking.
    const points=[[215,-237],[217.72,-234.64],[212.28,-239.36],[212.7,-234.3],[224.8,-248.3]]
    let error=0
    const xy=points.map(p=>{
     const [x,y]=project(p)
     if(environment){
      const camera=environment.camera,v=camera.position.clone().set(p[0],0,p[1]).project(camera)
      error=Math.max(error,Math.hypot(x-W*(1+v.x)/2,y-H*(1-v.y)/2))
     }
     return [x,y]
    })
    return {xy,error,width:dist(xy[1],xy[2]),zoom:cam.zoom,touring,gl:!!environment}
   })
   const screenshot=async name=>{
    if(!out||!webgl)return
    fs.mkdirSync(out,{recursive:true})
    await page.screenshot({path:out+'/'+name+'.png'})
   }
   for(const [i,z] of levels.entries()){
    await page.evaluate(z=>center([215,-237],z),z)
    const start=await sample()
    if(i===0||i===5)await screenshot(i+'-start')
    await page.mouse.move(166,311);await page.mouse.down()
    await page.mouse.move(195,439,{steps:2});await page.mouse.up()
    const end=await sample()
    assert.equal(start.gl,webgl);assert.equal(end.gl,webgl)
    close(start.error,0);close(end.error,0);close(end.width,start.width)
    for(const [j,[x,y]] of start.xy.entries()){
     close(end.xy[j][0],x+29);close(end.xy[j][1],y+128)
    }
    if(i===0||i===5)await screenshot(i+'-end')
    console.log(webgl?'WebGL':'Canvas',z.toFixed(3),start.width.toFixed(4),end.width.toFixed(4))
   }
   // The zoom centre must follow both fingers, even off the optical axis.
   await page.evaluate(()=>center([215,-237],3))
   const start=await sample()
   const client=await page.context().newCDPSession(page)
   const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
   await touch('touchStart',[{x:92,y:290,id:1},{x:192,y:290,id:2}])
   await touch('touchMove',[{x:77,y:312,id:1},{x:227,y:312,id:2}])
   await touch('touchEnd',[])
   const pinched=await sample()
   close(pinched.zoom,4.5)
   close(pinched.xy[0][0],152+1.5*(start.xy[0][0]-142))
   close(pinched.xy[0][1],312+1.5*(start.xy[0][1]-290))
   await page.mouse.move(155,310)
   await page.mouse.wheel(0,44)
   await page.waitForTimeout(200)
   const scrolled=await sample()
   assert(!scrolled.touring);close(scrolled.zoom,pinched.zoom)
   close(scrolled.xy[0][1],pinched.xy[0][1]-44)
   await page.evaluate(()=>enterRide(false))
   const riding=await sample()
   assert(riding.touring);close(riding.error,0)
   if(webgl)assert(await page.evaluate(()=>environment.camera.isPerspectiveCamera))
   await page.evaluate(()=>document.querySelector('[data-action=exit]').click())
   const restored=await sample()
   assert(!restored.touring);close(restored.zoom,scrolled.zoom)
   close(restored.xy[0][1],scrolled.xy[0][1])
   await page.evaluate(()=>center([215,-237],7.5))
   const top=await sample()
   await touch('touchStart',[{x:92,y:290,id:1},{x:192,y:290,id:2}])
   await touch('touchMove',[{x:68,y:310,id:1},{x:168,y:310,id:2}])
   await touch('touchEnd',[])
   const shifted=await sample()
   close(shifted.zoom,7.5)
   close(shifted.xy[0][0],top.xy[0][0]-24)
   close(shifted.xy[0][1],top.xy[0][1]+20)
   assert.deepEqual(errors,[])
   console.log('Pinch, wheel, ride camera and exit passed')
   await page.close()
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
