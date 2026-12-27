import * as T from '../vendor/three.module.min.js'

// Offline masks use the Stage 02 terrain origin. Row zero is north.
async function streets(lite){
 const r=await fetch(new URL('./wear.bin',import.meta.url))
 if(!r.ok)throw Error('Road wear data unavailable')
 const bytes=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 const W=3072,H=4096,end=W*H
 const records=JSON.parse(new TextDecoder().decode(bytes.subarray(end)))
 let mask=bytes.subarray(0,end)
 if(lite){
  mask=new Uint8Array(end/4)
  for(let y=0,k=0;y<H;y+=2)for(let x=0;x<W;x+=2){
   const i=y*W+x
   mask[k++]=(bytes[i]+bytes[i+1]+bytes[i+W]+bytes[i+W+1]+2)>>2
  }
 }
 const street=new T.DataTexture(mask,lite?W/2:W,lite?H/2:H,T.RedFormat)
 street.minFilter=street.magFilter=T.LinearFilter
 street.needsUpdate=true
 return {street,records}
}

const shared=`
 uniform sampler2D exposureMap;
 uniform vec3 weatherAmount;
 vec2 site(vec2 p){return (p+vec2(768.,2176.))/vec2(3072.,4096.);}
 float cloud(vec2 p){return clamp(.5+4.4*(finishAt(p,0).a-.67),0.,1.);}
`
const city=`
 uniform sampler2D streetMask;
 varying vec3 sitePosition;
 flat in float edgeHeight;
 vec3 patina(vec3 albedo,int id,vec2 uv,vec3 n){
  vec2 p=sitePosition.xz;
  float y=sitePosition.y;
  vec3 location=texture(exposureMap,site(p)).rgb;
  float shade=1.-smoothstep(-.25,.6,dot(n,normalize(vec3(-5.,9.,4.))));
  vec3 result=albedo;
  if(id==5){
   float track=texture(streetMask,site(p)).r-.502;
   float dust=max(track,0.)*(.31+.43*cloud(p*.64));
   result*=1.+min(track,0.)*.32;
   result=mix(result,vec3(.245,.192,.138),dust);
   result=mix(result,vec3(.64,.49,.31),dust*location.b*.94);
  }else if(id==7){
   float abrasion=cloud(p*.57)*.64+cloud(p*1.9)*.36;
   result*=.97-.31*smoothstep(.35,.9,abrasion);
  }else if(id==1){
   // Stable colour per course and tile in the existing roof frame.
   vec2 tile=floor(uv*vec2(5.,3.333333));
   vec3 seed=fract(tile.xyx*vec3(.1031,.103,.0973));
   seed+=dot(seed,seed.yzx+33.33);
   float fired=fract((seed.x+seed.y)*seed.z);
   result*=1.+(fired-.5)*.21;
   result=mix(result,vec3(.54,.225,.12),.13*cloud(uv*.24));
  }else if(edgeHeight>650.){
   // Only the thin leading edges of balcony slabs.
   if(abs(n.y)<.1)result*=.94-.23*smoothstep(.55,.85,cloud(uv*2.));
  }else if(edgeHeight>0.&&abs(n.y)<.15){
   float down=max(0.,edgeHeight-y);
   float age=.23+.77*cloud(p*.034);
   float runoff=smoothstep(.49,.84,cloud(uv*vec2(2.6,.115)));
   float stain=(1.-smoothstep(0.,.37,down))*.17;
   stain+=runoff*(1.-smoothstep(.08,2.6,down))*.23;
   float chips=smoothstep(.81,.99,cloud(uv*3.3));
   float fade=(1.-shade*.61)*cloud(uv*.29)*.16;
   result=mix(result,vec3(.88,.77,.61),age*fade);
   result*=1.-age*(stain+.16*chips+.05*runoff);
   float damp=shade*(.28+.72*location.r)*(1.-smoothstep(.02,.65,y));
   float moss=smoothstep(.37,.73,cloud(uv*.89));
   result=mix(result,vec3(.104,.132,.047),damp*(.14+.41*moss));
  }
  return mix(albedo,result,(id==5||id==7)?weatherAmount.y:weatherAmount.x);
 }
`
const ground=`
 uniform sampler2D litter;
 vec3 scatter(vec3 base,vec2 p,float pixel){
  vec3 location=texture(exposureMap,site(p)).rgb;
  float shade=location.r;
  float variegation=(cloud(p*.28)-.5)*(1.-.88*location.b);
  vec3 grass=base*(1.+vec3(.29,.15,.08)*variegation-.05*shade);
  vec3 debris=texture(litter,p/12.).rgb;
  vec3 alt=texture(litter,mat2(.8,.6,-.6,.8)*p/14.).rgb;
  float nearField=1.-smoothstep(.04,.28,pixel);
  grass=mix(grass,vec3(.29,.13,.038),nearField*shade*(debris.r+.6*alt.r)*.86);
  grass=mix(grass,vec3(.227,.103,.031),nearField*smoothstep(.35,.89,location.g)*debris.g*.94);
  grass=mix(grass,vec3(.16,.137,.102),nearField*alt.b*.6);
  return mix(base,grass,weatherAmount.z);
 }
`

// One instanced pass for flat, purely decorative marks on the carriageway.
// Top faces at street grade use depth bias rather than floating quads.
function roadDetails(records,wear){
 const geometry=new T.PlaneGeometry()
 geometry.rotateX(-Math.PI/2)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  uniforms:{wear},
  vertexShader:`
   attribute float kind;
   varying vec2 st;
   flat out int styleId;
   varying float visibility;
   void main(){
    st=uv;styleId=int(kind);
    vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
    visibility=isOrthographic?1.:1.-smoothstep(42.,90.,-v.z);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   uniform float wear;
   varying vec2 st;
   flat in int styleId;
   varying float visibility;
   void main(){
    vec2 q=abs(st-.5);
    float px=max(fwidth(st.x),fwidth(st.y));
    float alpha=wear*visibility*(1.-smoothstep(.06,.28,px));
    vec3 shade=vec3(.041,.043,.042);
    if(styleId==0){
     float slots=step(.26,fract(st.x*11.))*step(q.y,.32)*step(q.x,.43);
     shade=mix(vec3(.133,.121,.105),vec3(.018),slots);
     alpha*=.78;
    }else if(styleId==1){
     float d=length(q);
     alpha*=.84*(1.-smoothstep(.46,.49,d));
     float rim=smoothstep(.38,.41,d);
     shade=vec3(.085+.022*sin(st.x*62.)*cos(st.y*62.)-.058*rim);
    }else if(styleId==2){
     float border=max(q.x,q.y)+.009*sin(st.x*55.+st.y*82.);
     alpha*=.34*(1.-smoothstep(.443,.49,border));
    }else{
     float joint=abs(st.y-.5-.12*sin(15.*st.x)-.037*sin(61.*st.x)-.024*sin(115.*st.x));
     alpha*=.59*(1.-smoothstep(.012,.046+px,joint))*(1.-smoothstep(.37,.5,q.x));
    }
    gl_FragColor=vec4(shade,alpha);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.InstancedMesh(geometry,material,records.length)
 const m=new T.Object3D(),kinds=[]
 records.forEach(([k,x,z,a,l,w],i)=>{
  m.position.set(x,0,z);m.rotation.y=-a;m.scale.set(l,1,w);m.updateMatrix()
  mesh.setMatrixAt(i,m.matrix);kinds.push(k)
 })
 geometry.setAttribute('kind',new T.InstancedBufferAttribute(new Uint8Array(kinds),1))
 return mesh
}

export async function weather(scene,lite){
 const loader=new T.TextureLoader()
 const [{street,records},exposure,litter]=await Promise.all([
  streets(lite),loader.loadAsync(new URL('./exposure.webp',import.meta.url).href),
  loader.loadAsync(new URL('./litter.webp',import.meta.url).href)])
 exposure.flipY=false
 litter.wrapS=litter.wrapT=T.RepeatWrapping
 const weatherAmount={value:new T.Vector3(1,1,1)}
 const wear={value:1},details=roadDetails(records,wear)
 scene.add(details)
 function bind(s,code){
  Object.assign(s.uniforms,{weatherAmount,exposureMap:{value:exposure}})
  s.fragmentShader=s.fragmentShader.replace('void main() {',shared+code+'\nvoid main() {')
 }
 return {
  exposure,
  city(s){
   bind(s,city)
   s.uniforms.streetMask={value:street}
   s.vertexShader='attribute float weatherEdge; varying vec3 sitePosition; flat out float edgeHeight;\n'+
    s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     sitePosition=position;edgeHeight=weatherEdge*.01;
    `)
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    diffuseColor.rgb=patina(diffuseColor.rgb,layerId,localMetres,normalize(vNormal)*(gl_FrontFacing?1.:-1.)*mat3(viewMatrix));
    #include <roughnessmap_fragment>
   `)
  },
  ground(s){
   bind(s,ground)
   s.uniforms.litter={value:litter}
   s.fragmentShader=s.fragmentShader.replace('#include <alphamap_fragment>',`
    diffuseColor.rgb=scatter(diffuseColor.rgb,vec2(metres.x,4096.-metres.y)-vec2(768.5,2176.5),sizeM);
    #include <alphamap_fragment>
   `)
  },
  set(buildings,roads=buildings,ground=buildings){
   if(![buildings,roads,ground].every(Number.isFinite))return
   weatherAmount.value.set(buildings,roads,ground).clampScalar(0,1)
   wear.value=weatherAmount.value.y
   details.visible=wear.value>0
  },
  dispose(){street.dispose();exposure.dispose();litter.dispose()}
 }
}
