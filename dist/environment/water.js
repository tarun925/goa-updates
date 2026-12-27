import * as T from '../vendor/three.module.min.js'

// Local metres, positive Z south. The distance field never clips or displaces geometry.
const common=`
 uniform sampler2D tidalField;
 uniform float tideTime,waterLevel;
 vec2 shoreAt(vec2 p){
  vec2 uv=(p+vec2(769.,2177.))/vec2(3072.,4096.);
  vec2 rg=texture2D(tidalField,uv).rg;
  vec2 edge=min(uv,1.-uv)*vec2(3072.,4096.);
  return mix(vec2(111.,0.),vec2(rg.r*127.5-16.,rg.g),smoothstep(0.,20.,min(edge.x,edge.y)));
 }
 float wash(vec2 p){
  return .5+.33*sin(tideTime*1.14+p.y*.19+p.x*.07)+.17*sin(tideTime*.73-p.y*.32);
 }
`
const surface=`
 varying vec3 estuaryPoint;
 uniform sampler2D waveMap,mirrorMap;
 uniform vec2 windTravel;
 uniform vec3 waterZenith,waterHorizon,solarRay;
 uniform mat4 mirrorVP;
 uniform float mirrorWeight;
 vec3 estuary(vec3 beam){
  vec2 p=estuaryPoint.xz;
  vec2 field=shoreAt(p);
  float d=max(field.x,0.);
  float coast=smoothstep(-890.,-220.,p.y);
  float beach=smoothstep(.04,.52,field.y);
  float t=tideTime;
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  mat2 rot=mat2(.64,.768,-.768,.64);
  // A broad, slowly varying flow bends the smaller periodic normals.
  vec3 flow=texture2D(waveMap,rot*p/1379.+vec2(-.00004,.00002)*t).rgb-.5;
  vec2 drift=p+flow.xy*8.;
  vec3 swell=texture2D(waveMap,(drift-windTravel*.38)/84.).rgb-.5;
  vec3 chop=texture2D(waveMap,(rot*(drift-windTravel*.16))/17.3).rgb-.5;
  vec3 fine=texture2D(waveMap,((p-windTravel*.09)*rot)/4.7).rgb-.5;
  float plume=.5+.47*flow.b+.53*(texture2D(waveMap,drift/653.+swell.xy*.009).b-.5);
  float phase=d*.78+t*1.04+windTravel.x*.165+.6*sin(p.y*.21+p.x*.11)+swell.b;
  float breaker=(1.-smoothstep(1.,18.,d))*(1.-smoothstep(.45,2.6,footprint));
  vec2 slope=swell.xy*.22+rot*chop.xy*.27+fine.xy*.17;
  slope.x+=.052*cos(phase)*breaker*coast;
  // At grazing angles subpixel ripples otherwise produce glitter at the horizon.
  slope*=1.-.78*smoothstep(.69,4.,footprint);
  vec3 N=normalize(vec3(slope.x,1.,slope.y));
  vec3 V=isOrthographic?inverseTransformDirection(vec3(0.,0.,1.),viewMatrix):normalize(cameraPosition-estuaryPoint);
  vec3 R=reflect(-V,N);
  float facing=clamp(dot(N,V),0.,1.);
  float fresnel=.021+.76*pow(1.-facing,5.);
  vec3 sky=mix(waterHorizon,waterZenith,pow(clamp(R.y*1.32,0.,1.),.58));
  sky+=vec3(.26,.17,.08)*pow(max(0.,dot(R,solarRay)),18.);
  if(mirrorWeight>0.){
   vec4 projected=mirrorVP*vec4(estuaryPoint,1.);
   vec2 uv=.5+.5*projected.xy/max(.01,projected.w);
   uv+=slope*vec2(.065,.16);
   vec2 edge=min(uv,1.-uv);
   float fade=smoothstep(.01,.09,min(edge.x,edge.y))*(1.-smoothstep(60.,110.,d));
   vec4 reflected=texture2D(mirrorMap,uv);
   sky=mix(sky,reflected.rgb,mirrorWeight*fade*reflected.a);
  }
  vec3 deep=mix(vec3(.035,.107,.098),vec3(.019,.106,.13),coast);
  vec3 shoal=mix(vec3(.113,.166,.125),vec3(.165,.285,.225),coast);
  float shallows=exp(-d/(14.+coast*22.+plume*9.));
  vec3 body=mix(deep,shoal,shallows);
  body+=vec3(.038,.029,.012)*(plume-.48)+vec3(.012,.024,.024)*swell.b;
  body=mix(body,vec3(.31,.31,.21),beach*.52*exp(-d*.31));
  float sun=clamp(beam.r/2.3,0.,1.);
  body*=mix(.63,1.,sun)*mix(vec3(.79,.81,.83),vec3(1.),solarRay.y);
  float sparkle=pow(max(0.,dot(R,solarRay)),mix(180.,32.,smoothstep(.05,1.5,footprint)));
  vec3 result=mix(body,sky,fresnel)+beam*sparkle*.42/(1.+footprint*2.);
  float surge=wash(p);
  float froth=chop.b+fine.b*.6+swell.b*.45;
  float edgeWidth=.77+surge*1.83+.33*sin(p.y*.43+swell.b)+.41*flow.b;
  float rim=1.-smoothstep(.08,edgeWidth+min(footprint,1.)*.32,d);
  float rollers=smoothstep(.81,1.,sin(phase))*breaker;
  float foam=clamp(rim*(.65+froth*1.8)+rollers*(.23+froth),0.,1.);
  foam*=1.-smoothstep(1.,6.,footprint);
  return mix(result,vec3(.71,.77,.69)*(.68+.32*sun),foam*(.14+.69*beach));
 }
`

export async function waterSystem(renderer,scene,light,lite,coast,breeze){
 const loader=new T.TextureLoader()
 const [field,waves]=await Promise.all(['tideline.webp','ripples.png'].map(n=>loader.loadAsync(new URL(n,import.meta.url).href)))
 field.flipY=false
 waves.wrapS=waves.wrapT=T.RepeatWrapping
 const uniforms={windTravel:breeze.drift,tidalField:{value:field},waveMap:{value:waves},tideTime:{value:0},waterLevel:{value:1},
  waterZenith:light.sky.zenith,waterHorizon:light.sky.horizon,solarRay:light.sky.sunDir,
  mirrorMap:{value:null},mirrorVP:{value:new T.Matrix4()},mirrorWeight:{value:0}}
 const mirror=planar(renderer,scene,uniforms,lite,coast)
 function bind(shader,ground){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=common+'\n'+shader.fragmentShader
  if(ground){
   shader.fragmentShader='uniform sampler2D waveMap;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 strand=vMapUv*vec2(3072.,-4096.)+vec2(-768.5,1919.5);
    vec2 tide=shoreAt(strand);
    float wet=smoothstep(.05,.6,tide.y)*(1.-smoothstep(1.,6.+wash(strand)*3.,abs(tide.x)));
    // Low rippled windrows and intermittent damp patches follow mapped sand.
    vec3 sandNoise=texture2D(waveMap,strand/73.).rgb-.5;
    float sand=smoothstep(.1,.62,tide.y)*waterLevel;
    float lines=sin(strand.x*2.15+strand.y*.39+sandNoise.g*1.65);
    float crisp=1.-smoothstep(.08,.75,length(fwidth(strand)));
    outgoingLight*=1.+sand*(sandNoise.b*.18+crisp*.042*lines);
    wet=clamp(wet*(1.+.56*sandNoise.r),0.,1.);
    outgoingLight=mix(outgoingLight,outgoingLight*vec3(.54,.60,.63)+vec3(.017,.024,.026),wet*waterLevel);
    #include <opaque_fragment>`)
   return
  }
  shader.vertexShader='varying vec3 estuaryPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nestuaryPoint=position;')
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',surface+'\nvoid main() {')
   .replace('#include <opaque_fragment>',`
    outgoingLight=mix(outgoingLight,estuary(directLight.color),waterLevel);
    #include <opaque_fragment>`)
 }
 return {bind,set(v){if(Number.isFinite(v))uniforms.waterLevel.value=T.MathUtils.clamp(v,0,1)},
  setReflections:mirror.set,
  update(camera,clock,scale){uniforms.tideTime.value=clock;mirror.update(camera,clock,scale)},
  dispose(){field.dispose();waves.dispose();mirror.dispose()}}
}

// Only capture at low coastal viewpoints. Use the reflected camera's own
// projection for reprojection between updates, including off-axis ride views.
function planar(renderer,scene,u,lite,coast){
 const camera=new T.PerspectiveCamera(),look=new T.Vector3(),clear=new T.Color()
 const reach=new T.Frustum(),vp=new T.Matrix4()
 const banks=coast.slice(1).map(([x,z],i)=>{
  const [a,b]=coast[i]
  return new T.Box3(new T.Vector3(Math.min(a,x)-12,-1.3,Math.min(b,z)-12),
   new T.Vector3(Math.max(a,x)+12,3,Math.max(b,z)+12))
 })
 const hidden=[],orientation=new T.Quaternion()
 let target,previous=-Infinity,level=!lite&&navigator.hardwareConcurrency>=8&&navigator.deviceMemory>=8?1:0
 function update(source,clock,scale){
  u.mirrorWeight.value=0
  const eye=source.position
  if(!level||lite||!u.waterLevel.value||!source.isPerspectiveCamera||scale<.95||eye.y>85)return
  reach.setFromProjectionMatrix(vp.multiplyMatrices(source.projectionMatrix,source.matrixWorldInverse))
  if(!banks.some(box=>box.distanceToPoint(eye)<205&&reach.intersectsBox(box)))return
  u.mirrorWeight.value=level*(1-T.MathUtils.smoothstep(eye.y,42,85))
  if(!target){
   target=new T.WebGLRenderTarget(384,256)
   u.mirrorMap.value=target.texture
  }
  if(clock>0&&clock-previous<.115&&clock>=previous&&Math.abs(camera.position.x-eye.x)+Math.abs(camera.position.z-eye.z)<4&&orientation.angleTo(source.quaternion)<.01)return
  previous=clock
  orientation.copy(source.quaternion)
  camera.copy(source)
  camera.position.y=-2.4-eye.y
  source.getWorldDirection(look);look.y*=-1
  camera.up.set(0,1,0).applyQuaternion(source.quaternion);camera.up.y*=-1
  camera.lookAt(look.add(camera.position))
  camera.updateMatrixWorld()
  u.mirrorVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
  renderer.getClearColor(clear)
  // Reflect above-water opaque meshes only. The alpha channel leaves the
  // analytic sky visible in gaps. Never sample the active render target.
  for(const o of scene.children)if(o.visible&&o.isMesh&&(o.renderOrder!==0||o.material.transparent)){
   hidden.push(o);o.visible=false
  }
  const dirty=renderer.shadowMap.needsUpdate
  try{
   renderer.shadowMap.needsUpdate=false
   renderer.setRenderTarget(target)
   renderer.setClearColor(0,0)
   renderer.render(scene,camera)
  }finally{
   renderer.shadowMap.needsUpdate=dirty
   renderer.setRenderTarget(old);renderer.setClearColor(clear,alpha)
   for(const o of hidden)o.visible=true
   hidden.length=0
  }
 }
 return {update,set(v){if(Number.isFinite(v))level=T.MathUtils.clamp(v,0,1)},dispose(){target?.dispose()}}
}
