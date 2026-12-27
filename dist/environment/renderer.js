import {wind} from './wind.js'
import {living} from './living.js'
import {atmosphere} from './atmosphere.js'
import {waterSystem} from './water.js'
import {lighting} from './lighting.js'
import {library} from './materials.js'
import {foliage,plantingData} from './foliage.js'
import {terrain,terrainData} from './terrain.js'
import * as T from '../vendor/three.module.min.js'
import {city,traffic,roadData,venues} from './scene.js'

export async function create(host,data,onLoss){
 const canvas=document.createElement('canvas')
 canvas.style.pointerEvents='none'
 canvas.setAttribute('aria-hidden','true')
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
 if(!gl)throw Error('WebGL 2 unavailable')
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
 const scene=new T.Scene(),rideCamera=new T.PerspectiveCamera(),mapCamera=new T.OrthographicCamera()
 let camera=mapCamera
 const matrix=new T.Matrix4(),frustum=new T.Frustum()
 let failed=false,materials,light,ocean,plants
 renderer.debug.onShaderError=(gl,p,v,f)=>{failed=true;console.error(gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f))}
 function dispose(){
  canvas.remove()
  scene.traverse(o=>{
   o.geometry?.dispose()
   o.material?.map?.dispose()
   o.material?.dispose()
   if(o.isInstancedMesh)o.dispose()
  })
  plants?.dispose()
  ocean?.dispose()
  light?.dispose()
  materials?.dispose()
  renderer.dispose()
 }
 try{
  const lite=renderer.capabilities.maxTextureSize<4096||navigator.deviceMemory<=4
  light=lighting(scene,renderer,lite)
  const air=atmosphere(light,lite)
  const [roads,surface,rows,surfaces]=await Promise.all([roadData(),terrainData(lite),plantingData(),library(renderer,scene,lite,air)])
  materials=surfaces
  materials.ao.prepare(data.region,roads,rows)
  const breeze=wind()
  ocean=await waterSystem(renderer,scene,light,lite,data.region.coast,breeze)
  const ground=terrain(scene,data,surface,materials,ocean,air)
  const update=city(scene,data,roads,materials.city,materials.ao),drive=traffic(scene,data,materials.ao)
  plants=foliage(scene,rows,ground.height,materials,breeze)
  const animate=living(scene,data.region,breeze)
  const showVenues=venues(scene,data.activities,materials.city)
  host.before(canvas)
  canvas.addEventListener('webglcontextlost',onLoss,{once:true})
  let width,height,amount=1,slow=0,last=0,scale=1
  return {dispose,setAerial:air.setAerial,setBloom:light.setBloom,setWind:breeze.set,setAtmosphere:air.set,setShafts:air.setShafts,setWater:ocean.set,setReflections:ocean.setReflections,setTranslucency:materials.setTranslucency,setAO:materials.ao.set,setIndirect:materials.setIndirect,setLighting:light.set,setShadows:light.setShadows,setWeathering:materials.setWeathering,setMaterials:materials.set,compressed:materials.compressed,get camera(){return camera},stats:renderer.info.render,
   plants,setFoliage:plants.setDetail,height:ground.height,setGrain:ground.setGrain,
   setTerrain(v){ground.setDetail(v);plants.ground()},
   setDetail(v){amount=Math.min(1,Math.max(0,v))},
   draw({W,H,F,k,X,Y,cam,perspective,tilt,clock,still,angle,events,moving}){
    if(!W||!H)return false
    showVenues(events)
    const now=performance.now()
    if(moving&&last){
     slow=Math.max(0,slow+(now-last>38?1:-1))
     if(slow>=8&&scale>.65){scale*=.8;slow=0;width=0}
    }
    last=moving?now:0
    if(width!==W||height!==H){
     width=W;height=H
     renderer.setPixelRatio(Math.min(devicePixelRatio,1.65)*scale)
     renderer.setSize(W,H,false)
    }
    // Browsing translates the entire tilted scene at a fixed scale. During
    // the ride the original off-axis perspective provides forward depth.
    camera=perspective?rideCamera:mapCamera
    const d=perspective?F/k:2*H/k,back=d*Math.sin(tilt)
    camera.position.set(cam.x-back*Math.sin(angle),d*Math.cos(tilt),cam.y+back*Math.cos(angle))
    camera.rotation.set(tilt-Math.PI/2,-angle,0,'YXZ')
    if(perspective){
     camera.aspect=W/H;camera.fov=2*Math.atan(H/(2*F))*180/Math.PI
     camera.near=d*.119;camera.far=d*5+500
     camera.updateProjectionMatrix()
     camera.projectionMatrix.elements[8]=1-2*X/W
     camera.projectionMatrix.elements[9]=2*Y/H-1
    }else{
     camera.left=-X/k;camera.right=(W-X)/k
     camera.top=Y/k;camera.bottom=(Y-H)/k
     camera.near=.1;camera.far=2*d+100
     camera.updateProjectionMatrix()
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    ground.update(cam,frustum,scale)
    const pending=update(cam,frustum,amount*scale)
    air.update(camera)
    light.update(camera,cam,k,scale)
    plants.update(cam,frustum,camera,scale,light.reach)
    materials.ao.update(cam)
    breeze.update(clock,still)
    animate(clock,cam)
    drive(clock,cam,frustum)
    ocean.update(camera,clock,scale)
    renderer.render(scene,camera)
    if(failed||gl.isContextLost())throw Error('3D rendering unavailable')
    return pending
   }}
 }catch(e){dispose();throw e}
}
