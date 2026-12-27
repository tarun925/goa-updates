// Leaf transmission QA cameras. The public map's projection and controls stay unchanged.
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
const [url,out]=process.argv.slice(2)
const views=[
 ['palm',[-186,10,-41],[-193,14,-38],65,'afternoon'],
 ['crown',[-188,12,-39],[-193,14,-38],77,'sunset'],
 ['lane',[1090,2,-148],[1077,6,-127],72,'afternoon'],
]
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({viewport:{width:960,height:640},reducedMotion:'reduce'})
  p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,800)))
  if(process.env.LITE)await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}))
  await p.route('**/environment/renderer.js',async route=>{
   const response=await route.fetch()
   const body=(await response.text()).replace('frustum.setFromProjectionMatrix',`
    if(window.qa){
     const [eye,target,fov]=window.qa
     camera=rideCamera
     if(!environment.setLighting)scene.background=new T.Color(0xcbdce1)
     camera.position.fromArray(eye)
     camera.lookAt(...target)
     camera.fov=fov;camera.near=.12;camera.far=1250;camera.aspect=1.5
     camera.updateProjectionMatrix();camera.updateMatrixWorld()
     camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
     renderer.setPixelRatio(1);renderer.setSize(960,640,false)
    }
    frustum.setFromProjectionMatrix`).replace('renderer.render(scene,camera)','renderer.render(scene,camera);if(window.qa)window.image=canvas.toDataURL()')
   await route.fulfill({response,body})
  })
  await p.goto(url)
  await p.evaluate(()=>document.querySelector('#skip-intro')?.click())
  await p.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:90000})
  for(const [name,...args] of views){
   if(process.env.VIEW && !process.env.VIEW.split(",").includes(name))continue
   const result=await p.evaluate(async args=>{
    window.qa=args
    environment.setLighting(args[3])
    environment.setTranslucency?.(args[4])
    center([args[1][0],args[1][2]],args[0][1]>100?2:7.5)
    for(let i=0;i<14;i++){await new Promise(requestAnimationFrame);if(!frame)break}
    return {stats:environment.stats,plants:environment.plants?.stats,image:window.image}
   },[...args,Number(process.env.TRANSMISSION??NaN)])
   assert(result.image)
   fs.writeFileSync(out+'/'+name+'.png',Buffer.from(result.image.split(',')[1],'base64'))
   console.log(name,args[3],result.stats)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
