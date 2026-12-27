// Optional visual regression runner. Pass a served site URL, output
// directory, and optionally a served baseline URL. Needs playwright-core.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const [url,out,baseline]=process.argv.slice(2)
const coast=process.env.COAST==='1'
const views=coast?[[-154,58,1.75],[123,-574,2.1],[-192,105,4.3],[465,-826,3.8]]:[[-154,58,1.75],[10,2,3.25],[123,-574,2.1],[935,-1225,3.8],[1241,-867,5.6]]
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
   if(mode==='current'||coast)await page.waitForFunction(()=>!!environment,null,{timeout:90000})
   for(const [i,view] of views.entries()){
    const stats=await page.evaluate(async ([x,y,z])=>{
     center([x,y],z)
     for(let f=0;f<30;f++){await new Promise(requestAnimationFrame);if(!frame)break}
     if(typeof environment==='undefined'||!environment)return null
     const camera=environment.camera,v=camera.position.clone()
     const error=Math.max(...places.map(({p})=>{
      const [u,w]=typeof onGround==="function"?onGround(p):project(p)
      v.set(p[0],environment.height?.(p)??0,p[1]).project(camera)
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
    if(coast)await page.evaluate(async()=>{
     const g=environment
     const ref=g.height([-180,64])
     g.setTerrain(-1);g.setGrain(0)
     repaint();await new Promise(requestAnimationFrame)
     if(!Number.isFinite(g.height([-180,64])))throw Error('Invalid low detail surface')
     g.setTerrain(2);g.setGrain(1)
     if(g.height([-180,64])!==ref)throw Error('Terrain reset failed')
     repaint();await new Promise(requestAnimationFrame)
    })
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
    if(process.env.LIGHTING){
     for(const light of ['day','afternoon','sunset']){
      const state=await page.evaluate(async light=>{
       environment.setLighting(light)
       rideTo(375)
       await new Promise(requestAnimationFrame)
       const b=banner.getBoundingClientRect()
       const visible=banner.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
       return [metres,banner.innerText,!!environment,visible,getComputedStyle(banner).opacity]
      },light)
      console.log(light,state)
      assert(state[0]===375&&state[1].includes('Slow down')&&state[2]&&state[3]&&state[4]==='1')
      await page.screenshot({path:out+'/ride-'+light+'.png'})
     }
     await page.evaluate(()=>environment.setLighting('day'))
    }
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
