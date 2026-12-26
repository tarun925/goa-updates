'use strict'
const $=q=>document.querySelector(q)
const ico=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+glyphs[n]+'</svg>'
document.querySelectorAll('[data-icon],.logo').forEach(el=>el.innerHTML=ico(el.dataset.icon||'TreePalm'))
const categories={Explore:'Compass',Precautions:'TriangleAlert',Traffic:'Car',Attractions:'Camera',Services:'Hospital'}
const places=[]
function add(name,p,icon,cat,text,photo='',m=null){
 const id=places.length, demo=m!==null
 const color=cat==='Traffic'?'#cc4433':demo?'#e68a08':cat==='Services'?'#346598':'#005b55'
 places.push({id,name,p,icon,cat,text,photo,m,demo,color})
}
add('Miramar Beach',xy(73.80736,15.48266),'Camera','Attractions','A broad sandy beach at the mouth of the Mandovi. Look across the water towards the northern bank from the Panaji shoreline.','0% 0%')
add('Kala Academy',kala,'Landmark','Attractions','A performing arts centre on the Campal waterfront. The demo route loops through the approach to the academy.','100% 0%')
add('Santa Inez Church',church,'Church','Attractions','The historic church at Santa Inez marks the end of this ride through Panaji. Tap Show on map to explore its illustrated twin towers.','0% 100%')
add('Campal Promenade',xy(73.810153,15.488488),'Waves','Attractions','Follow the waterfront from Miramar towards Campal for views over the Mandovi.','100% 100%')
add('Speed breaker',at(405),'TriangleAlert','Precautions','This shows how a 200 m warning would count down as a visitor approaches a speed breaker. The location is simulated.','',405)
add('Roadworks',at(660),'Construction','Precautions','An example of a lane restriction near Campal. No current construction has been confirmed here.','',660)
add('Slow traffic',at(960),'Car','Traffic','The orange and red segments illustrate a build-up of traffic along the route. Conditions are simulated.','',960)
add('Pedestrian crossing',at(2100),'TriangleAlert','Precautions','An example pedestrian alert on the approach to Santa Inez. The crossing location is simulated.','',2100)
add('Miramar Park',xy(73.80878,15.482319),'Trees','Attractions','A recreation area near the Miramar circle and beach.')
add('Stella Maris Chapel',xy(73.812065,15.485792),'Church','Attractions','A small chapel in the neighbourhood east of the waterfront.')
add('Jogger’s Park',xy(73.814198,15.484339),'Trees','Attractions','A neighbourhood green space inland from the beach.')
add('Miramar parking',xy(73.80816,15.479558),'CircleParking','Services','Mapped parking area. Availability and fees are unknown.')
add('Trinity Health Care',xy(73.811584,15.484842),'Hospital','Services','A mapped health facility in the pilot area. Hours and available services are unconfirmed.')
add('Campal Clinic',xy(73.815425,15.488521),'Hospital','Services','A mapped clinic near Campal. Hours and available services are unconfirmed.')
add('Unity Pharmacy',xy(73.811522,15.484881),'Pill','Services','A mapped pharmacy. Hours and stock are unconfirmed.')
add('Speed breaker',at(200),'TriangleAlert','Precautions','A sample approach warning near Miramar Circle. No installed speed breaker has been verified at this point.','',200)
const localities=[['Miramar',at(0)],['Campal',at(1450)],['Santa Inez',at(total)]]
let filter='Explore',touring=false,metres=0,playing=false,voice=false,focusId=-1,visitor=at(0),live=false,watch=null
const sheet=$('#sheet'),modal=$('#modal'),gps=$('#gps'),banner=$('#alert')
const fmt=d=>d<995?Math.round(d)+' m':(d/1000).toFixed(1)+' km'
const action=(key,label,icon,cls='')=>'<button data-action="'+key+'" class="'+cls+'" aria-label="'+label+'">'+ico(icon)+'</button>'
const options=(key,label,icon,sub='')=>'<button class="option" data-action="'+key+'">'+ico(icon)+'<span>'+label+'<small>'+sub+'</small></span>'+ico('ChevronRight')+'</button>'
const thumb=o=>o.photo?'<span class="photo" style="--pos:'+o.photo+'"></span>':'<span class="placard" style="--color:'+o.color+'">'+ico(o.icon)+'</span>'
const matches=o=>filter==='Explore'||o.cat===filter
const near=p=>localities.slice().sort((a,b)=>dist(p,a[1])-dist(p,b[1]))[0][0]
const ordered=()=>places.filter(matches).sort((a,b)=>dist(a.p,visitor)-dist(b.p,visitor))
const chips=$('#chips')
chips.innerHTML=Object.entries(categories).map(([name,icon])=>'<button data-action="filter-'+name+'">'+ico(icon)+name+'</button>').join('')
$('#pins').innerHTML=places.map(o=>'<button class="pin" aria-label="'+o.name+(o.demo?' (demo)':'')+'" data-action="place-'+o.id+'" style="--color:'+o.color+'"><b>'+ico(o.icon)+'</b><span hidden class="tag">'+o.name+'</span></button>').join('')+'<span class="maplabel">Mandovi<br>Estuary</span>'
const pins=[...document.querySelectorAll('.pin')]
function move(el,x,y){el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)'}
function markers(){
 const point=touring?at(metres):visitor,[gx,gy]=project(point)
 move(gps,gx-(touring?22:11.5),gy-(touring?22:11.5))
 if(touring){
 const b=project(at(metres+6)),a=project(at(metres-6))
 gps.firstChild.style.transform='rotate('+(Math.atan2(b[1]-a[1],b[0]-a[0])+.785)+'rad)'
 }
 const taken=[[gx,gy]],priority=touring?currentId:focusId
 for(const o of [...places].sort((a,b)=>(b.id===priority)-(a.id===priority))){
 let [x,y]=project(o.p),pin=pins[o.id],main=o.id===priority
 if(main)y-=28
 pin.hidden=(!touring&&!matches(o))||x<18||x>W-17||y<45||y>H+42||(!main&&taken.some(([a,b])=>Math.hypot(a-x,b-y+25)<49))
 if(!pin.hidden){move(pin,x-21,y-45);pin.lastChild.hidden=touring||!main;taken.push([x,y-25])}
 }
 const label=$('.maplabel'),[lx,ly]=project([-178,-311])
 label.hidden=lx<44||lx>W-54||taken.some(([x,y])=>Math.hypot(x-lx,y-ly)<65)
 move(label,lx-34,ly-14)
}
function layout(){document.documentElement.style.setProperty('--bottom',sheet.offsetHeight+'px')}
function home(){
 $('#head').hidden=$('#controls').hidden=false
 $('#tourHead').hidden=banner.hidden=true
 gps.className='';gps.innerHTML=''
 $('#locality').textContent=near(visitor)+', Panaji'
 for(const el of chips.children){el.classList.toggle('selected',el.textContent===filter);el.setAttribute('aria-pressed',el.textContent===filter)}
 let cards=ordered()
 if(filter==='Explore')cards.sort((a,b)=>Number(!!b.photo)-Number(!!a.photo))
 sheet.innerHTML='<div class="line"><h2>'+(filter==='Explore'?'Around you':filter)+'</h2><button class="primary tourbutton" data-action="tour">'+ico('Play')+'Preview ride</button></div><div class="scroll">'+cards.map(o=>'<button class="place" data-action="place-'+o.id+'">'+thumb(o)+'<b>'+o.name+'</b><span class="meta">'+ico('MapPin')+fmt(dist(o.p,visitor))+(o.demo?' · Demo':'')+'</span></button>').join('')+'</div><button class="disclaimer" data-action="info">'+ico('Info')+(live?'Device location':'Demo location')+' · Simulated road alerts</button>'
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
 dialog(o.name,'<div class="small">'+ico(o.icon)+o.cat+' · '+fmt(dist(touring?at(metres):visitor,o.p))+' away '+(o.demo?'<span class="sample">Simulation</span>':'')+'</div>'+(o.photo?thumb(o):'')+'<p>'+o.text+'</p><div class="small">'+(o.demo?'Example only · No live feed':'OpenStreetMap area · Approximate location'+(o.photo?' · Illustrative image':''))+'</div><div class="buttons"><button class="primary" data-action="'+(touring?'close':'show-'+id)+'">'+ico('MapPin')+(touring?'Back to ride':'Show on map')+'</button></div>')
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
 if(!navigator.geolocation)return notice('GPS unavailable. Choose a demo location.')
 stopGPS();home();notice('Looking for your position…')
 watch=navigator.geolocation.watchPosition(({coords})=>{
 const p=xy(coords.longitude,coords.latitude)
 if(!route.some((q,i)=>dist(q,p)<560)){stopGPS();home();return notice('Outside the Panaji pilot. Choose a demo location to explore.')}
 if(!live)notice('Using device location. Alerts remain simulated.')
 live=true;visitor=p;focusId=-1;center(p);home()
 },()=>{stopGPS();home();notice('Location unavailable. Choose a demo location instead.')},{enableHighAccuracy:true,timeout:12000,maximumAge:5000})
}
let lastTime,rideFrame,currentId=-1,saved,spoken=''
const events=[[15,200],[4,405],[3,460],[5,660],[6,960],[1,1675],[7,2100],[2,total]]
function pause(){
 playing=false;cancelAnimationFrame(rideFrame)
 window.speechSynthesis?.cancel()
 if(touring)playIcon()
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
function rideTo(m){
 metres=clamp(m,0,total)
 const p=at(metres)
 center(p,1.42)
 $('#range').value=metres
 $('#remain').textContent=fmt(total-metres)+' left'
 $('#area').textContent=near(p)+' · Demo ride'
 const [id,end]=events.find(([id,end])=>end>=metres)
 const o=places[id],d=Math.ceil(end-metres)
 let warn=o.demo&&d<=200
 const title=metres>=total?'Arrived at Santa Inez':warn?o.name+' · '+d+' m ahead':o.demo?'Towards '+(metres<1650?'Campal':'Santa Inez'):o.name
 const sub=warn?'Simulated alert · Tap for details':o.demo?'Previewing the route through Panaji':metres>=total?'Ride complete · Explore the church':'Nearby attraction · Tap to explore'
 currentId=o.demo&&!warn?-1:id
 banner.hidden=currentId<0
 banner.classList.toggle('sight',!warn)
 if(!banner.hidden&&banner.querySelector("b")?.textContent!==title)banner.innerHTML=ico(o.icon)+'<span><b>'+title+'</b><small>'+sub+'</small></span>'+ico('ChevronRight')
 if(voice&&warn&&playing&&spoken!==id){
 spoken=id
 const msg=new SpeechSynthesisUtterance('Demo. '+o.name+', '+d+' metres ahead')
 msg.lang='en-IN';speechSynthesis.speak(msg)
 }
 if(metres>=total)pause()
 playIcon()
}
function advance(t){
 if(!playing)return
 if(t-lastTime<32){rideFrame=requestAnimationFrame(advance);return}
 const dt=Math.min(t-lastTime,350);lastTime=t
 rideTo(metres+dt*.038)
 if(playing)rideFrame=requestAnimationFrame(advance)
}
function play(){
 if(metres>=total){spoken='';rideTo(0)}
 playing=true;lastTime=performance.now();playIcon();rideFrame=requestAnimationFrame(advance)
}
function enterRide(auto){
 saved={...cam};touring=true;spoken=''
 if(live){stopGPS();visitor=at(0);saved.x=visitor[0];saved.y=visitor[1]}
 $('#head').hidden=$('#controls').hidden=true
 $('#tourHead').hidden=false
 $('#tourHead').innerHTML=ico('Route')+'<span>Miramar → Santa Inez<small id="area"></small></span>'+action('exit','Exit ride','X','circle')
 gps.className='moving';gps.innerHTML=ico('Navigation')
 sheet.innerHTML='<div class="line"><b>Miramar</b><b>Santa Inez</b></div><input id="range" type="range" min="0" max="'+total+'" step="any" aria-label="Distance along ride in metres"><div class="bar">'+action('reset','Restart','RotateCcw')+action('play','Play','Play','play')+'<span id="remaining"><b id="remain"></b><small>Swipe map to travel</small></span>'+action('voice','Voice alerts',voice?'Volume2':'VolumeX','audio')+'</div><button class="disclaimer" data-action="info">'+ico('Info')+'Simulated ride · Sample alerts</button>'
 $('#range').oninput=e=>{pause();rideTo(+e.target.value)}
 layout();rideTo(0);if(auto)play()
}
function choose(n){
 stopGPS();visitor=localities[n][1];focusId=-1;filter='Explore';chips.scrollLeft=0
 center(visitor);home()
}
function search(q=''){
 const results=orderedAll().filter(o=>(o.name+' '+near(o.p)+' '+o.cat).toLowerCase().includes(q.trim().toLowerCase()))
 $('#results').innerHTML=results.map(o=>options('place-'+o.id,o.name,o.icon,near(o.p)+' · '+fmt(dist(visitor,o.p))+(o.demo?' · Simulation':''))).join('')||'<p>No matches in this pilot. Try Miramar or Campal.</p>'
}
function orderedAll(){return places.slice().sort((a,b)=>dist(a.p,visitor)-dist(b.p,visitor))}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!b){if(e.target===modal&&e.clientY<modal.getBoundingClientRect().top)modal.close();return}
 const [key,arg]=b.dataset.action.split('-')
 switch(key){
 case 'place':return detail(+arg)
 case 'alert':if(currentId>=0)detail(currentId);return
 case 'info':return dialog('About this pilot','<p class="small">Miramar · Campal · Santa Inez</p><p><b>Mapped</b> · Streets, coastline and selected places use an OpenStreetMap snapshot. Distances on cards are straight-line estimates.</p><p><b>Illustrated</b> · Building shapes, heights, extra buildings, vegetation and generated images are approximate.</p><p><b>Simulated</b> · The ride, speed breakers, traffic, crossings and works are examples. No live road or government feed is connected. Do not use for navigation.</p><p>Optional GPS stays on this device. Starting a ride stops GPS.</p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a>')
 case 'locations':case 'locate':return dialog('Your location',options('gps','Use my location','LocateFixed','GPS within the pilot area')+localities.map(([name],i)=>options('local-'+i,name,'MapPin','Demo location · Panaji')).join(''))
 case 'search':dialog('Search the map','<input id="query" type="search" placeholder="Places, alerts or services" aria-label="Search places"><div id="results"></div>');search();$('#query').oninput=e=>search(e.target.value);$('#query').focus();return
 case 'layers':return dialog('Map layers','<div class="buttons">'+['3D','2D'].map((n,i)=>'<button data-action="view-'+n+'" class="pill '+(cam.three===!i?'active':'')+'">'+n+' view</button>').join('')+'</div>'+Object.entries(categories).map(([name,icon])=>options('filter-'+name,name,icon,filter===name?'Selected':'')).join(''))
 }
 modal.close()
 switch(key){
 case 'local':choose(+arg);break
 case 'gps':useGPS();break
 case 'show':filter='Explore';chips.scrollLeft=0;focusId=+arg;center(places[focusId].p,1.85);home();break
 case 'view':cam.three=arg==='3D';cam.angle=cam.three?.23:0;repaint();break
 case 'filter':
 filter=arg;focusId=-1;home()
 if(filter==='Explore')center(visitor)
 else {const o=ordered()[0];focusId=o.id;center(o.p,filter==='Traffic'?.76:1)}
 chips.querySelector('.selected').scrollIntoView({block:'nearest',inline:'nearest'});break
 case 'plus':case 'minus':cam.zoom=clamp(cam.zoom*(key==='plus'?1.3:1/1.3),.55,3.5);repaint();break
 case 'tour':enterRide(true);break
 case 'exit':pause();touring=false;cam=saved;home();break
 case 'play':playing?pause():play();break
 case 'reset':pause();spoken='';rideTo(0);break
 case 'voice':
 if(!window.speechSynthesis)return notice('Voice alerts unavailable in this browser.')
 voice=!voice;b.innerHTML=ico(voice?'Volume2':'VolumeX');b.setAttribute('aria-pressed',voice)
 if(voice){spoken='';speechSynthesis.speak(new SpeechSynthesisUtterance('Demo alerts on'))}else speechSynthesis.cancel()
 break
 }
})
const fingers=new Map()
function gap(){return dist(...fingers.values())}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY])
 if(touring)pause()
}
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId)
canvas.onpointermove=e=>{
 const prev=fingers.get(e.pointerId);if(!prev)return
 const delta=fingers.size===2?gap():0
 fingers.set(e.pointerId,[e.clientX,e.clientY])
 const dx=e.clientX-prev[0],dy=e.clientY-prev[1]
 if(touring){rideTo(metres-dy*2.8);return}
 if(delta)cam.zoom=clamp(cam.zoom*gap()/delta,.55,3.5)
 else {
 cam.x=clamp(cam.x+(-dx*c+dy*s/cosT)/k,-285,1530)
 cam.y=clamp(cam.y+(-dx*s-dy*c/cosT)/k,-1390,580)
 }
 repaint()
}
$('#map').addEventListener('wheel',e=>{
 e.preventDefault()
 if(!touring){if(e.deltaY<=0)return;enterRide(false)}
 pause();rideTo(metres+clamp(e.deltaY,-100,100))
},{passive:false})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('resize',()=>{size();layout();repaint()})
size();home()
setTimeout(()=>$('#splash').classList.add('done'),1050)
