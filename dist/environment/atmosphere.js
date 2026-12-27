import * as T from '../vendor/three.module.min.js'

// One height-weighted optical path per visible surface. No fullscreen target,
// history or volume integration. The same world frame serves all camera modes.
const scatter=`
 if(airStrength>0. && cameraPosition.y>=0.){
  vec3 offsetAir=-vViewPosition*mat3(viewMatrix);
  float altitude=max(0.,cameraPosition.y+offsetAir.y);
  vec3 sightAir=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(offsetAir);
  float warmAir=1.-smoothstep(.19,.72,airSun.y);
  float facingSun=max(0.,dot(sightAir,airSun));
  float glowAir=facingSun*facingSun;
  glowAir*=glowAir;
  // Remove the elevated map camera's standoff from the optical path.
  // Orthographic overhead views have no far horizon.
  float ahead=max(0.,vViewPosition.z-airFocus);
  float pathAir=max(0.,ahead-36.)*smoothstep(36.,105.,ahead);
  float column=exp(-altitude*.031);
  float density=(.00046+.00031*warmAir)*(.51+.49*column);
  float fogAir=min(.31+.09*warmAir,1.-exp(-pathAir*density));
  float seaAir=AIR_WATER*(1.-exp(-pathAir*.0032))*.13*column;
  vec3 tintAir=mix(airHorizon,vec3(1.,.69,.43),warmAir*(.19+.35*glowAir));
  tintAir*=.74+.16*glowAir;
  // Apply depth compression before AgX in linear light. An elevated camera
  // subtracts the distance to its focus, keeping nearby asphalt crisp.
  float aerial=aerialLevel*airStrength*smoothstep(46.,490.,ahead);
  float grey=dot(outgoingLight,vec3(.2126,.7152,.0722));
  vec3 graded=mix(outgoingLight,vec3(grey),.29*aerial);
  float haze=(fogAir+seaAir)*airStrength;
  float horizon=smoothstep(260.,1140.,ahead)*aerial;
  tintAir=mix(tintAir,airHorizon,horizon);
  haze=mix(haze,1.,(1.-(1.-.18*aerial)*(1.-.88*horizon)));
  outgoingLight=mix(graded,tintAir,haze);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(AIR_SEA)
   // A single filtered visibility probe within the lower canopy. Changes
   // in sun direction and actual frond occlusion shape the highlight.
   float shaftMask=airShafts*glowAir*smoothstep(9.,45.,ahead)
    *(1.-smoothstep(95.,175.,ahead))*(1.-smoothstep(7.,25.,cameraPosition.y));
   if(shaftMask>.003 && receiveShadow){
    vec4 probe=airShadow*vec4(cameraPosition+offsetAir*.62,1.);
    DirectionalLightShadow shade=directionalLightShadows[0];
    float visibility=getShadow(directionalShadowMap[0],shade.shadowMapSize,
     shade.shadowIntensity,shade.shadowBias,shade.shadowRadius,probe);
    vec3 rayTint=mix(vec3(1.,.94,.79),vec3(1.,.67,.35),warmAir);
    outgoingLight+=rayTint*shaftMask*airStrength*(.013+.023*warmAir)
     *shade.shadowIntensity*smoothstep(.18,.98,visibility);
   }
  #endif
 }
`

export function atmosphere(light,lite){
 const airStrength={value:1},airShafts={value:lite?.45:.85},airFocus={value:0}
 const aerialLevel={value:1}
 const shared={aerialLevel,airStrength,airShafts,airFocus,airShadow:{value:light.shadowMatrix},
  airSun:light.sky.sunDir,airHorizon:light.sky.horizon}
 light.sky.airStrength=airStrength
 function bind(shader,sea=false){
  Object.assign(shader.uniforms,shared)
  shader.fragmentShader=`
   uniform float aerialLevel,airStrength,airShafts,airFocus;
   uniform vec3 airSun,airHorizon;
   uniform mat4 airShadow;
   #define AIR_WATER ${sea?'1.':'0.'}
   ${sea?'#define AIR_SEA':''}
  `+shader.fragmentShader.replace('#include <opaque_fragment>',scatter+'\n#include <opaque_fragment>')
 }
 const setter=u=>v=>{if(Number.isFinite(v))u.value=T.MathUtils.clamp(v,0,1)}
 return {bind,setAerial:setter(aerialLevel),set:setter(airStrength),setShafts:setter(airShafts),
  update(camera){
   const h=camera.position.y,down=camera.matrixWorldInverse.elements[6]
   airFocus.value=down>.05?h/down*(camera.isOrthographicCamera?1:T.MathUtils.smoothstep(h,25,130)):0
  }}
}
