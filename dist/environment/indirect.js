import * as T from '../vendor/three.module.min.js'

// Near-ground outdoor transport from scripts/indirect.py. The existing
// hemisphere remains the unoccluded sky. Direct light and specular stay intact.
const transport=`
 uniform sampler2D bounceMap;
 uniform float indirectLevel;
 vec3 indirectDiffuse(vec3 sky,vec3 albedo,vec3 point,vec3 n,float shelter){
  // Look into the street from a wall instead of sampling inside its footprint.
  vec2 uv=(point.xz+2.15*n.xz+vec2(768.,2176.))/vec2(3072.,4096.);
  vec3 field=texture(bounceMap,uv).rgb;
  vec3 cover=texture(exposureMap,uv).rgb;
  float height=max(0.,point.y);
  float low=exp2(-.12*height);
  float lateral=1.-abs(n.y);
  float down=max(-n.y,0.);
  float wall=field.r*.625*low;
  float enclosure=field.g*low;
  float canopy=cover.r*(1.-smoothstep(3.,16.,height));
  float road=field.b*low;
  float sand=smoothstep(.07,.85,cover.b)*low;
  // Keep the indirect term responsive to the active preset. Use the same
  // directional irradiance, integrated over a horizontal diffuse reflector.
  vec3 beam=directionalLights[0].color;
  float altitude=max(0.,(directionalLights[0].direction*mat3(viewMatrix)).y);
  vec3 source=vec3(.48,.52,.59)+beam*(.115+.16*altitude);
  float groundView=.12+.61*lateral+.84*down;
  float skyLoss=min(.72,.67*enclosure+.28*canopy+.56*shelter);
  vec3 fill=sky*(1.-skyLoss);
  // Light plaster sends more energy back across the street than asphalt.
  vec3 reflected=vec3(1.,.927,.804)*wall*(.78+.22*lateral);
  reflected+=groundView*(sand*vec3(.32,.221,.114)+road*vec3(.070,.068,.065));
  reflected+=canopy*vec3(.087,.151,.058)*(.68+.32*lateral);
  reflected+=shelter*vec3(.11,.086,.061);
  fill+=albedo*source*reflected*(1.-.23*enclosure);
  return mix(sky,fill,indirectLevel);
 }
`

const recess=`
 // encodedBay is interpolated along the actual balcony-bearing front.
 // Its sign selects the alternating bay parity used by buildings.js.
 float shelter=0.;
 if(edgeHeight>0.&&edgeHeight<650.&&abs(giNormal.y)<.3){
  float clearance=max(0.,edgeHeight-sitePosition.y);
  shelter=.74*(1.-smoothstep(0.,.82,clearance));
  if(abs(encodedBay)>.5){
   float storey=edgeHeight/max(1.,floor(edgeHeight/3.25+.5));
   float toSlab=storey-mod(max(sitePosition.y,0.),storey);
   float phase=(abs(encodedBay)-1.)+(encodedBay<0.?1.:0.);
   float lateralDistance=abs(mod(phase+.5,2.)-1.);
   float under=(1.-smoothstep(.29,.58,lateralDistance))*(1.-smoothstep(.02,1.48,toSlab));
   if(clearance>toSlab+.08)shelter=max(shelter,under);
  }
 }
`

export async function indirect(lite){
 const map=await new T.TextureLoader().loadAsync(new URL('./indirect.webp',import.meta.url).href)
 // The field varies smoothly. Limit resident texture size on low-memory devices.
 if(lite){
  const cv=document.createElement('canvas')
  cv.width=768;cv.height=1024
  cv.getContext('2d').drawImage(map.image,0,0,cv.width,cv.height)
  map.image=cv
 }
 map.flipY=false
 // Linear data, north at the first row. Do not apply an sRGB transform.
 map.colorSpace=T.NoColorSpace
 const level={value:1}
 function bind(shader,kind,context){
  const city=kind==='city'
  Object.assign(shader.uniforms,{indirectLevel:level,bounceMap:{value:map}})
  // Ground and city already use the weather shader's exposure map.
  if(kind==='plant'){
   shader.uniforms.exposureMap={value:context}
   shader.fragmentShader='uniform sampler2D exposureMap;\n'+shader.fragmentShader
  }
  const vary=city?'varying float encodedBay;':'varying vec3 giPoint;'
  const assignment=city?'encodedBay=bayCoord*.01;':kind==='plant'?
   'giPoint=(instanceMatrix*vec4(position,1.)).xyz;':'giPoint=position;'
  shader.vertexShader=(city?'attribute float bayCoord;':'')+vary+'\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\n'+assignment)
  shader.fragmentShader=vary+'\n'+shader.fragmentShader
   .replace('void main() {',transport+'\nvoid main() {')
   .replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 giNormal=inverseTransformDirection(normal,viewMatrix);
    ${city?recess:'float shelter=0.;'}
    reflectedLight.indirectDiffuse=indirectDiffuse(reflectedLight.indirectDiffuse,
     material.diffuseColor,${city?'sitePosition':'giPoint'},giNormal,shelter);
   `)
 }
 return {bind,set(v){if(Number.isFinite(v))level.value=T.MathUtils.clamp(v,0,1)},dispose(){map.dispose()}}
}
