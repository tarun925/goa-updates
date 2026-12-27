// Water QA cameras. The public map's projection and controls stay unchanged.
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
const [url,out]=process.argv.slice(2)
const views=[
 ['overhead',[-208,370,8],[-208,0,8],55,'day'],
 ['navigation',[-201,46,82],[-213,0,26],63,'day'],
 ['oblique',[-226,4,50],[-218,1,-64],66,'afternoon'],
 ['mandovi',[375,12,-861],[481,2,-876],64,'day']
]
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({viewport:{width:960,height:640},reducedMotion:'reduce'})
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>console.log(m.text().slice(0,800)))
  if(process.env.LITE)await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}))
  await p.route('**/environment/renderer.js',async route=>{
   const response=await route.fetch()
   const body=(await response.text()).replace('ocean.update(camera,clock,scale)','ocean.update(camera,window.sampleTime||0,scale)').replace('frustum.setFromProjectionMatrix',`
    if(window.qa){
     const [eye,target,fov]=window.qa
     camera=eye[1]>300?mapCamera:rideCamera
     if(camera===mapCamera){
      camera.left=-285;camera.right=285;camera.top=190;camera.bottom=-190
      camera.up.set(0,0,-1)
     }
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
   const times=process.env.MOTION?[0,.05,1.4]:[Number(process.env.TIME??0)]
   for(const time of times){
    const result=await p.evaluate(async args=>{
     window.qa=args;window.sampleTime=args[6]
     environment.setLighting(args[3])
     environment.setWater?.(args[4]);environment.setReflections?.(args[5])
     center([args[1][0],args[1][2]],args[0][1]>100?2:7.5)
     for(let i=0;i<14;i++){await new Promise(requestAnimationFrame);if(!frame)break}
     return {stats:environment.stats,plants:environment.plants?.stats,image:window.image}
    },[...args,Number(process.env.WATER??1),Number(process.env.PLANAR??1),time])
    assert(result.image&&result.stats.frame);assert.deepEqual(errors,[])
    fs.writeFileSync(out+'/'+name+(time?'-'+time:'')+'.png',Buffer.from(result.image.split(',')[1],'base64'))
    console.log(name,args[3],time,result.stats)
   }
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
