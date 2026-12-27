// Real-time Chromium compositor capture. Frame timestamps include GPU stalls.
// Pass a local URL and empty output folder. Needs playwright-core and ffmpeg.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const [url,out]=process.argv.slice(2)
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas']:[]})
 try{
  fs.mkdirSync(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  page.on('pageerror',console.error)
  await page.goto(url)
  await page.evaluate(()=>document.querySelector('#skip-intro')?.click())
  await page.waitForFunction(()=>!!environment?.stats.frame,null,{timeout:90000})
  await page.evaluate(()=>{enterRide(false);voice=false;rideTo(340)})
  await page.waitForTimeout(3000)
  const session=await page.context().newCDPSession(page),frames=[]
  session.on('Page.screencastFrame',({metadata,data,sessionId})=>{
   session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
   frames.push([metadata.timestamp,data])
  })
  await session.send('Page.startScreencast',{format:'jpeg',quality:93,everyNthFrame:1})
  const stats=await page.evaluate(async()=>{
   play()
   const start=performance.now(),first=environment.stats.frame
   while(performance.now()-start<12500)await new Promise(requestAnimationFrame)
   const elapsed=(performance.now()-start)/1000,count=environment.stats.frame-first
   pause()
   return {elapsed,count,fps:count/elapsed,metres}
  })
  await session.send('Page.stopScreencast')
  console.log(stats,'compositor samples',frames.length)
  assert(frames.length>=2&&stats.metres>340)
  const list=frames.map(([t,data],i)=>{
   fs.writeFileSync(out+'/'+i+'.jpg',Buffer.from(data,'base64'))
   return 'file '+i+'.jpg\nduration '+(frames[i+1]?frames[i+1][0]-t:.2)
  })
  fs.writeFileSync(out+'/frames.txt',list.join('\n')+'\nfile '+(frames.length-1)+'.jpg\n')
  execFileSync('ffmpeg',['-v','error','-y','-f','concat','-i','frames.txt','-vf','fps=25','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-movflags','+faststart','Goa-Live-Stage-12.mp4'],{cwd:out})
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
