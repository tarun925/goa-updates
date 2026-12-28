const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',permissions:['geolocation'],geolocation:{latitude:15.4909,longitude:73.8278}});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('console',m.text())});
 await page.goto(process.argv[2]||'http://127.0.0.1:8777/?renderer=canvas');await page.locator('#skip-intro').click();await page.locator('[data-action="layers"]').click();await page.locator('[data-action="regional"]').click();
 await page.getByText('Regional overview · Zoom in for buildings').waitFor({timeout:60000});await page.screenshot({path:'/tmp/goa-overview.png'});
 await page.locator('[data-r="panaji"]').click();await page.waitForFunction(()=>/Detailed geometry · [1-9]/.test(document.querySelector('.regional-status').textContent),null,{timeout:60000});
 console.log(await page.locator('.regional-status').textContent());await page.screenshot({path:'/tmp/goa-detail.png'});
 await page.locator('[data-r="tilt"]').click();await assert.equal(await page.locator('[data-r="tilt"]').textContent(),'2D');
 await page.locator('[data-r="gps"]').click();await page.getByText(/Device GPS ·/).waitFor({timeout:30000});await page.waitForFunction(()=>!document.querySelector('.regional-dot').hidden);await page.locator('[data-r="gps"]').click();await page.locator('.regional-back').click();await assert.equal(await page.locator('.regional').count(),0);await page.locator('[data-action="tour"]').waitFor();assert.deepEqual(errors,[]);console.log('Regional overview, detail tiles, 2D mode, GPS and return passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
