import * as T from '../vendor/three.module.min.js'

// Illustrative azimuth clockwise from north, elevation above the horizon.
// Local X points east, Z south. Irradiance is relative to diffuse white.
export const presets={
 day:{az:133,alt:61,beam:2.22,sun:0xfff2dc,sky:0xd6eaff,earth:0xe2d1bb,fill:1.84,
  horizon:0xc9e6ff,zenith:0x328fe3,exposure:1.10,opacity:.79},
 afternoon:{az:246,alt:30,beam:2.67,sun:0xffd59f,sky:0xc9dff8,earth:0xe1c2a1,fill:1.79,
  horizon:0xffe4c2,zenith:0x488dd4,exposure:1.29,opacity:.85},
 sunset:{az:263,alt:13,beam:3.14,sun:0xffb874,sky:0xbacfe8,earth:0xdab899,fill:1.72,
  horizon:0xffcb93,zenith:0x477dc1,exposure:1.39,opacity:.91}
}
export function direction({az,alt}){
 const a=az*Math.PI/180,b=alt*Math.PI/180
 return new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))
}

// Keep receiver edges soft as the light frustum slides over the map.
export function soften(shader){
 // Double-sided caps can be wound downwards. Always bias toward the
 // light-facing side, including back faces on leaves and facade panels.
 shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_vertex>',
  T.ShaderChunk.shadowmap_vertex.replace('shadowWorldNormal * directionalLightShadows',
   'shadowWorldNormal * -sign((directionalShadowMatrix[ i ] * vec4(shadowWorldNormal,0.)).z) * directionalLightShadows'))
 const chunk=T.ShaderChunk.shadowmap_pars_fragment.replace(
  'return mix( 1.0, shadow, shadowIntensity );',`
   vec2 margin=min(shadowCoord.xy,1.-shadowCoord.xy);
   return mix(1.,shadow,shadowIntensity*smoothstep(.008,.15,min(margin.x,margin.y)));
  `)
 shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',chunk)
}

function skyDome(scene,ray){
 // Full-screen background, reconstructed from the actual off-axis ride camera.
 const uniforms={sunDir:{value:ray},zenith:{value:new T.Color()},horizon:{value:new T.Color()},
  sunHalo:{value:.58},inverseProjection:{value:new T.Matrix4()},warmth:{value:0}}
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:`
   varying vec3 sight;
   uniform mat4 inverseProjection;
   void main(){
    vec4 p=inverseProjection*vec4(position.xy,1.,1.);
    sight=p.xyz*mat3(viewMatrix);
    gl_Position=vec4(position.xy,1.,1.);
   }`,
  fragmentShader:`
   varying vec3 sight;
   uniform vec3 sunDir,zenith,horizon;
   uniform float warmth,airStrength,sunHalo;
   void main(){
    vec3 v=normalize(sight);
    float sky=pow(clamp(v.y*1.32,0.,1.),.58);
    float toward=max(dot(v,sunDir),0.);
    vec3 air=mix(horizon,zenith,sky);
    air+=vec3(1.,.65,.26)*(.19+warmth*.26)*pow(toward,18.);
    air+=vec3(1.,.78,.43)*(.36*pow(toward,580.)+7.*smoothstep(.999971,.999995,toward));
    // Analytic solar bloom only. Keep emission off the road and HTML layers.
    air+=sunHalo*vec3(1.,.84,.64)*(.18*pow(toward,1600.)+.045*pow(toward,128.));
    float veil=airStrength*exp(-abs(v.y)*13.);
    air+=veil*mix(vec3(.018,.023,.026),vec3(.093,.048,.018),warmth*warmth);
    gl_FragColor=vec4(air,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),material)
 sky.frustumCulled=false;sky.renderOrder=-30
 scene.add(sky)
 return uniforms
}

export function lighting(scene,renderer,lite){
 renderer.toneMapping=T.AgXToneMapping
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight()
 const ray=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),focus=new T.Vector3()
 const sky=skyDome(scene,ray)
 scene.add(sun,sun.target,ambient)
 sun.castShadow=true
 const shadow=sun.shadow,cam=shadow.camera
 const resolution=lite?1024:2048
 shadow.mapSize.set(resolution,resolution)
 shadow.autoUpdate=false
 let preset,level=1,previous='',reach=0,radius=384
 function set(name='day'){
  if(!Object.hasOwn(presets,name))throw RangeError('Unknown lighting preset')
  preset=presets[name]
  ray.copy(direction(preset))
  right.set(ray.z,0,-ray.x).normalize()
  up.crossVectors(ray,right)
  sun.color.setHex(preset.sun);sun.intensity=preset.beam
  ambient.color.setHex(preset.sky);ambient.groundColor.setHex(preset.earth)
  ambient.intensity=preset.fill
  sky.horizon.value.setHex(preset.horizon);sky.zenith.value.setHex(preset.zenith)
  sky.warmth.value=1-ray.y
  renderer.toneMappingExposure=preset.exposure
  previous=''
 }
 set()
 function update(camera,center,k,scale){
  sky.inverseProjection.value.copy(camera.projectionMatrix).invert()
  // Stable map-size bands. Compress the vertical light-space span for low sun.
  // Hysteresis prevents repeated shadow-frustum changes near zoom boundaries.
  if(k>4.08)radius=128
  else if(k<1.93)radius=384
  else if((radius===128&&k<3.92)||(radius===384&&k>2.07))radius=224
  const half=radius*ray.y+35
  const density=T.MathUtils.smoothstep(k,.64,2.25)*level
  const weight=density*(.75+.25*scale)
  shadow.intensity=preset.opacity*weight
  reach=weight>0?Math.min(120,24/ray.y):0
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=weight>0||!previous
  if(!weight&&previous)return
  const dx=2*radius/resolution,dy=2*half/resolution
  focus.set(center.x,6,center.y)
  // Snap both light-space axes, never the navigation camera or the geometry.
  const x=Math.round(focus.dot(right)/dx)*dx,y=Math.round(focus.dot(up)/dy)*dy
  const depth=Math.round(focus.dot(ray)/4)*4
  const key=[x,y,depth,radius].join('/')
  if(previous!==key){
   previous=key
   focus.copy(right).multiplyScalar(x).addScaledVector(up,y).addScaledVector(ray,depth)
   sun.target.position.copy(focus)
   sun.position.copy(focus).addScaledVector(ray,radius+140)
   Object.assign(cam,{left:-radius,right:radius,bottom:-half,top:half,near:1,far:2*radius+280})
   cam.updateProjectionMatrix()
   shadow.normalBias=Math.min(.28,.045+.45*dx)
   shadow.bias=-(.035+.34*dx)/cam.far
  }
  // Foliage LOD, new detail tiles and traffic can change inside the snapped box.
  shadow.needsUpdate=true
 }
 return {set,update,sky,shadowMatrix:shadow.matrix,get reach(){return reach},
  setBloom(v){if(Number.isFinite(v))sky.sunHalo.value=T.MathUtils.clamp(v,0,1)},
  setShadows(v){if(Number.isFinite(v))level=T.MathUtils.clamp(v,0,1)},
  dispose(){shadow.dispose()}}
}
