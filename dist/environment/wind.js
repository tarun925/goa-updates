import * as T from '../vendor/three.module.min.js'

// Local east/south metres. The onshore breeze travels slightly north of east.
export const direction=new T.Vector2(.91,-.4146).normalize()
export function wind(){
 const time={value:0},strength={value:0},drift={value:new T.Vector2()}
 let level=1
 function update(t,still){
  time.value=t
  // Integral of the shared velocity envelope, so a gust never reverses phase.
  const travel=t+.46*Math.sin(.43*t)+.31*Math.sin(.19*t)
  strength.value=still?0:level*(.76+.15*Math.cos(.43*t)+.05*Math.cos(.19*t))
  drift.value.copy(direction).multiplyScalar(still?0:travel*level)
 }
 function set(v){if(Number.isFinite(v))level=T.MathUtils.clamp(v,0,1)}
 function bind(material){
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-breeze'
  material.onBeforeCompile=function(s,r){
   compile.call(this,s,r)
   Object.assign(s.uniforms,{windTime:time,windStrength:strength,windDir:{value:direction}})
   s.vertexShader=`
    uniform float windTime,windStrength;
    uniform vec2 windDir;
    attribute float flex;
   `+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(flex>0. && windStrength>0.){
     vec2 origin=instanceMatrix[3].xz;
     float phase=windTime*1.63-dot(origin,windDir)*.31;
     float gust=.74+.26*sin(phase*.43+origin.y*.13);
     float flutter=sin(windTime*4.2+dot(position,vec3(7.,4.,11.))+origin.x);
     float bend=flex*windStrength*gust*(.64+.32*sin(phase)+.17*flutter);
     // Transform the world breeze back through the instance yaw and width.
     vec2 axis=instanceMatrix[0].xz;
     transformed.xz+=vec2(dot(axis,windDir),dot(instanceMatrix[2].xz,windDir))
       *bend*instanceMatrix[1].y/max(.0001,dot(axis,axis));
     transformed.y+=flex*.12*flutter*windStrength;
    }
   `)
  }
 }
 return {time,strength,drift,bind,set,update}
}
