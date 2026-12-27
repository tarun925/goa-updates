import * as T from '../vendor/three.module.min.js'

// A local, world-locked contact field. Bake only on entering a new 16 m
// square or loading nearby details. All geometry coordinates are in metres.
// One 16 m step is exactly 64 or 128 texels on either quality tier.
const size=128,cell=64
const glsl=`
 uniform float aoLevel;
 uniform sampler2D contacts;
 uniform vec4 contactOrigin;
 float groundContact(vec3 p){
  vec2 uv=(p.xz-contactOrigin.xy)/${size}.+.5;
  vec2 offset=abs(p.xz-contactOrigin.zw);
  float fade=1.-smoothstep(35.,54.,max(offset.x,offset.y));
  return fade*texture(contacts,uv).r;
 }
`
const architecture=`
 float occlusion=0.;
 // Only low ground-facing surfaces sample the projected field. The white
 // lines, traffic overlay and navigation symbols retain their own contrast.
 if(sitePosition.y<.2 && layerId!=7 && giNormal.y>.63){
  occlusion=groundContact(sitePosition);
 }else if(abs(giNormal.y)<.6){
  float base=1.-smoothstep(.015,.53,sitePosition.y);
  occlusion=.29*base+.38*shelter;
  if(layerId==12){
   vec2 inset=min(panelInfo.xy,1.-panelInfo.xy);
   occlusion+=.37*(1.-smoothstep(.0,.105,min(inset.x,inset.y)));
  }
  occlusion+=panelInfo.z*.22;
 }else if(layerId==1){
  // Follow the existing metre-scale tile courses and their baked cavities.
  float seam=1.-smoothstep(.42,.62,finishSample.a);
  occlusion=.16*seam;
 }
`

export function occlusion(lite){
 const level={value:1},origin={value:new T.Vector4()}
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=lite?512:1024
 const ctx=canvas.getContext('2d',{alpha:false})
 const texture=new T.CanvasTexture(canvas)
 texture.flipY=false
 const grid=new Map(),details=new Map()
 let lastX,lastZ,dirty=true
 function record(type,points){
  if(points.length<2)return
  const path=new Path2D()
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(let i=0;i<points.length;i++){
   const [x,z]=points[i], [u,v]=points[(i+1)%points.length]
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,z);bottom=Math.max(bottom,z)
   // Cached pavement pieces are cut at 192 m boundaries. Omit artificial seams.
   if(type===1&&((x===u&&x%192===0)||(z===v&&z%192===0)))continue
   path.moveTo(x,z);path.lineTo(u,v)
  }
  const item={path,type}
  for(let i=Math.floor(left/cell);i<=Math.floor(right/cell);i++)
   for(let j=Math.floor(top/cell);j<=Math.floor(bottom/cell);j++){
    const key=i*10000+j
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(item)
   }
 }
 function prepare(region,roads,plants){
  for(const [p,,,,,,holes=[]] of region.houses)for(const r of [p,...holes])record(0,r)
  for(const [kind,...rings] of roads)if([1,2,4].includes(kind)){
   for(const r of rings)record(1,r.map(([x,z])=>[x*.01,z*.01]))
  }
  for(const [x,z] of [...region.lamps,...region.signals])record(2,[[x-.05,z],[x+.05,z]])
  for(const [x,z,,kind,,blocked] of plants)if(kind<6&&!blocked)record(3,[[x-.08,z],[x+.08,z]])
  // Optional bench footprints use the same local ring format as building plots.
  for(const ring of region.benches||[])record(2,ring)
 }
 function update(cam){
  if(level.value<=0)return
  const x=Math.round(cam.x/16)*16,z=Math.round(cam.y/16)*16
  origin.value.set(x,z,cam.x,cam.y)
  if(!dirty&&x===lastX&&z===lastZ)return
  lastX=x;lastZ=z;dirty=false
  const paths=Array.from({length:4},()=>new Path2D()),seen=new Set()
  for(let i=Math.floor((x-66)/cell);i<=Math.floor((x+66)/cell);i++)
   for(let j=Math.floor((z-66)/cell);j<=Math.floor((z+66)/cell);j++){
    for(const item of grid.get(i*10000+j)||[]){
     if(seen.has(item))continue
     seen.add(item);paths[item.type].addPath(item.path)
    }
   }
  for(const [tile,path] of details)if(Math.abs(tile.x-x)<210&&Math.abs(tile.z-z)<210)paths[2].addPath(path)
  ctx.resetTransform();ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height)
  const scale=canvas.width/size
  ctx.scale(scale,scale);ctx.translate(size/2-x,size/2-z)
  ctx.lineCap=ctx.lineJoin='round'
  // Stroke all intersecting rings together so adjoining edges cannot accumulate.
  for(const [i,width,opacity] of [[0,3,.058],[0,1.65,.095],[0,.86,.13],[0,.41,.17],
    [1,.78,.062],[1,.42,.105],[1,.23,.11],[2,1.18,.085],[2,.73,.15],[2,.39,.24],
    [3,1.46,.055],[3,.94,.11],[3,.63,.24]]){
   ctx.lineWidth=width;ctx.strokeStyle='rgba(255,255,255,'+opacity+')';ctx.stroke(paths[i])
  }
  // Smooth the profile without a screen-space filter or an additional render pass.
  texture.needsUpdate=true
 }
 function bind(s,city){
  Object.assign(s.uniforms,{aoLevel:level,contacts:{value:texture},contactOrigin:origin})
  if(city){
   s.vertexShader='attribute vec3 contactPanel; varying vec3 panelInfo;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n panelInfo=contactPanel;')
   s.fragmentShader='varying vec3 panelInfo;\n'+s.fragmentShader
  }
  s.fragmentShader=glsl+s.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    if(aoLevel>0.){
     ${city?architecture:'float occlusion=groundContact(giPoint);'}
     float loss=aoLevel*min(.49,occlusion);
     reflectedLight.indirectDiffuse*=1.-loss;
     reflectedLight.indirectSpecular*=1.-.46*loss;
    }
  `)
 }
 return {level,prepare,update,bind,
  detail(tile,path){if(path)details.set(tile,path);else details.delete(tile);dirty=true},
  set(v){if(Number.isFinite(v))level.value=T.MathUtils.clamp(v,0,1)},
  dispose(){texture.dispose();details.clear();grid.clear()}}
}

// Reuse one alpha mask for every car. A low, diffuse body shadow and four
// denser tyre contacts share the same orientation and axle centres as traffic.
export function vehicleContacts(scene,count){
 const canvas=document.createElement('canvas')
 canvas.width=128;canvas.height=80
 const ctx=canvas.getContext('2d')
 ctx.translate(64,40);ctx.scale(20,20)
 function spot(x,z,w,h,alpha){
  ctx.save();ctx.translate(x,z);ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(27,29,33,'+alpha+')')
  g.addColorStop(.48,'rgba(27,29,33,'+alpha*.74+')')
  g.addColorStop(1,'rgba(27,29,33,0)')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 spot(0,0,3.08,1.74,.54)
 for(const u of [-1.39,1.39])for(const v of [-.89,.89])spot(u,v,.53,.31,.68)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(6.4,4).rotateX(-Math.PI/2),material,count)
 mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh)
 return mesh
}
