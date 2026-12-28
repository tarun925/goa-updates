import * as T from '../vendor/three.module.min.js'
const base=new URL('./',import.meta.url)
const get=async name=>{const r=await fetch(new URL(name,base));if(!r.ok)throw Error('Unable to load '+name);return r}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export async function openRegional(host,onClose){
 const panel=document.createElement('section');panel.className='regional';panel.setAttribute('aria-label','North Goa regional 3D map')
 panel.innerHTML='<div class="regional-map"></div><div class="regional-top"><button class="regional-back" aria-label="Back to Panaji map">‹</button><div><strong>Explore Goa in 3D</strong><small>15 km diameter · North Goa</small></div></div><div class="regional-status" role="status">Loading regional map…</div><div class="regional-tools"><button data-r="panaji">Panaji</button><button data-r="gps">My location</button><button data-r="tilt" aria-pressed="true">3D</button><button data-r="in" aria-label="Zoom in">+</button><button data-r="out" aria-label="Zoom out">−</button><button data-r="reset" aria-label="Reset map">↺</button></div><div class="regional-bottom"><span>Drag to explore · Pinch to zoom</span><small>Estimated geometry · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://overturemaps.org/" target="_blank" rel="noopener">Overture</a> · AWS Terrain · <a href="https://solarplot.art/" target="_blank" rel="noopener">SolarPlot</a></small></div>'
 const underlay=[...host.children];underlay.forEach(e=>e.inert=true);host.append(panel);panel.querySelector('.regional-back').focus()
 const map=panel.querySelector('.regional-map'),status=panel.querySelector('.regional-status')
 let sharedMaterials=[],closed=false,renderer,watch=null,ro,raf=0,scene,tiles=new Map(),pending=new Set(),failed=new Set(),texture,overview,marker,meta
 const pointer=new Map(),jobs=new AbortController()
 function close(){
  if(closed)return
  closed=true;jobs.abort();cancelAnimationFrame(raf);if(watch!==null)navigator.geolocation.clearWatch(watch);ro?.disconnect()
  scene?.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose()});sharedMaterials.forEach(m=>m.dispose());texture?.dispose();renderer?.dispose();panel.remove();underlay.forEach(e=>e.inert=false);onClose()
 }
 panel.querySelector('.regional-back').onclick=close
 try{
  meta=await (await get('manifest.json')).json()
  const data=new Uint16Array(await (await get('height.bin')).arrayBuffer())
  if(closed)return
  const {size,tile,grid,center}=meta
  const xy=(lon,lat)=>[(lon-center[1])*107250+size/2,(center[0]-lat)*110650-size/2]
  const height=(x,z)=>{const a=clamp(Math.round(x/size*(grid-1)),0,grid-1),b=clamp(Math.round((z+size)/size*(grid-1)),0,grid-1);return data[b*grid+a]/10}
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));map.append(renderer.domElement)
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();status.textContent='3D context lost. Return to Panaji and reopen to retry.'})
  scene=new T.Scene();scene.background=new T.Color('#c2dcd7')
  const camera=new T.OrthographicCamera(),ambient=new T.HemisphereLight(0xf7fcff,0x9b8b68,2.1),sun=new T.DirectionalLight(0xfff2d9,2.1)
  sun.position.set(-4500,9000,3500);scene.add(ambient,sun)
  const geo=new T.PlaneGeometry(size,size,grid-1,grid-1);geo.rotateX(-Math.PI/2);geo.translate(size/2,0,-size/2)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i))-.25)
  geo.computeVertexNormals()
  texture=await new T.TextureLoader().loadAsync(new URL('overview.webp',base).href);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  if(closed){texture.dispose();geo.dispose();return}
  overview=new T.Mesh(geo,new T.MeshLambertMaterial({map:texture,side:T.DoubleSide,alphaTest:.5}));scene.add(overview)
  const materials=sharedMaterials=meta.colors.map((c,i)=>new T.MeshLambertMaterial({color:i===0?'#ffffff':c,map:i===0?texture:null,alphaTest:i===0?.5:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-i,polygonOffsetUnits:-i}))
  const fit=()=>size*1.10*Math.max(1,map.clientHeight/Math.max(1,map.clientWidth));let x=size/2,z=-size/2,span=fit(),tilted=true,gps=null,gpsMessage='',follow=false
  const labels=[['Panaji',73.8278,15.4909],['Miramar',73.80736,15.48266],['Calangute',73.7553,15.5439],['Candolim',73.7629,15.5185],['Porvorim',73.8296,15.5325],['Mapusa',73.8079,15.591],['Reis Magos',73.798,15.496]]
  const labelEls=labels.map(([name,lon,lat])=>{const el=document.createElement('span');el.className='regional-label';el.textContent=name;map.append(el);return {el,point:xy(lon,lat)}})
  const dot=document.createElement('span');dot.className='regional-dot';dot.hidden=true;map.append(dot)
  const v=new T.Vector3()
  function screen(point,h=0){v.set(point[0],h,point[1]).project(camera);return [(v.x+1)*map.clientWidth/2,(1-v.y)*map.clientHeight/2,Math.abs(v.x)<=1&&Math.abs(v.y)<=1]}
  function render(){
   raf=0;if(closed)return
   const w=map.clientWidth,h=map.clientHeight;if(!w||!h)return
   const width=span*w/h, pitch=tilted?.70:0
   camera.left=-width/2;camera.right=width/2;camera.top=span/2;camera.bottom=-span/2;camera.near=1;camera.far=80000;camera.position.set(x,22000*Math.cos(pitch),z+22000*Math.sin(pitch));camera.rotation.set(-Math.PI/2+pitch,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld()
   if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h||!renderer.domElement.width)renderer.setSize(w,h,false);else if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);renderer.render(scene,camera)
   const shown=[]
   for(const {el,point} of labelEls){const [a,b,inside]=screen(point,height(...point)+20);el.hidden=!inside||shown.some(([u,v])=>Math.hypot(a-u,b-v)<62);if(!el.hidden){el.style.left=a+'px';el.style.top=b+'px';shown.push([a,b])}}
   if(gps){const [a,b,inside]=screen(gps,height(...gps)+8);dot.hidden=!inside;dot.style.left=a+'px';dot.style.top=b+'px'}
   updateTiles(width,pitch)
   status.textContent=gpsMessage||(pending.size?'Loading local 3D detail…':failed.size?'Some detail unavailable · overview still available':span>6000?'Regional overview · Zoom in for buildings':'Detailed geometry · '+tiles.size+' tiles')
  }
  function schedule(){if(!closed&&!raf)raf=requestAnimationFrame(render)}
  function load(i,j,key){
   const item=meta.tiles[key];if(!item||pending.has(key)||failed.has(key)||tiles.has(key))return
   pending.add(key)
   ;(async()=>{
    const r=await fetch(new URL(item.file,base),{signal:jobs.signal});if(!r.ok)throw Error('Tile unavailable')
    const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    if(closed||!wanted.has(key))return
    const dv=new DataView(raw),group=new T.Group();let offset=4
    for(let layer=0;layer<dv.getUint32(0,true);layer++){
     const k=dv.getUint32(offset,true),n=dv.getUint32(offset+4,true),m=dv.getUint32(offset+8,true);offset+=12
     const points=new Float32Array(n*3)
     for(let a=0;a<n*3;a++)points[a]=dv.getInt32(offset+a*4,true)/10+(a%3===0?i*tile:a%3===2?j*tile-size:0)
     offset+=n*12;const index=new Uint32Array(m)
     for(let a=0;a<m;a++)index[a]=dv.getUint32(offset+a*4,true)
     offset+=m*4
     const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(points,3));g.setIndex(new T.BufferAttribute(index,1));if(k===0){const uv=new Float32Array(n*2);for(let a=0;a<n;a++){uv[a*2]=points[a*3]/size;uv[a*2+1]=-points[a*3+2]/size}g.setAttribute('uv',new T.BufferAttribute(uv,2))}g.computeVertexNormals();g.computeBoundingSphere()
     // Coarse terrain stays beneath full-resolution features; detailed terrain masks it.
     const mesh=new T.Mesh(g,materials[k]);group.add(mesh)
    }
    scene.add(group);tiles.set(key,group)
   })().catch(e=>{if(!closed){console.warn('Regional tile',key,e);failed.add(key)}}).finally(()=>{pending.delete(key);schedule()})
  }
  let wanted=new Set()
  function updateTiles(width,pitch){
   const next=new Set()
   if(span<=6000){
    const halfZ=span/(2*Math.cos(pitch)),halfX=width/2
    for(let j=0;j<10;j++)for(let i=0;i<10;i++)if(i*tile<x+halfX&&(i+1)*tile>x-halfX&&j*tile-size<z+halfZ&&(j+1)*tile-size>z-halfZ)next.add(i+','+j)
   }
   wanted=next
   for(const [key,group] of tiles)if(!wanted.has(key)){scene.remove(group);group.traverse(o=>o.geometry?.dispose());tiles.delete(key)}
   const queued=[...wanted].sort((a,b)=>{const d=k=>{const [i,j]=k.split(',').map(Number);return Math.hypot(i*tile+tile/2-x,j*tile-size+tile/2-z)};return d(a)-d(b)})
   for(const key of queued){if(pending.size>=4)break;const [i,j]=key.split(',').map(Number);load(i,j,key)}
  }
  function zoom(f){span=clamp(span*f,180,fit());follow=false;schedule()}
  function pan(dx,dy){const scale=span/map.clientHeight;x=clamp(x-dx*scale,0,size);z=clamp(z-dy*scale/Math.cos(tilted?.70:0),-size,0);follow=false;schedule()}
  const el=renderer.domElement;el.style.touchAction='none'
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);pointer.set(e.pointerId,[e.clientX,e.clientY])})
  el.addEventListener('pointermove',e=>{const prev=pointer.get(e.pointerId);if(!prev)return;const next=[e.clientX,e.clientY],other=[...pointer.entries()].find(([id])=>id!==e.pointerId)?.[1];pointer.set(e.pointerId,next);if(other){const a=Math.hypot(prev[0]-other[0],prev[1]-other[1]),b=Math.hypot(next[0]-other[0],next[1]-other[1]);if(a>0&&b>0)zoom(a/b);pan((next[0]-prev[0])/2,(next[1]-prev[1])/2)}else pan(next[0]-prev[0],next[1]-prev[1])})
  for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,e=>pointer.delete(e.pointerId))
  el.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0015))},{passive:false})
  panel.querySelector('.regional-tools').onclick=e=>{const b=e.target.closest('[data-r]');if(!b)return
   switch(b.dataset.r){
    case 'in':zoom(.55);break;case 'out':zoom(1/.55);break
    case 'reset':x=size/2;z=-size/2;span=fit();follow=false;break
    case 'panaji':[x,z]=xy(73.8278,15.4909);span=1800;follow=false;break
    case 'tilt':tilted=!tilted;b.textContent=tilted?'3D':'2D';b.setAttribute('aria-pressed',tilted);break
    case 'gps':
     if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;gps=null;dot.hidden=true;gpsMessage='';follow=false;b.textContent='My location';break}
     if(!navigator.geolocation){gpsMessage='GPS is unavailable on this device';break}
     follow=true;gpsMessage='Waiting for location permission…';b.textContent='Stop GPS'
     watch=navigator.geolocation.watchPosition(({coords})=>{if(closed)return;const point=xy(coords.longitude,coords.latitude);if(Math.hypot(point[0]-size/2,point[1]+size/2)>meta.radius){gps=null;dot.hidden=true;gpsMessage='You are outside this map’s coverage'}else{gps=point;gpsMessage='Device GPS · ±'+Math.round(coords.accuracy)+' m';if(follow){[x,z]=point;span=900}}schedule()},e=>{gpsMessage=e.code===1?'Location permission denied':'GPS unavailable';navigator.geolocation.clearWatch(watch);watch=null;b.textContent='My location';schedule()},{enableHighAccuracy:true,maximumAge:5000});break
   }schedule()
  }
  ro=new ResizeObserver(schedule);ro.observe(map);schedule()
 }catch(e){if(!closed){console.error(e);status.textContent='Regional map could not load. Go back and try again.'}}
 return close
}
