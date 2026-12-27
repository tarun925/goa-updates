// Material QA cameras. The public map's projection and controls stay unchanged.
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
const [url,out]=process.argv.slice(2)
const probe=!!process.env.PROBE
const views=probe?[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
 .map((d,i)=>[String(i),[215,4,-237],[215+d[0],4+d[1],-237+d[2]],90]):[
 ['roof',[222,15,-238],[214,9,-246],53],
 ['facade',[219,4,-235],[211,4,-245],58],
 ['road',[219,3,-236],[216,0,-230],59],
 ['coast',[-164,8,60],[-204,0,53],61],
 ['academy',[910,5,-1174],[916,5,-1188],62],
 ['bark',[-84,5,-38],[-86,5,-42],62]
]
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({viewport:{width:960,height:640},reducedMotion:'reduce'})
  p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,800)))
  if(process.env.RAW)await p.route('**/environment/materials.js',async route=>{
   const response=await route.fetch()
   await route.fulfill({response,body:(await response.text()).replace("renderer.extensions.has('WEBGL_compressed_texture_s3tc')",'false')})
  })
  await p.route('**/environment/renderer.js',async route=>{
   const response=await route.fetch()
   const body=(await response.text()).replace('frustum.setFromProjectionMatrix',`
    if(window.qa){
     const [eye,target,fov]=window.qa
     camera=rideCamera
     camera.position.fromArray(eye)
     if(${probe})camera.up.set(...(target[1]===4?[0,-1,0]:[0,0,target[1]>4?1:-1]))
     camera.lookAt(...target)
     camera.fov=fov;camera.near=.12;camera.far=1250;camera.aspect=${probe?1:1.5}
     camera.updateProjectionMatrix();camera.updateMatrixWorld()
     scene.background=new T.Color(0xcbdce1)
     renderer.setPixelRatio(1);renderer.setSize(${probe?192:960},${probe?192:640},false)
    }
    frustum.setFromProjectionMatrix`).replace('renderer.render(scene,camera)','renderer.render(scene,camera);if(window.qa)window.image=canvas.toDataURL()')
   await route.fulfill({response,body})
  })
  await p.goto(url)
  await p.evaluate(()=>document.querySelector('#skip-intro')?.click())
  await p.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:90000})
  const compressed=await p.evaluate(()=>environment.compressed)
  console.log('Native BC3',compressed)
  if(process.env.RAW)assert.equal(compressed,false)
  for(const [name,...args] of views){
   const result=await p.evaluate(async args=>{
    window.qa=args
    center([args[1][0],args[1][2]],args[0][1]>100?2:7.5)
    for(let i=0;i<14;i++){await new Promise(requestAnimationFrame);if(!frame)break}
    return {stats:environment.stats,plants:environment.plants?.stats,image:window.image}
   },args)
   assert(result.image)
   fs.writeFileSync(out+'/'+name+'.png',Buffer.from(result.image.split(',')[1],'base64'))
   console.log(name,result.stats,result.plants)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
