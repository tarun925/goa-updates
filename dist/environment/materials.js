import {leafLight} from './transmission.js'
import {occlusion} from './occlusion.js'
import {indirect} from './indirect.js'
import {soften} from './lighting.js'
import {weather} from './weather.js'
import * as T from '../vendor/three.module.min.js'

// Layer order and metre periods correspond to scripts/materials.py.
export const S=Object.freeze({concrete:0,roof:1,plaster:2,wash:3,laterite:4,asphalt:5,
 paver:6,stripe:7,sand:8,soil:9,grass:10,bark:11,glass:12,paint:13,metal:14,wood:15})
export const paint=(kind,tone)=>({kind,tone})

// Decode just the base level on mobile GPUs without S3TC. Let WebGL mip it.
export function unpack(bytes){
 const pixels=new Uint8Array(128*128*16*4),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const rgb=n=>[(n>>11)*255/31,((n>>5)&63)*255/63,(n&31)*255/31]
 for(let i=0;i<pixels.length/4;i+=16){
  const a=bytes[i],b=bytes[i+1],steps=a>b?7:5,alpha=[a,b]
  for(let j=1;j<steps;j++)alpha.push(a+(b-a)*j/steps)
  alpha.push(0,255)
  const c=rgb(d.getUint16(i+8,true)),e=rgb(d.getUint16(i+10,true))
  const mix=t=>c.map((v,k)=>v+(e[k]-v)*t)
  const colors=[c,e,mix(1/3),mix(2/3)],indices=d.getUint32(i+12,true)
  const origin=(i>>9)*512+((i>>4)%32)*4
  for(let j=0;j<16;j++){
   const p=(origin+(j>>2)*128+j%4)*4
   pixels.set(colors[(indices>>>(2*j))&3],p)
   pixels[p+3]=alpha[(d.getUint32(i+2+(j>>3)*3,true)>>>((j%8)*3))&7]
  }
 }
 return pixels
}

async function array(renderer){
 const r=await fetch(new URL('./surfaces.bin',import.meta.url))
 if(!r.ok)throw Error('Missing surface library')
 const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(bytes.length!==349952)throw Error('Invalid BC3 data')
 let map
 if(renderer.extensions.has('WEBGL_compressed_texture_s3tc')){
  const levels=[]
  let start=0
  for(let n=128;n>=1;n>>=1){
   const end=start+16*Math.max(n,4)**2
   levels.push({data:bytes.subarray(start,end),width:n,height:n,depth:16})
   start=end
  }
  map=new T.CompressedArrayTexture(levels,128,128,16,T.RGBA_S3TC_DXT5_Format,T.UnsignedByteType)
 }else{
  map=new T.DataArrayTexture(unpack(bytes),128,128,16)
  map.generateMipmaps=true
 }
 map.wrapT=map.wrapS=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter
 map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),2)
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

async function surroundings(){
 const image=new Image()
 image.src=new URL('./reflection.webp',import.meta.url).href
 await image.decode()
 const faces=Array.from({length:6},(_,i)=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const ctx=canvas.getContext('2d')
  ctx.translate(0,192);ctx.scale(1,-1)
  ctx.drawImage(image,i%3*192,Math.floor(i/3)*192,192,192,0,0,192,192)
  return canvas
 })
 const cube=new T.CubeTexture(faces)
 cube.colorSpace=T.SRGBColorSpace
 cube.needsUpdate=true
 return cube
}

const common=`
 uniform highp sampler2DArray finishes;
 uniform float strength;
 const float period[16]=float[16](1.5,1.2,1.5,1.5,1.2,.96,1.2,.64,.8,1.1,.8,.94,2.,.8,.8,.86);
 vec4 finishAt(vec2 p,int id){
  return texture(finishes,vec3(p/period[id],float(id)));
 }
 // Second, rotated octave breaks up wear without warping regular masonry courses.
 vec4 surfaceAt(vec2 p,int id){
  vec4 a=finishAt(p,id);
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  float dirt=finishAt(q*.137,0).a-.67;
  if(id==0||id==2||id==3||id==5||id==8||id==9||id==10){
   vec4 b=finishAt(q*.72,id);
   b.rg=mat2(.8,-.6,.6,.8)*(b.rg-.5)+.5;
   a=mix(a,b,.38);
  }
  a.a*=1.+dirt*(id==12?.15:1.45);
  return a;
 }
 float matte(vec4 a){
  vec2 slope=2.*a.rg-1.;
  return mix(1.,a.a/.67*(1.+dot(slope,vec2(-.45,.36))*(1.2-.4*a.b)),strength);
 }
`

export async function library(renderer,scene,lite,air){
 const [map,cube,aging,bounce]=await Promise.all([array(renderer),surroundings(),weather(scene,lite),indirect(lite)])
 const ao=occlusion(lite)
 const strength={value:1}
 function bind(s){
  soften(s)
  Object.assign(s.uniforms,{finishes:{value:map},strength})
  s.fragmentShader=common+s.fragmentShader
 }
 const city=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 city.onBeforeCompile=s=>{
  bind(s)
  s.uniforms.streetProbe={value:cube}
  s.vertexShader=`
   attribute float surface;
   flat out int layerId;
   flat out vec3 axisU,axisV;
   out vec2 localMetres;
  `+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   layerId=int(surface);
   vec3 n=normal.y<0.?-normal:normal;
   axisU=abs(n.y)>.9999?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x));
   axisV=cross(n,axisU);
   localMetres=vec2(dot(position,axisU),dot(position,axisV));
  `)
  s.fragmentShader=`
   flat in int layerId;
   flat in vec3 axisU,axisV;
   in vec2 localMetres;
   uniform samplerCube streetProbe;
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec4 finishSample=surfaceAt(localMetres,layerId);
   // Vary turf inside the existing island only. Break up the uniform surface.
   if(layerId==10){
    float radius=length(localMetres-vec2(10.8,.34));
    float bed=1.-smoothstep(4.,5.6,radius)+1.-smoothstep(.63,1.35,abs(radius-12.5));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.69,.47),bed);
   }
   float coverage=max(length(dFdx(localMetres)),length(dFdy(localMetres)));
   float resolved=1.-smoothstep(.22,1.7,coverage);
   diffuseColor.rgb*=mix(1.,finishSample.a/.67,strength*(.44+.56*resolved));
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(1.,max(layerId==12?.24:.36,finishSample.b),strength);
  `).replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   metalnessFactor=strength*(layerId==14?.82:0.);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 tilt=(finishSample.rg*2.-1.)*strength*resolved*(layerId==12?.06:1.);
   normal=normalize(normal+mat3(viewMatrix)*(axisU*tilt.x+axisV*tilt.y));
  `).replace('#include <opaque_fragment>',`
   if(layerId==12||layerId==14){
    vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),4.);
    vec3 reflection=textureLod(streetProbe,ray,layerId==12?2.15:4.).rgb;
    outgoingLight=mix(outgoingLight,reflection,strength*(layerId==12?.18+.28*grazing:.44));
   }
   #include <opaque_fragment>
  `)
  aging.city(s)
  bounce.bind(s,'city')
  ao.bind(s,true)
  air?.bind(s)
 }
 function ground(s){
  bind(s)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 hue=diffuseColor.rgb;
   float beach=smoothstep(.43,.72,hue.r);
   float grass=smoothstep(-.045,.038,hue.g-hue.r);
   // The baked terrain supplies the broad variation. Rotate the secondary grain.
   vec2 alt=mat2(.8,.6,-.6,.8)*metres*.76;
   vec4 soil=finishAt(alt,9);
   vec4 edge=mix(finishAt(metres,10),finishAt(metres,8),beach);
   diffuseColor.rgb*=matte(mix(soil,edge,.85*max(grass,beach)));
  `)
  aging.ground(s)
  bounce.bind(s,'ground')
  ao.bind(s,false)
 }
 const leaves=leafLight(lite)
 function trunks(material){
  material.onBeforeCompile=s=>{
   bind(s)
   s.vertexShader='attribute float stem; varying vec3 stemUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
    stemUV=vec3(p.x+.73*p.z,p.y,stem);
   `)
   s.fragmentShader='varying vec3 stemUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(stemUV.z>.5)diffuseColor.rgb*=matte(finishAt(stemUV.xy,11));
   `)
   bounce.bind(s,'plant',aging.exposure)
   leaves.bind(s)
   air?.bind(s)
  }
 }
 return {city,ground,trunks,ao,setTranslucency:leaves.set,setIndirect:bounce.set,setWeathering:aging.set,compressed:!!map.isCompressedArrayTexture,
  set(v){if(Number.isFinite(v))strength.value=T.MathUtils.clamp(v,0,1)},
  dispose(){ao.dispose();bounce.dispose();aging.dispose();map.dispose();cube.dispose();city.dispose()}}
}
