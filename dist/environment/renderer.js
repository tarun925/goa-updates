import {terrain,terrainData} from './terrain.js'
import * as T from '../vendor/three.module.min.js'
import {city,traffic,trees,roadData,venues} from './scene.js'

export async function create(host,data,onLoss){
 const canvas=document.createElement('canvas')
 canvas.style.pointerEvents='none'
 canvas.setAttribute('aria-hidden','true')
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
 if(!gl)throw Error('WebGL 2 unavailable')
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const matrix=new T.Matrix4(),frustum=new T.Frustum()
 let failed=false
 renderer.debug.onShaderError=()=>{failed=true}
 function dispose(){
  canvas.remove()
  scene.traverse(o=>{
   o.geometry?.dispose()
   o.material?.map?.dispose()
   o.material?.dispose()
   if(o.isInstancedMesh)o.dispose()
  })
  renderer.dispose()
 }
 try{
  const lite=renderer.capabilities.maxTextureSize<4096||navigator.deviceMemory<=4
  const [roads,surface]=await Promise.all([roadData(),terrainData(lite)])
  const ground=terrain(scene,data,surface)
  const sun=new T.DirectionalLight(0xfff2de,1.83)
  sun.position.set(-5,9,4)
  scene.add(sun,new T.HemisphereLight(0xfffcfa,0xd3c6b9,1.77))
  const update=city(scene,data,roads),drive=traffic(scene,data)
  const plant=trees(scene,data)
  plant(ground.height)
  const showVenues=venues(scene,data.activities)
  host.before(canvas)
  canvas.addEventListener('webglcontextlost',onLoss,{once:true})
  let width,height,amount=1,slow=0,last=0,scale=1
  return {dispose,camera,stats:renderer.info.render,
   height:ground.height,setGrain:ground.setGrain,
   setTerrain(v){ground.setDetail(v);plant(ground.height)},
   setDetail(v){amount=Math.min(1,Math.max(0,v))},
   draw({W,H,F,k,X,Y,cam,tilt,clock,angle,events,moving}){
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
    // Match map.js off-axis pinhole projection, including its asymmetric centre.
    const d=F/k,back=d*Math.sin(tilt)
    camera.position.set(cam.x-back*Math.sin(angle),d*Math.cos(tilt),cam.y+back*Math.cos(angle))
    camera.rotation.set(tilt-Math.PI/2,-angle,0,'YXZ')
    camera.aspect=W/H;camera.fov=2*Math.atan(H/(2*F))*180/Math.PI
    camera.near=d*.119;camera.far=d*5+500
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8]=1-2*X/W
    camera.projectionMatrix.elements[9]=2*Y/H-1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    ground.update(cam,frustum,scale)
    const pending=update(cam,frustum,amount*scale)
    drive(clock,cam)
    renderer.render(scene,camera)
    if(failed||gl.isContextLost())throw Error('3D rendering unavailable')
    return pending
   }}
 }catch(e){dispose();throw e}
}
