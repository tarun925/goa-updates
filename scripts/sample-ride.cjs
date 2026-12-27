// Fixed 100 ms simulation steps on a software GPU. Output playback is 10 FPS.
// This is a separate visualization, never a real-time throughput measurement.
const {chromium}=require('playwright-core'),fs=require('node:fs')
const {execFileSync}=require('node:child_process')
const [url,out]=process.argv.slice(2)
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  fs.mkdirSync(out,{recursive:true})
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  await p.goto(url)
  await p.evaluate(()=>document.querySelector('#skip-intro')?.click())
  await p.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:90000})
  await p.evaluate(()=>{
   const drawFrame=environment.draw
   environment.draw=args=>drawFrame({...args,clock:window.tick||0,still:false})
   enterRide(false);voice=false;play();cancelAnimationFrame(rideFrame)
   rideTo(336)
  })
  for(let i=0;i<60;i++){
   await p.evaluate(async i=>{
    window.tick=i/10
    rideTo(metres+.1*speedAt(metres+.05*speedAt(metres)))
    await new Promise(requestAnimationFrame)
    if(!environment)throw Error('WebGL lost')
   },i)
   await p.screenshot({path:out+'/'+i+'.png',timeout:90000})
  }
  execFileSync('ffmpeg',['-v','error','-y','-framerate','10','-i','%d.png','-pix_fmt','yuv420p','-c:v','libx264','-crf','17','-movflags','+faststart','Goa-Live-Motion.mp4'],{cwd:out})
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
