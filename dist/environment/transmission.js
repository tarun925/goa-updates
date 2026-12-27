// Three r180 Lambert, one directional sun. Reuse its shadowed irradiance.
// No blending, extra samplers, depth passes or changes to cutout coverage.
export function leafLight(lite){
 const level={value:lite?.55:.8}
 function bind(shader){
  shader.uniforms.leafLevel=level
  shader.fragmentShader='uniform float leafLevel;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    vec4 blade=texture2D(map,vMapUv);
    diffuseColor*=vec4(blade.rrr,blade.a);
   `)
   .replace('#include <aomap_fragment>',`
    #if NUM_DIR_LIGHTS == 1
    if(leafLevel>0. && stemUV.z<.5){
     // geometryNormal is oriented towards the viewer on double-sided cards.
     float back=max(0.,-dot(geometryNormal,directionalLights[0].direction));
     float forward=max(0.,-dot(geometryViewDir,directionalLights[0].direction));
     forward*=forward;
     float vein=clamp(blade.b,0.,1.);
     float thinness=.54+.46*blade.r;
     // Old brown pinnae transmit much less than young green tissue.
     float green=smoothstep(-.045,.025,material.diffuseColor.g-material.diffuseColor.r);
     float scatter=leafLevel*thinness*(1.-.86*vein)*(.28+.72*green);
     float underside=max(0.,-giNormal.y);
     // Stage 06's last direct light already includes PCF canopy visibility.
     vec3 flux=directLight.color*material.diffuseColor*RECIPROCAL_PI;
     reflectedLight.directDiffuse+=flux*vec3(1.32,1.,.48)
       *scatter*back*(.31+.47*forward*forward);
     reflectedLight.indirectDiffuse*=1.+.105*scatter*underside;
     float rib=1.-.34*leafLevel*vein;
     reflectedLight.directDiffuse*=rib;
     reflectedLight.indirectDiffuse*=rib;
    }
    #endif
    #include <aomap_fragment>
   `)
 }
 return {bind,set(v){if(Number.isFinite(v))level.value=Math.min(1,Math.max(0,v))}}
}
