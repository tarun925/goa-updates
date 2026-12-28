'use strict'
const $=q=>document.querySelector(q)
const ico=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+glyphs[n]+'</svg>'
document.querySelectorAll('[data-icon],.logo').forEach(el=>el.innerHTML=ico(el.dataset.icon||'TreePalm'))
glyphs.Headphones='<path d="M3 15v-3a9 9 0 1 1 18 0v3M3 15a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2zM21 15a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2z"/>'
glyphs.Stall='<path d="M4 12v9h16v-9M2 9l3-6h14l3 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0M9 21v-6h6v6M7 9l2-6m3 6V3m5 6-2-6"/>'
const categories={Explore:'Compass',Precautions:'TriangleAlert',Traffic:'Car',Attractions:'Camera',Services:'Hospital',Events:'Headphones',Public:'Trees'}
const places=[]
function add(name,p,icon,cat,text,photo='',m=null){
 const id=places.length, simulated=m!==null
 const color=cat==='Traffic'?'#cc4433':simulated?'#e68a08':cat==='Services'?'#346598':'#005b55'
 places.push({id,name,p,icon,cat,text,photo,m,simulated,color})
}
add('Miramar Beach',xy(73.80736,15.48266),'Camera','Attractions','A broad sandy beach at the mouth of the Mandovi. Look across the water towards the northern bank from the Panaji shoreline.','0% 0%')
add('Kala Academy',kala,'Landmark','Attractions','A performing arts centre on the Campal waterfront. Look towards the river for its low roofline, shaded walkways and open courtyards.','100% 0%')
add('Santa Inez Church',church,'Church','Attractions','The historic church at Santa Inez marks the end of this ride through Panaji. Tap Show on map to explore its illustrated twin towers.','0% 100%')
add('Campal Promenade',xy(73.810153,15.488488),'Waves','Attractions','Follow the waterfront from Miramar towards Campal for views over the Mandovi.','100% 100%')
add('Slow down',at(405),'TriangleAlert','Precautions','A raised section of road on the approach to Campal. The ride slows here and picks up speed after passing it.','',405)
add('Roadworks',at(660),'Construction','Precautions','The ride slows as the road narrows near Campal.','',660)
add('Traffic',at(trafficStart),'Car','Traffic','Orange marks slowing traffic. The ride follows the red stretch at a reduced pace.','',trafficStart)
add('Pedestrian crossing',at(crossing),'TriangleAlert','Precautions','The ride slows near a pedestrian crossing on the approach to Santa Inez.','',crossing)
add('Miramar Park',xy(73.80878,15.482319),'Trees','Attractions','A recreation area near the Miramar circle and beach.')
add('Stella Maris Chapel',xy(73.812065,15.485792),'Church','Attractions','A small chapel in the neighbourhood east of the waterfront.')
add('Jogger’s Park',xy(73.814198,15.484339),'Trees','Attractions','A neighbourhood green space inland from the beach.')
add('Miramar parking',xy(73.80816,15.479558),'CircleParking','Services','Mapped parking area. Availability and fees are unknown.')
add('Trinity Health Care',xy(73.811584,15.484842),'Hospital','Services','A mapped health facility in the pilot area. Hours and available services are unconfirmed.')
add('Campal Clinic',xy(73.815425,15.488521),'Hospital','Services','A mapped clinic near Campal. Hours and available services are unconfirmed.')
add('Unity Pharmacy',xy(73.811522,15.484881),'Pill','Services','A mapped pharmacy. Hours and stock are unconfirmed.')
add('Slow down',at(200),'TriangleAlert','Precautions','The ride slows for a raised section of road beyond Miramar Circle.','',200)
const localities=[['Miramar',at(0)],['Campal',at(1450)],['Santa Inez',at(total)]]
let filter='Explore',touring=false,metres=0,playing=false,voice=true,focusId=-1,visitor=at(0),live=false,watch=null
for(const [name,kind,p] of points){
 if(/Reis Magos|Inspectorate|Miramar|Jogger|Kala Academy|Unity medical|Trinity Health|Campal Clinic/i.test(name)||/[<>"]/.test(name))continue
 const service=['pharmacy','hospital','clinic','police'].includes(kind)
 add(name,p,service?'Hospital':'Trees',service?'Services':'Public','Mapped '+kind.replace('_',' ')+'. Opening hours and availability are unconfirmed.')
 places.at(-1).kind=kind
}
for(const item of activities){
 add(item.name,item.xy,item.kind==='stage'?'Headphones':'Stall','Events','Sample event · '+item.hours+'. '+item.description+' Fictional listing.')
 Object.assign(places.at(-1),{color:'#763d98',kind:'Sample event'})
}
let collapsed=false,browsing=false,refreshTimer
const origin=()=>browsing?[cam.x,cam.y]:visitor
const sheet=$('#sheet'),modal=$('#modal'),gps=$('#gps'),banner=$('#alert')
const fmt=d=>d<995?Math.round(d)+' m':(d/1000).toFixed(1)+' km'
const action=(key,label,icon,cls='')=>'<button data-action="'+key+'" class="'+cls+'" aria-label="'+label+'">'+ico(icon)+'</button>'
const options=(key,label,icon,sub='')=>'<button class="option" data-action="'+key+'">'+ico(icon)+'<span>'+label+'<small>'+sub+'</small></span>'+ico('ChevronRight')+'</button>'
const thumb=o=>o.photo?'<span class="photo" style="--pos:'+o.photo+'"></span>':'<span class="placard" style="--color:'+o.color+'">'+ico(o.icon)+'</span>'
const matches=o=>filter==='Explore'||o.cat===filter
const near=p=>localities.slice().sort((a,b)=>dist(p,a[1])-dist(p,b[1]))[0][0]
const ordered=()=>places.filter(matches).sort((a,b)=>dist(a.p,origin())-dist(b.p,origin()))
const chips=$('#chips')
chips.innerHTML=Object.entries(categories).map(([name,icon])=>'<button data-action="filter-'+name+'">'+ico(icon)+name+'</button>').join('')
$('#pins').innerHTML=places.map(o=>'<button class="pin" aria-label="'+o.name+(o.simulated?' (simulated)':'')+'" data-action="place-'+o.id+'" style="--color:'+o.color+'"><b>'+ico(o.icon)+'</b><span hidden class="tag">'+o.name+'</span></button>').join('')+'<span class="maplabel">Mandovi<br>Estuary</span>'
const pins=[...document.querySelectorAll('.pin')]
function move(el,x,y){el.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)'}
const eventPin=$('#event-pin')
let featured=null
function showActivity(riderY){
 const warning=alertsById[currentId] && !banner.classList.contains('leaving')
 const item=touring && !warning ? (destination?activities.find(o=>dist(at(metres),o.xy)<105):activityAt(metres)) : null
 if(!item){eventPin.hidden=true;featured=null;return}
 if(featured!==item){
  featured=item
  eventPin.className='event-pin '+item.kind
  eventPin.hidden=false
  eventPin.innerHTML='<i>'+ico(item.kind==='stage'?'Headphones':'Stall')+'</i>'+
    '<span><b>'+item.name+'</b><small>'+item.time+' · Sample event</small></span>'+ico('ChevronRight')
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    eventPin.animate([{opacity:0,scale:'.9'},{opacity:1,scale:'1'}],{duration:280,easing:'ease-out'})
 }
 const [x,y]=project(item.xy,cam.three?14:0)
 const width=eventPin.offsetWidth
 const left=clamp(x-width*.71,9,W-width-9)
 eventPin.style.setProperty('--point',clamp(x-left,16,width-16)+'px')
 // Keep the card above the arrow as the venue moves down the screen.
 const height=eventPin.offsetHeight
 const top=Math.max($('#tourHead').getBoundingClientRect().bottom+6,Math.min(y-15,riderY-41)-height)
 eventPin.style.setProperty('--stem',Math.max(0,y-top-height+6)+'px')
 move(eventPin,left,top)
}
function activityDetail(){
 if(!featured)return
 const o=featured, resume=playing
 dialog(o.name,'<div class="small event-meta">'+ico(o.kind==='stage'?'Headphones':'Stall')+
   'Campal · '+o.hours+'<span class="sample">Sample event</span></div><p>'+o.description+'</p>'+
   '<p class="small">Illustrative time and location. This listing is fictional.</p>'+
   '<button class="primary" data-action="'+(resume?'resume':'close')+'">'+ico(resume?'Play':'MapPin')+
   (resume?'Continue ride':'Back to ride')+'</button>')
}
function onGround(p){return project(p,environment?.height(p)??0)}
function markers(){
 const point=touring?at(metres):visitor,[gx,gy]=onGround(point)
 showActivity(gy)
 move(gps,gx-(touring?22:11.5),gy-(touring?22:11.5))
 if(touring){
 const b=project(at(metres+10)),a=project(at(metres-10))
 gps.firstChild.style.transform='rotate('+(Math.atan2(b[1]-a[1],b[0]-a[0])+.785)+'rad)'
 }
 const taken=[[gx,gy]],priority=touring?(currentId>=0?currentId:destination?.id):focusId
 for(const o of [...places].sort((a,b)=>(b.id===priority)-(a.id===priority))){
 const pin=pins[o.id],main=o.id===priority
 const pos=o.id===6&&touring&&metres>=trafficStart&&metres<trafficEnd?at(trafficEnd):o.p
 let [x,y]=onGround(pos)
 if(o.id===1||o.id===2){
  const h=environment?(o.id===1?12:23)*tilt/.878:cam.three?(o.id===1?31:49):0
  ;[x,y]=project(o.p,h);y-=6
 }
 else if(main)y-=22
 pin.hidden=(touring&&o.cat==='Events'&&o!==destination)||(touring&&o.simulated&&!main&&!alerts.some(a=>a.id===o.id&&metres<=a.m))||(!touring&&!matches(o))||x<18||x>W-17||y<45||y>H+42||(!main&&taken.some(([a,b])=>Math.hypot(a-x,b-y+25)<49))
 if(!pin.hidden){move(pin,x-21,y-45);pin.lastChild.hidden=x<62||x>W-62||(!main&&!(browsing&&!touring&&dist(o.p,origin())<90))||(touring&&o.id!==1&&o.id!==2&&o!==destination);taken.push([x,y-25])}
 }
 const label=$('.maplabel'),[lx,ly]=project([-178,-311])
 label.hidden=lx<44||lx>W-54||taken.some(([x,y])=>Math.hypot(x-lx,y-ly)<65)
 move(label,lx-34,ly-14)
}
function layout(){document.documentElement.style.setProperty('--bottom',sheet.offsetHeight+'px')}
function home(){
 clearTimeout(refreshTimer)
 sheet.classList.toggle('compact',collapsed)
 $('#head').hidden=$('#controls').hidden=false
 clearAlert();$('#tourHead').hidden=true
 gps.className='';gps.innerHTML=''
 $('#locality').textContent=near(visitor)+', Panaji'
 for(const el of chips.children){el.classList.toggle('selected',el.textContent===filter);el.setAttribute('aria-pressed',el.textContent===filter)}
 let cards=ordered()
 if(!browsing&&filter==='Explore')cards.sort((a,b)=>Number(!!b.photo)-Number(!!a.photo))
 sheet.innerHTML='<div class="line"><button data-action="fold" aria-expanded="'+!collapsed+'" aria-label="'+(collapsed?'Expand':'Minimize')+' nearby places" class="fold">'+ico('ChevronDown')+'<span>'+(filter==='Explore'?(browsing?'In this area':'Around you'):filter)+'</span></button><button class="primary tourbutton" data-action="tour">'+ico('Play')+'Preview ride</button></div><div class="scroll">'+cards.map(o=>'<button class="place" data-action="place-'+o.id+'">'+thumb(o)+'<b>'+o.name+'</b><span class="meta">'+ico('MapPin')+fmt(dist(o.p,visitor))+(o.kind?' · '+o.kind:'')+'</span></button>').join('')+'</div><button class="disclaimer" data-action="info">'+ico('Info')+(live?'Device location':'Panaji')+' · Simulated alerts &amp; events</button>'
 layout();repaint()
}
function center(p,z=1){cam.x=p[0];cam.y=p[1];cam.zoom=z;repaint()}
function dialog(title,html){
 pause()
 $('#inside').innerHTML='<div class="line"><h2>'+title+'</h2>'+action('close','Close','X','close')+'</div>'+html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function detail(id){
 const o=places[id]
 dialog(o.name,'<div class="small">'+ico(o.icon)+o.cat+' · '+fmt(dist(touring?at(metres):visitor,o.p))+' away '+(o.simulated?'<span class="sample">Simulated</span>':'')+'</div>'+(o.photo?thumb(o):'')+'<p>'+o.text+'</p><div class="small">'+(o.simulated||o.cat==='Events'?'Illustrative location · No live feed':'OpenStreetMap area · Approximate location'+(o.photo?' · Illustrative image':''))+'</div><div class="buttons"><button class="primary" data-action="'+(touring?'close':'show-'+id)+'">'+ico('MapPin')+(touring?'Back to ride':'Show on map')+'</button>'+(touring?'':'<button class="primary" data-action="directions-'+id+'">Get directions</button>')+'</div>')
}
let noteTimer
function notice(text){
 const box=$('#notice');box.textContent=text;box.hidden=false
 clearTimeout(noteTimer);noteTimer=setTimeout(()=>box.hidden=true,3600)
}
function stopGPS(){
 if(watch!==null)navigator.geolocation.clearWatch(watch)
 watch=null;live=false
}
function useGPS(){
 if(!navigator.geolocation)return notice('GPS unavailable. Choose an area.')
 stopGPS();browsing=false;home();notice('Looking for your position…')
 watch=navigator.geolocation.watchPosition(({coords})=>{
 const p=xy(coords.longitude,coords.latitude)
 if(!route.some((q,i)=>dist(q,p)<560)){stopGPS();home();return notice('Outside the Panaji pilot. Choose an area to explore.')}
 if(!live)notice('Using device location. Alerts remain simulated.')
 live=true;visitor=p;if(!browsing){focusId=-1;center(p);home()}else repaint()
 },()=>{stopGPS();browsing=false;home();notice('Location unavailable. Choose an area instead.')},{enableHighAccuracy:true,timeout:12000,maximumAge:5000})
}
let lastTime,holdUntil=0,rideFrame,currentId=-1,saved,spoken=''
let rate=1
let alerts=places.filter(o=>o.simulated).sort((a,b)=>a.m-b.m)

function follow(p){
 const academy=destination?0:zone(metres,1580,1660,185,128)
 const arrival=ease((metres-total+140)/140)
 // Symmetric route-space smoothing avoids lag after pause, scrub or speed changes.
 const cameraPoint=m=>{
  const a=at(m-6),b=at(m),c=at(m+6)
  return b.map((v,i)=>(a[i]+4*v+c[i])/6)
 }
 const ahead=cameraPoint(metres+25)
 if(metres>6&&metres<total-6)p=cameraPoint(metres)
 const x=p[0]+(ahead[0]-p[0])*.42-25*academy+14*arrival
 const y=p[1]+(ahead[1]-p[1])*.42-29*academy+6*arrival
 center([x,y],cam.three?1.75+.52*academy+1.08*arrival:1.2)
}
function pause(){
 playing=false;cancelAnimationFrame(rideFrame)
 holdUntil=0;lastChime=-1
 guidance.stop()
 if(touring){playIcon();repaint()}
}
function playIcon(){
 const play=$('.play')
 if(!play)return
 const mode=playing?'pause':metres>=total?'replay':'play'
 if(play.dataset.mode===mode)return
 play.dataset.mode=mode
 play.innerHTML=ico(playing?'Pause':metres>=total?'RotateCcw':'Play')
 play.setAttribute('aria-label',playing?'Pause':metres>=total?'Replay':'Play')
}
function rideTo(m,opening=false){
 metres=clamp(m,0,total)
 const p=at(metres)
 follow(p)
 $('#range').value=metres
 const remain=fmt(total-metres)+' left',area=near(p)+' · Panaji'
 if($('#remain').textContent!==remain)$('#remain').textContent=remain
 if($('#area').textContent!==area)$('#area').textContent=area
 if(!opening)updateBanner()
 if(metres>=total){playing=false;cancelAnimationFrame(rideFrame)}
 playIcon()
}
function advance(t){
 if(!playing)return
 if(holdUntil){
  if(voice && t<holdUntil){rideFrame=requestAnimationFrame(advance);return}
  holdUntil=0;lastTime=t;updateBanner()
 }
 if(t-lastTime<16){rideFrame=requestAnimationFrame(advance);return}
 const dt=clamp(t-lastTime,0,220)*rate/1000
 lastTime=t
 rideTo(metres+dt*speedAt(metres+dt*speedAt(metres)*.5))
 if(playing)rideFrame=requestAnimationFrame(advance)
}
function play(){
 if(voice)guidance.unlock()
 if(metres>=total){spoken='';clearAlert();rideTo(0,true)}
 playing=true
 lastTime=performance.now()
 // The first raised road is already 200 m away at the start. Keep
 // the rider stationary for its cue so no warning distance is lost.
 if(metres===0 && alerts[0]?.m<=200 && banner.hidden && guidance.ring())holdUntil=lastTime+1000
 else updateBanner()
 playIcon()
 rideFrame=requestAnimationFrame(advance)
}
function enterRide(auto){
 clearTimeout(refreshTimer);sheet.classList.remove("compact");saved={...cam};touring=true;spoken='';voice=true
 if(live)stopGPS()
 $('#head').hidden=$('#controls').hidden=true
 $('#tourHead').hidden=false
 $('#tourHead').innerHTML=ico('Route')+'<span>Miramar → Santa Inez<small id="area"></small></span>'+action('exit','Exit ride','X','circle')
 gps.className='moving';gps.innerHTML=ico('Navigation')
 sheet.innerHTML='<div class="line"><b>Miramar</b><b>Santa Inez</b></div><input id="range" type="range" min="0" max="'+total+'" step="any" aria-label="Distance along ride in metres"><div class="bar">'+action('reset','Restart','RotateCcw')+action('play','Play','Play','play')+'<span id="remaining"><b id="remain"></b><small>Swipe map to travel</small></span><button class="rate" aria-label="Change playback speed" data-action="rate">'+rate+'×</button>'+action('voice','Voice alerts',voice?'Volume2':'VolumeX','audio')+'</div><button class="disclaimer" data-action="info">'+ico('Info')+'Simulated alerts &amp; events</button>'
 $('.audio').setAttribute('aria-pressed',voice)
 $('#range').oninput=e=>{pause();spoken='';rideTo(+e.target.value)}
 if(destination){
  $('#tourHead span').firstChild.textContent=destination.name
  sheet.querySelector('.line').firstChild.textContent=near(visitor)
  sheet.querySelector('.line').lastChild.textContent=destination.name
 }
 layout();rideTo(0,auto);if(auto)play()
}
function choose(n){
 stopGPS();browsing=false;visitor=localities[n][1];focusId=-1;filter='Explore';chips.scrollLeft=0
 center(visitor);home()
}
function search(q=''){
 const results=orderedAll().filter(o=>(o.name+' '+(o.kind||'')+' '+near(o.p)+' '+o.cat).toLowerCase().includes(q.trim().toLowerCase()))
 $('#results').innerHTML=results.map(o=>options('place-'+o.id,o.name,o.icon,near(o.p)+' · '+fmt(dist(visitor,o.p))+(o.simulated?' · Simulation':''))).join('')||'<p>No matches in this pilot. Try Miramar or Campal.</p>'
}
function orderedAll(){return places.slice().sort((a,b)=>dist(a.p,visitor)-dist(b.p,visitor))}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b){if(e.target===modal&&e.clientY<modal.getBoundingClientRect().top)modal.close();return}
 const [key,arg]=b.dataset.action.split('-')
 switch(key){
 case 'directions':return review(+arg)
 case 'place':return detail(+arg)
 case 'event':return activityDetail()
 case 'alert':if(currentId>=0)detail(currentId);return
 case 'info':return dialog('About this pilot','<p class="small">Miramar · Campal · Santa Inez</p><p><b>Mapped</b> · Streets, shoreline and trees use OpenStreetMap. Building outlines combine OpenStreetMap and Microsoft satellite detections. Distances on cards are straight-line estimates.</p><p><b>Illustrated</b> · Heights use mapped floor counts, Google Open Buildings 2023 estimates or approximate defaults. Trees, roof details, landmarks and photos are illustrative.</p><p><b>Simulated</b> · The ride, road alerts and two Campal events are fictional examples. No live road or government feed is connected. Do not use for navigation.</p><p>Optional GPS stays on this device. Starting a ride stops GPS.</p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a><p class="small"><a href="https://github.com/microsoft/GlobalMLBuildingFootprints" target="_blank" rel="noopener">Microsoft building footprints</a> (<a href="microsoft-LICENSE.txt" target="_blank" rel="noopener">CDLA</a>) · <a href="https://sites.research.google/gr/open-buildings/temporal/" target="_blank" rel="noopener">Google Open Buildings Temporal</a> · Modified Copernicus Sentinel data (2023)</p>')
 case 'locations':case 'locate':return dialog('Your location',options('gps','Use my location','LocateFixed','GPS within the pilot area')+localities.map(([name],i)=>options('local-'+i,name,'MapPin','Panaji')).join(''))
 case 'search':dialog('Search the map','<input id="query" type="search" placeholder="Places, alerts or services" aria-label="Search places"><div id="results"></div>');search();$('#query').oninput=e=>search(e.target.value);$('#query').focus();return
 case 'layers':return dialog('Map layers',options('regional','Explore North Goa in 3D','Layers','15 km diameter · mapped area')+'<div class="buttons">'+['3D','2D'].map((n,i)=>'<button data-action="view-'+n+'" class="pill '+(cam.three===!i?'active':'')+'">'+n+' view</button>').join('')+'</div>'+Object.entries(categories).map(([name,icon])=>options('filter-'+name,name,icon,filter===name?'Selected':'')).join(''))
 }
 modal.close()
 switch(key){
 case 'regional':
 if(document.querySelector('.regional'))break
 pause();stopGPS();home();document.querySelector('#app').classList.add('regional-active')
 import('./solarplot/view.js').then(m=>m.openRegional(document.querySelector('#app'),()=>{document.querySelector('#app').classList.remove('regional-active');repaint()})).catch(e=>{document.querySelector('#app').classList.remove('regional-active');console.error(e);repaint()})
 break
 case 'fold':collapsed=!collapsed;home();break
 case 'start':beginTrip();break
 case 'local':choose(+arg);break
 case 'gps':useGPS();break
 case 'show':collapsed=true;browsing=true;filter='Explore';chips.scrollLeft=0;focusId=+arg;center(places[focusId].p,[1,2].includes(focusId)?3.1:1.85);home();break
 case 'view':switchView(arg==='3D');break
 case 'filter':
 filter=arg;focusId=-1;collapsed=false;browsing=false;home()
 if(filter==='Explore')center(visitor)
 else {const o=ordered()[0];focusId=o.id;center(o.p,filter==='Traffic'?.76:1)}
 chips.querySelector('.selected').scrollIntoView({block:'nearest',inline:'nearest'});break
 case 'plus':case 'minus':cam.zoom=clamp(cam.zoom*(key==='plus'?1.3:1/1.3),.55,7.5);repaint();break
 case 'resume':play();break
 case 'tour':enterRide(true);break
 case 'exit':pause();touring=false;restoreTrip();cam=saved;home();break
 case 'play':playing?pause():play();break
 case 'reset':pause();spoken='';clearAlert();rideTo(0,true);break
 case 'rate':
 rate=rate===1?1.5:rate===1.5?2:1
 b.textContent=rate+'×';break
 case 'voice':
 voice=!voice;b.innerHTML=ico(voice?'Volume2':'VolumeX');b.setAttribute('aria-pressed',voice)
 if(voice){
  guidance.unlock()
  const item=alerts.find(o=>o.id===currentId)
  if(item?.simulated && item.m>metres){
    spoken=currentId;guidance.speak(alertsById[currentId][0])
  }else guidance.speak('enabled')
 }else {guidance.stop();lastChime=-1}
 break
 }
})
const fingers=new Map()
let pinchRatio=0
// Invert the same tilted, parallel projection as map.js. Use the live
// zoom for each pointer event, even when two fingers move in one frame.
function moveMap(from,to,zoom){
 const before=mapScale(cam.zoom),after=mapScale(zoom)
 const dx=from[0]/before-to[0]/after,dy=(from[1]/before-to[1]/after)/cosT
 cam.x=clamp(cam.x+dx*c-dy*s,-380,1620)
 cam.y=clamp(cam.y+dx*s+dy*c,-1480,580)
 cam.zoom=zoom
 browsing=true;focusId=-1
 clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(!touring)home()},140)
 repaint()
}
function localPoint(e){
 const rect=canvas.getBoundingClientRect()
 return [e.clientX-rect.left-X,e.clientY-rect.top-Y]
}
function midpoint(a,b){return [(a[0]+b[0])/2,(a[1]+b[1])/2]}
canvas.onpointerdown=e=>{
 if(fingers.size>=2)return
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,localPoint(e))
 // Anchor scale to the initial finger span. At either zoom limit, moving
 // both fingers together must not leave a residual zoom after clamping.
 if(fingers.size===2)pinchRatio=cam.zoom/Math.max(1,dist(...fingers.values()))
 if(touring){pause();spoken=''}
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId)
canvas.onpointermove=e=>{
 const prev=fingers.get(e.pointerId);if(!prev)return
 const next=localPoint(e)
 fingers.set(e.pointerId,next)
 if(touring){rideTo(metres-(next[1]-prev[1])*2.8);return}
 if(fingers.size===1){moveMap(prev,next,cam.zoom);return}
 const [a,b]=fingers.values(),other=a===next?b:a
 const zoom=clamp(pinchRatio*dist(next,other),.55,7.5)
 moveMap(midpoint(prev,other),midpoint(next,other),zoom)
}
$('#map').addEventListener('wheel',e=>{
 e.preventDefault()
 if(!touring){
  // Keep the home screen's scroll-to-ride shortcut. Scrolling an explored
  // or zoomed map should never start a ride and reset the camera.
  if(e.ctrlKey||e.metaKey){
   const anchor=localPoint(e)
   moveMap(anchor,anchor,clamp(cam.zoom*Math.exp(-e.deltaY*.01),.55,7.5))
   return
  }
  if(browsing||cam.zoom!==1||e.deltaX){
   const unit=e.deltaMode===1?16:e.deltaMode===2?H:1
   moveMap([0,0],[-e.deltaX*unit,-e.deltaY*unit],cam.zoom)
   return
  }
  if(e.deltaY<=0)return
  enterRide(false)
 }
 pause();spoken='';rideTo(metres+clamp(e.deltaY,-100,100))
},{passive:false})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('resize',()=>{size();layout();repaint()})
size();home()
window.goaMapReady()
new ResizeObserver(layout).observe(sheet)

// Keep the original canvas above WebGL as the transparent route and pointer layer.
if(new URLSearchParams(location.search).get('renderer')!=='canvas'){
 import('./environment/renderer.js').then(m=>m.create(canvas,
  {region,water,route,models,cars,objects,sprites,activities},useCanvas))
  .then(view=>{environment=view;repaint()}).catch(useCanvas)
}
