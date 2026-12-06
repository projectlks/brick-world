import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// LDraw uses 20 units per stud and 8 per plate. This editor uses 1 and 1/3.
export async function parseDesignGeometry(text, part) {
  const {LDrawLoader} = await import('three/addons/loaders/LDrawLoader.js');
  const {LDrawConditionalLineMaterial} = await import('three/addons/materials/LDrawConditionalLineMaterial.js');
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  loader.addDefaultMaterials();
  // Keep MPD subpart names in the embedded cache instead of trying library paths.
  loader.setFileMap(Object.fromEntries([...text.matchAll(/^0 FILE (.+)$/gm)].map(m=>[m[1].trim(),m[1].trim()])));
  const group = await new Promise((resolve,reject)=>loader.parse(text,resolve,reject));
  group.updateMatrixWorld(true);
  const pieces=[];
  group.traverse(o=>{
    if (!o.isMesh) return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for(const name of Object.keys(g.attributes)) if(!['position','normal'].includes(name))g.deleteAttribute(name);
    if(!g.attributes.normal)g.computeVertexNormals();
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    pieces.push(g);
  });
  const result=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  const materials=new Set();
  group.traverse(o=>{if(o.geometry)o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)materials.add(m);});
  materials.forEach(m=>m.dispose());
  if(!result)throw Error('The part model contains no usable surfaces.');
  result.rotateX(Math.PI).scale(1/20,1/24,1/20);
  result.computeBoundingBox();
  let size=result.boundingBox.getSize(new T.Vector3());
  if(Math.abs(size.x-part.w)>.05 && Math.abs(size.x-part.d)<.05 && Math.abs(size.z-part.w)<.05)result.rotateY(Math.PI/2);
  result.computeBoundingBox();
  const box=result.boundingBox,center=box.getCenter(new T.Vector3());
  result.translate(-center.x,-box.min.y-part.h/6,-center.z);
  if(part.shape==='slope'){
    const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(result,material);
    mesh.updateMatrixWorld();
    const height=z=>new T.Raycaster(new T.Vector3(0,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y??-10;
    if(height(part.d*.35)>height(-part.d*.35))result.rotateY(Math.PI);
    material.dispose();
  }
  result.computeBoundingBox();result.computeBoundingSphere();
  size=result.boundingBox.getSize(new T.Vector3());
  if(Math.abs(size.x-part.w)>.08||Math.abs(size.z-part.d)>.08||size.y>part.h/3+.2){result.dispose();throw Error('The part model does not match its grid size.');}
  return result;
}
