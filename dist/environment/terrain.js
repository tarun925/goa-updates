import * as T from '../vendor/three.module.min.js'
import {Batch} from './mesh.js'

// Stage 02. Samples follow the same local east/south frame as region.js.
// The grid spacing is a rendering choice, not survey accuracy.
const X=-768,Z=-2176,W=3072,H=4096,cols=W/2+1,count=cols*(H/2+1)
const span=128, steps=span/2
const clamp=v=>Math.max(0,Math.min(1,v))

export async function terrainData(lite){
 const r=await fetch(new URL('./terrain.bin',import.meta.url))
 if(!r.ok)throw Error('Terrain unavailable')
 const bytes=new Int8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 const field=heightField(bytes)
 const map=await new T.TextureLoader().loadAsync(new URL(lite?'./ground-lite.webp':'./ground.webp',import.meta.url).href)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=1
 return {field,map}
}

export function heightField(bytes){
 if(bytes.length!==count*2)throw Error('Invalid terrain grid')
 function post(i,detail){
  return (bytes[i]+detail*bytes[i+count])*.01
 }
 function sample([x,z],detail=1){
  const u=(x-X)*.5,v=(z-Z)*.5
  if(u<0||v<0||u>=W/2||v>=H/2)return 0
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=j*cols+i
  // Same NW-SE diagonal as the dense mesh.
  return post(n,detail)*(1-Math.max(a,b))+post(n+cols+1,detail)*Math.min(a,b)
   +post(n+(a>b?1:cols),detail)*Math.abs(a-b)
 }
 return {sample,post,bytes}
}

// Keep identical outer edge samples at both resolutions. A coarse cell may
// never skip a transition to engineered grade. Its neighbours share its rim.
export function patch(field,x,z,fine,detail){
 const {bytes,post}=field,base=(x-X)/2+(z-Z)/2*cols
 const positions=[],indices=[],uv=[],lookup=new Uint16Array((steps+1)**2)
 function point(i,j){
  const k=j*(steps+1)+i
  if(!lookup[k]){
   const u=x+i*2,v=z+j*2
   positions.push(u,post(base+i+j*cols,detail),v)
   uv.push((u-X+.5)/W,1-(v-Z+.5)/H)
   lookup[k]=positions.length/3
  }
  return lookup[k]-1
 }
 function quad(i,j,d){
  const a=point(i,j),b=point(i+d,j),c=point(i+d,j+d),e=point(i,j+d)
  indices.push(a,e,c,a,c,b)
 }
 const stride=steps/4,locked=new Uint8Array(stride*stride)
 for(let j=0;j<steps;j+=4)for(let i=0;i<steps;i+=4){
  const start=base+i+j*cols
  let constant=true,grade=false
  for(let b=0;b<=4;b++)for(let a=0;a<=4;a++){
   const n=start+a+b*cols
   if(bytes[n]!==bytes[start]||bytes[n+count]!==bytes[start+count])constant=false
   if(!bytes[n]&&!bytes[n+count])grade=true
  }
  // Type 1 is planar, 2 requires dense sampling, 0 allows simplification.
  locked[(j*stride+i)/4]=constant?1:fine||grade?2:0
 }
 for(let j=0;j<steps;j+=4)for(let i=0;i<steps;i+=4){
  const k=(j*stride+i)/4
  if(locked[k]===1){quad(i,j,4);continue}
  if(locked[k]===2){
   for(let b=0;b<4;b++)for(let a=0;a<4;a++)quad(i+a,j+b,1)
   continue
  }
  const top=j===0||locked[k-stride]===2,bottom=j===steps-4||locked[k+stride]===2
  const left=i===0||locked[k-1]===2,right=i===steps-4||locked[k+1]===2
  if(!(top||bottom||left||right)){quad(i,j,4);continue}
  // Stitch coarse cells only where their neighbours need 2 m samples.
  const mid=point(i+2,j+2)
  for(let a=0,d=top?1:4;a<4;a+=d)indices.push(mid,point(i+a+d,j),point(i+a,j))
  for(let a=0,d=bottom?1:4;a<4;a+=d)indices.push(mid,point(i+a,j+4),point(i+a+d,j+4))
  for(let a=0,d=left?1:4;a<4;a+=d)indices.push(mid,point(i,j+a),point(i,j+a+d))
  for(let a=0,d=right?1:4;a<4;a+=d)indices.push(mid,point(i+4,j+a+d),point(i+4,j+a))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}

// Where a hard urban bank meets the estuary, connect its top to the water
// level without offsetting the OSM line. Only the river-facing side is drawn.
function bank(coast,field){
 const b=new Batch()
 for(let i=1;i<coast.length;i++){
  const [x,z]=coast[i-1],[u,v]=coast[i]
  const steps=Math.ceil(Math.hypot(u-x,v-z)/1.8)
  let a=[x,z],h=field.sample(a,0)
  for(let j=1;j<=steps;j++){
   const c=[x+(u-x)*j/steps,z+(v-z)*j/steps],k=field.sample(c,0)
   if(Math.max(h,k)>-1.19){
    const color=['#837565','#817263','#786e61','#897964'][(i+j*7)%4]
    b.quad([a[0],-1.2,a[1]],[c[0],-1.2,c[1]],[c[0],k,c[1]],[a[0],h,a[1]],color)
   }
   a=c;h=k
  }
 }
 const mesh=b.finish()
 mesh.material=mesh.material.clone()
 mesh.material.side=T.FrontSide
 mesh.renderOrder=-8
 return mesh
}

export function terrain(scene,{water,region},{map,field},library,ocean,air){
 let detail=1
 const grain={value:1}
 const material=new T.MeshLambertMaterial({map,depthWrite:false})
 // Small-scale grain stays in world space and fades at subpixel scales.
 material.onBeforeCompile=s=>{
  s.uniforms.grain=grain
  s.fragmentShader='uniform float grain;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 metres=vMapUv*vec2(3072.,4096.);
   float sizeM=max(length(dFdx(metres)),length(dFdy(metres)));
   vec3 q=fract(floor(metres.xyx*4.)*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   float speckle=fract((q.x+q.y)*q.z)-.5;
   diffuseColor.rgb*=1.+grain*.19*speckle*(1.-smoothstep(.12,.62,sizeM));
   vec2 border=min(vMapUv,1.-vMapUv)*vec2(3072.,4096.);
   diffuseColor.rgb=mix(vec3(.394,.425,.245),diffuseColor.rgb,smoothstep(0.,28.,min(border.x,border.y)));
  `)
  library?.ground(s)
  ocean?.bind(s,true)
  air?.bind(s)
 }
 const backdrop=new Batch()
 backdrop.cap([[-8000,-8000],[8000,-8000],[8000,8000],[-8000,8000]],-2,'#abb18e')
 const outer=backdrop.finish()
 outer.material=outer.material.clone()
 outer.material.depthWrite=false
 outer.renderOrder=-12
 scene.add(outer)
 // Draw the original vector estuary over the feathered land surface. Using the
 // polygon rather than thresholding the grid preserves every shoreline vertex.
 const batch=new Batch()
 batch.cap(water,-1.2,'#559caa')
 const river=batch.finish()
 const shoreUV=[],p=river.geometry.attributes.position
 for(let i=0;i<p.count;i++)shoreUV.push((p.getX(i)-X+.5)/W,1-(p.getZ(i)-Z+.5)/H)
 river.geometry.setAttribute('uv',new T.Float32BufferAttribute(shoreUV,2))
 river.material=new T.MeshLambertMaterial({map,side:T.DoubleSide,depthWrite:false,depthTest:false})
 river.material.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 border=min(vMapUv,1.-vMapUv)*vec2(3072.,4096.);
   diffuseColor.rgb=mix(vec3(.093,.323,.366),diffuseColor.rgb,smoothstep(0.,28.,min(border.x,border.y)));
  `)
  ocean?.bind(s,false)
  air?.bind(s,true)
 }
 river.receiveShadow=true
 river.renderOrder=-9
 const edge=bank(region.coast,field)
 edge.material.onBeforeCompile=s=>air?.bind(s)
 scene.add(river,edge)
 const tiles=[],flat=[],coords=[]
 for(let z=Z;z<Z+H;z+=span)for(let x=X;x<X+W;x+=span){
  const base=(x-X)/2+(z-Z)/2*cols
  let variable=false
  for(let b=0;b<=steps&&!variable;b++)for(let a=0;a<=steps;a++){
   const n=base+b*cols+a
   if(field.bytes[n]!==field.bytes[base]||field.bytes[n+count]){variable=true;break}
  }
  if(!variable){
   for(const [u,v] of [[x,z],[x,z+span],[x+span,z+span],[x,z],[x+span,z+span],[x+span,z]]){
    flat.push(u,field.post(base,detail),v);coords.push((u-X+.5)/W,1-(v-Z+.5)/H)
   }
  }else tiles.push({x,z,box:new T.Box3(new T.Vector3(x,-2,z),new T.Vector3(x+span,1,z+span))})
 }
 const plane=new T.BufferGeometry()
 plane.setAttribute('position',new T.Float32BufferAttribute(flat,3))
 plane.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 plane.computeVertexNormals()
 const city=new T.Mesh(plane,material)
 city.receiveShadow=true
 city.renderOrder=-10
 scene.add(city)
 function remove(t){
  if(t.mesh){scene.remove(t.mesh);t.mesh.geometry.dispose();t.mesh=null}
 }
 function update(cam,frustum,scale){
  for(const t of tiles){
   const distance=Math.hypot(cam.x-t.x-span/2,cam.y-t.z-span/2)
   if(!frustum.intersectsBox(t.box)){
    if(t.mesh)t.mesh.visible=false
    if(distance>740)remove(t)
    continue
   }
   const fine=detail>0&&distance<((t.fine?180:155)*scale*detail+75)&&cam.zoom>1.1
   if(!t.mesh||fine!==t.fine){
    remove(t)
    t.mesh=new T.Mesh(patch(field,t.x,t.z,fine,detail),material)
    t.mesh.receiveShadow=true;t.mesh.renderOrder=-10;t.fine=fine
    scene.add(t.mesh)
   }
   t.mesh.visible=true
  }
 }
 function setDetail(value){
  if(!Number.isFinite(value)||detail===clamp(value))return
  detail=clamp(value)
  for(const t of tiles)remove(t)
 }
 return {update,setDetail,height:p=>field.sample(p,detail),
  setGrain(value){if(Number.isFinite(value))grain.value=clamp(value)}}
}
