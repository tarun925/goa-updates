// Contact shading QA cameras. The public map's projection and controls stay unchanged.
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
const [url,out]=process.argv.slice(2)
const views=[
 ['passage',[387.3,2.6,-321],[386,3.7,-353],68,'afternoon'],
 ['balcony',[215,2.4,-238],[211,3.1,-245],61,'afternoon'],
 ['kerb',[214,1.35,-242.6],[213.166,0,-243.457],57,'day'],
 ['palm',[-84,2.9,-38],[-86,0,-42],65,'day'],
 ['vehicle',[0,0,0],[0,0,0],56,'day'],
 ['roof',[222,15,-238],[214,9,-246],53,'day'],
 ['lamp',[829,1.5,-1223],[825.1,.6,-1224.8],62,'day']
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
  if(await p.evaluate(()=>!!environment.setAO)){
   await p.evaluate(async()=>{
    const {occlusion}=await import('./environment/occlusion.js')
    for(const lite of [false,true]){
     const a=occlusion(lite)
     const shader={uniforms:{},fragmentShader:''}
     a.bind(shader,false)
     const image=shader.uniforms.contacts.value.image
     const pixel=(x,z)=>image.getContext('2d').getImageData(
      (x-shader.uniforms.contactOrigin.value.x+64)*image.width/128,
      (z+64)*image.height/128,1,1).data[0]
     // Synthetic bench, a pole and a kerb on a cache cut. Never added to the city.
     a.prepare({houses:[],lamps:[[12,0]],signals:[],benches:[[[4,1],[6,1],[6,1.5],[4,1.5]]]},
      [[4,[[0,600],[200,600],[200,1000],[0,1000]]]],[])
     a.set(2);a.update({x:7,y:0})
     const sample=[pixel(12,0),pixel(5,1),pixel(2,8),pixel(0,8)]
     if(a.level.value!==1||sample.slice(0,3).some(v=>v<10)||sample[3]>0)throw Error('Footprint or seam mismatch')
     a.update({x:9,y:0})
     if(sample.join()!==[pixel(12,0),pixel(5,1),pixel(2,8),pixel(0,8)].join())throw Error('Mask moved')
     a.set(-1);if(a.level.value!==0)throw Error('AO clamp')
     a.dispose()
    }
   })
  }
  for(const [name,...args] of views){
   const result=await p.evaluate(async args=>{
    if(!args[0][1]){
     const c=cars.filter(o=>o.opacity>.6).sort((a,b)=>dist(a.xy,[216,-236])-dist(b.xy,[216,-236]))[0]
     const [x,z]=c.xy,cs=Math.cos(c.angle),sn=Math.sin(c.angle)
     args[0]=[x+4*cs-4*sn,1.4,z+4*sn+4*cs];args[1]=[x,.56,z]
    }
    window.qa=args
    environment.setLighting(args[3])
    environment.setAO?.(args[4])
    center([args[1][0],args[1][2]],args[0][1]>100?2:7.5)
    for(let i=0;i<14;i++){await new Promise(requestAnimationFrame);if(!frame)break}
    return {stats:environment.stats,plants:environment.plants?.stats,image:window.image}
   },[...args,Number(process.env.AO??1)])
   assert(result.image)
   fs.writeFileSync(out+'/'+name+'.png',Buffer.from(result.image.split(',')[1],'base64'))
   console.log(name,args[3],result.stats)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
