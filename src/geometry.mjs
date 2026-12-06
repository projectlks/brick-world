import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PARTS,UNIT_Y,center} from './blocks.mjs';
const cache=new Map(),designCache=new Map(),designRequests=new Map();
function box(w,h,d,x=0,y=0,z=0){return new T.BoxGeometry(w,h,d).translate(x,y,z)}
export function geometry(type){if(designCache.has(type))return designCache.get(type);if(cache.has(type))return cache.get(type);const p=PARTS[type],w=p.w,h=p.h*UNIT_Y,d=p.d,parts=[];
 if(type==='wheel'||type==='gear'){const n=type==='wheel'?32:16;parts.push(new T.CylinderGeometry(.96,.96,.8,n).rotateZ(Math.PI/2));if(type==='gear')for(let i=0;i<12;i++){let a=i*Math.PI/6;parts.push(box(.85,.18,.19).rotateX(a).translate(0,.88*Math.cos(a),.88*Math.sin(a)));}else for(let i=0;i<12;i++){let a=i*Math.PI/6;parts.push(box(.82,.075,.16).rotateX(a).translate(0,.96*Math.cos(a),.96*Math.sin(a)));}parts.push(new T.CylinderGeometry(.43,.43,.98,20).rotateZ(Math.PI/2));}
 else if(p.shape==='slope'||p.shape==='curve'){
  const profile=new T.Shape();profile.moveTo(-d/2,-h/2);profile.lineTo(d/2,-h/2);profile.lineTo(d/2,h/2);
  if(p.shape==='curve')profile.quadraticCurveTo(-d/2,h/2,-d/2,-h/2+.1);
  else {if(d>1)profile.lineTo(d/2-1,h/2);profile.lineTo(-d/2,-h/2+.1);}
  profile.closePath();
  const g=new T.ExtrudeGeometry(profile,{depth:w,bevelEnabled:false,curveSegments:16});
  g.translate(0,0,-w/2).rotateY(Math.PI/2);parts.push(g);
  if(p.shape==='slope'&&d>1)for(let x=0;x<w;x++)parts.push(new T.CylinderGeometry(.3,.3,.14,12).translate(x+.5-w/2,h/2+.055,-d/2+.5));
 }
 else if(p.shape==='cone'){
  parts.push(new T.CylinderGeometry(.23,.46,h-.12,32).translate(0,-.05,0));
  parts.push(new T.CylinderGeometry(.23,.23,.13,32,1,true).translate(0,h/2+.005,0));
  parts.push(new T.CylinderGeometry(.12,.12,.13,32,1,true).rotateX(Math.PI).translate(0,h/2+.005,0));
  parts.push(new T.RingGeometry(.12,.23,32).rotateX(-Math.PI/2).translate(0,h/2+.07,0));
 }
 else if(p.shape==='flower'){
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;parts.push(new T.CylinderGeometry(.21,.21,h-.04,16).translate(.27*Math.cos(a),0,.27*Math.sin(a)));}
  parts.push(new T.CylinderGeometry(.24,.24,h-.04,24));
  parts.push(new T.CylinderGeometry(.23,.23,.12,24,1,true).translate(0,h/2+.035,0));
  parts.push(new T.RingGeometry(.12,.23,24).rotateX(-Math.PI/2).translate(0,h/2+.095,0));
 }
 else if(p.shape==='window-glass'){
  parts.push(box(w-.045,.17,d-.045,0,-h/2+.085),box(w-.045,.17,d-.045,0,h/2-.085),box(.17,h-.025,d-.045,-w/2+.085),box(.17,h-.025,d-.045,w/2-.085));
  for(let x=0;x<w;x++)parts.push(new T.CylinderGeometry(.3,.3,.14,16).translate(x+.5-w/2,h/2+.055,0));
  // A single editor assembly: frame plus an independently shaded clear pane.
  parts.push(box(w-.34,h-.34,.045,0,0,.12));
 }
 else if(p.shape==='tile')parts.push(box(w-.045,h-.025,d-.045));
 else if(p.shape==='round'||p.shape==='round-tile'){
  parts.push(new T.CylinderGeometry(w/2-.025,w/2-.025,h-.025,32));
  if(p.shape==='round')for(let x=0;x<w;x++)for(let z=0;z<d;z++)parts.push(new T.CylinderGeometry(.3,.3,.14,16).translate(x+.5-w/2,h/2+.055,z+.5-d/2));
 }
 else if(type==='window'){parts.push(box(w,.18,d),box(w,.18,d,0,h/2-.09,0),box(w,.18,d,0,-h/2+.09,0),box(.19,h,d,-w/2+.095,0,0),box(.19,h,d,w/2-.095,0,0));}
 else {parts.push(box(w-.045,h-.025,d-.045));for(let x=0;x<w;x++)for(let z=0;z<d;z++)parts.push(new T.CylinderGeometry(.3,.3,.14,12).translate(x+.5-w/2,h/2+.055,z+.5-d/2));if(type==='motor')parts.push(box(.8,.35,.12,0,0,d/2+.04));}
 const normalized=parts.map(g=>{const a=g.index?g.toNonIndexed():g; if(a!==g)g.dispose();return a});const result=mergeGeometries(normalized,p.shape==='window-glass');if(p.shape==='window-glass')result.groups.forEach((group,i)=>group.materialIndex=i===normalized.length-1?1:0);normalized.forEach(g=>g.dispose());cache.set(type,result);return result;}
export function clearGeometry(){for(const g of [...cache.values(),...designCache.values()])g.dispose();cache.clear();designCache.clear();designRequests.clear()}
export function partMaterial(type,color){const base=new T.MeshStandardMaterial({color,roughness:.43,metalness:type==='gear'?.35:0});return PARTS[type]?.shape==='window-glass'?[base,new T.MeshStandardMaterial({color:'#d9f4ff',transparent:true,opacity:.22,roughness:.08,depthWrite:false})]:base;}
export function disposeMaterial(material){for(const m of Array.isArray(material)?material:[material])m.dispose();}
export function makeMesh(b){const m=new T.Mesh(geometry(b.type),partMaterial(b.type,b.color));m.position.fromArray(center(b));m.rotation.y=b.r*Math.PI/2;return m;}

// Optional developer-supplied GLB visual overrides. Grid footprint and physics remain
// defined by PARTS; imported meshes are flattened and tinted using the palette.
let overrides;
export function loadOverrides(){return overrides ||= (async()=>{const errors=[];try{const res=await fetch('/models/manifest.json');if(!res.ok)return errors;const manifest=await res.json();const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const loader=new GLTFLoader();for(const [type,url] of Object.entries(manifest)){if(!Object.hasOwn(PARTS,type)||typeof url!=='string'||!url.startsWith('/models/')||!url.endsWith('.glb'))continue;try{const gltf=await loader.loadAsync(url);gltf.scene.updateMatrixWorld(true);const gs=[];gltf.scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh)return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);for(const attr of Object.keys(g.attributes))if(!['position','normal','uv'].includes(attr))g.deleteAttribute(attr);if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));gs.push(g);});if(!gs.length)throw Error('No static mesh');const merged=mergeGeometries(gs);gs.forEach(g=>g.dispose());if(!merged)throw Error('Incompatible mesh');merged.computeBoundingBox();const b=merged.boundingBox,size=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),p=PARTS[type];if(Math.min(size.x,size.y,size.z)<.0001){merged.dispose();throw Error('Zero-size model');}merged.translate(-c.x,-c.y,-c.z);merged.scale(p.w/size.x,p.h*UNIT_Y/size.y,p.d/size.z);cache.set(type,merged);gltf.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}}});}catch(e){errors.push(`${type}: ${e.message}`);}}}catch(e){errors.push(e.message);}return errors;})();}

// Assets include their LDraw dependencies; runtime imports never contact an external host.
export function loadDesignGeometry(type){
 const part=PARTS[type];if(!part?.designId)return Promise.resolve(geometry(type));
 if(designCache.has(type))return Promise.resolve(designCache.get(type));
 if(designRequests.has(type))return designRequests.get(type);
 const job=(async()=>{
  const res=await fetch('/models/designs/'+part.designId+'.mpd');if(!res.ok)throw Error('Could not load the part model. Please retry.');
  const {parseDesignGeometry}=await import('./design-geometry.mjs');
  const model=await parseDesignGeometry(await res.text(),part);designCache.set(type,model);return model;
 })().catch(error=>{designRequests.delete(type);throw error;});
 designRequests.set(type,job);return job;
}
export const loadWorldDesigns=blocks=>Promise.all([...new Set(blocks.map(b=>b.type))].filter(type=>PARTS[type]?.designId).map(loadDesignGeometry));
