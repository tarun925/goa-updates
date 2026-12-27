// Test real light transforms independently of browser throughput.
import assert from 'node:assert/strict'
import * as T from '../dist/vendor/three.module.min.js'
import {lighting,presets,direction} from '../dist/environment/lighting.js'

for(const lite of [true,false]){
 const scene=new T.Scene(),renderer={shadowMap:{}},camera=new T.PerspectiveCamera()
 const lights=lighting(scene,renderer,lite)
 const sun=scene.children.find(o=>o.isDirectionalLight)
 assert.equal(sun.shadow.mapSize.x,lite?1024:2048)
 assert.equal(renderer.toneMapping,T.AgXToneMapping)
 const point={x:215,y:-237}
 let last=0
 for(const [key,preset] of Object.entries(presets)){
  if(key!=='day')lights.set(key)
  lights.update(camera,point,6,1)
  const v=sun.position.clone().sub(sun.target.position).normalize()
  assert(v.distanceTo(direction(preset))<1e-10)
  const tip=v.clone().multiplyScalar(-10/v.y)
  const length=Math.hypot(tip.x,tip.z)
  assert(length>last)
  if(key==='sunset')assert(tip.x>40&&Math.abs(tip.z)<7)
  last=length
  const right=new T.Vector3(v.z,0,-v.x).normalize()
  const c=sun.shadow.camera
  const step=(c.right-c.left)/sun.shadow.mapSize.x
  const old=sun.target.position.clone()
  lights.update(camera,{x:point.x+.31,y:point.y-.24},6,1)
  const shift=sun.target.position.clone().sub(old).dot(right)/step
  assert(Math.abs(shift-Math.round(shift))<1e-8)
  if(!lite)console.log(key,'10 m height projects',length.toFixed(2),'m')
 }
 lights.setShadows(-1);lights.update(camera,point,6,1)
 assert.equal(sun.shadow.intensity,0)
 lights.setShadows(2);lights.update(camera,point,6,1)
 assert.equal(sun.shadow.intensity,presets.sunset.opacity)
 lights.update(camera,point,.55,1)
 assert.equal(renderer.shadowMap.needsUpdate,false)
 assert.throws(()=>lights.set('unsupported'),RangeError)
 lights.dispose()
}
