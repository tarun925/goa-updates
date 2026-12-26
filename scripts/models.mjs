// Run with sculta-3d@0.5.1 installed. Redirect stdout to dist/models.js.
import {exportMesh} from 'sculta-3d'
const models={}
for(const [name,pipe] of Object.entries({
 body:'box(4.4,1.88,.92) | bevel("all",.21,1)',
 cabin:'box(2.58,1.72,.72) | bevel("top_rim",.32,1)',
 tyre:'cyl(.36,.23,10)',tank:'cyl(.86,1.78,14)',lid:'cyl(.57,.16,14)',
 vent:'box(1.55,1.22,1.1) | bevel("all",.09,1)',fan:'cyl(.47,.08,12)'
})){
 const vertices=[],faces=[]
 const obj=new TextDecoder().decode(await exportMesh('part = '+pipe,'obj'))
 for(const line of obj.split('\n')){
  const [cmd,...fields]=line.trim().split(/\s+/)
  if(cmd==='v')vertices.push(fields.map(x=>+Number(x).toFixed(4)))
  if(cmd==='f')faces.push(fields.map(x=>parseInt(x)-1))
 }
 if(!faces.length)throw Error(name)
 models[name]={vertices,faces}
}
console.log('const models='+JSON.stringify(models))
