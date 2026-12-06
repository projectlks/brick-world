import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {PARTS,UNIT_Y,dims,occupancy,canBuild,canPlace,validateWorld} from '../src/blocks.mjs';
import {geometry,makeMesh,disposeMaterial} from '../src/geometry.mjs';
import {connectedSelection,translateSelection} from '../src/selection.mjs';
import {settleUnsupported} from '../src/gravity.mjs';
const block=(type,id=type,x=0,y=0,z=0,r=0)=>({id,type,x,y,z,r,color:'#3998ee'});

test('original saved part IDs retain their dimensions',()=>{
 const legacy={b11:[1,3,1],b12:[1,3,2],b22:[2,3,2],b24:[2,3,4],b26:[2,3,6],b44:[4,3,4],p12:[1,1,2],p24:[2,1,4],p46:[4,1,6],slope:[2,3,2],window:[2,6,1],wheel:[1,6,2],motor:[2,3,2],gear:[1,6,2]};
 for(const [type,[w,h,d]] of Object.entries(legacy))assert.deepEqual(dims(block(type)),{w,h,d});
});

test('every catalog part produces finite, bounded geometry and a usable mesh',()=>{
 for(const [type,p] of Object.entries(PARTS)){
  const g=geometry(type);assert.equal(geometry(type),g,type+' geometry is cached');
  for(const name of ['position','normal','uv']){
   const attr=g.getAttribute(name);assert.ok(attr?.count>0,type+' '+name);
   assert.ok(attr.array.every(Number.isFinite),type+' finite '+name);
  }
  g.computeBoundingBox();g.computeBoundingSphere();
  assert.ok(g.boundingSphere.radius>0,type);
  for(const [axis,size] of [['x',p.w],['y',p.h*UNIT_Y],['z',p.d]]){
   assert.ok(g.boundingBox.min[axis]>=-size/2-.15,type+' min '+axis);
   assert.ok(g.boundingBox.max[axis]<=size/2+.15,type+' max '+axis);
  }
  const mesh=makeMesh(block(type));assert.equal(mesh.geometry,g);disposeMaterial(mesh.material);
 }
});

test('every part rotates, places, rejects overlaps and survives world JSON round trips',()=>{
 const all=[];
 for(const [i,type] of Object.keys(PARTS).entries())for(let r=0;r<4;r++){
  const b=block(type,type+'-'+r,(i%20)*24-240,0,Math.floor(i/20)*96+r*24,r),p=PARTS[type];
  assert.deepEqual(dims(b),{w:r%2?p.d:p.w,d:r%2?p.w:p.d,h:p.h});
  assert.equal(canBuild(b,occupancy([])),true,type+' ground');
  assert.equal(canPlace({...b,id:'overlap'},occupancy([b])),false,type+' collision');
  all.push(b);
 }
 const world=validateWorld({name:'All parts',blocks:all});
 assert.deepEqual(validateWorld(JSON.parse(JSON.stringify(world))),world);
});

test('tiles have genuinely smooth tops while matching plates have studs',()=>{
 for(const [tile,plate] of [['t11','p11'],['t24','p24'],['rt11','rp11'],['rt22','rp22']]){
  const t=geometry(tile),p=geometry(plate);t.computeBoundingBox();p.computeBoundingBox();
  assert.ok(t.boundingBox.max.y<UNIT_Y/2,tile);
  assert.ok(p.boundingBox.max.y>UNIT_Y/2,plate);
 }
});

test('round tiles use circular surfaces rather than box corners',()=>{
 for(const type of ['rt11','rt22']){
  const p=geometry(type).getAttribute('position'),radius=PARTS[type].w/2;
  for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=radius+.0001,type);
 }
});

test('slopes and curved slopes expose distinct rising surfaces',()=>{
 function surface(type,z){
  const mesh=makeMesh(block(type));mesh.position.set(0,0,0);mesh.updateMatrixWorld();
  const hits=new T.Raycaster(new T.Vector3(0,3,z),new T.Vector3(0,-1,0)).intersectObject(mesh);
  disposeMaterial(mesh.material);assert.ok(hits.length,type+' surface hit');return hits[0].point.y;
 }
 assert.ok(surface('s12',-.75)>surface('s12',.75));
 assert.ok(surface('c12',-.75)>surface('c12',.75));
 assert.ok(surface('c12',0)>surface('c12',.75));
 assert.ok(geometry('c12').getAttribute('position').count>geometry('cheese').getAttribute('position').count);
});

test('mixed new parts participate in selection, group movement and falling',()=>{
 const blocks=[block('rb22','base'),block('c22','curve',0,3),block('t22','tile',0,6)];
 const ids=connectedSelection(blocks,'tile');assert.equal(ids.length,3);
 const moved=translateSelection(blocks,ids,{x:3,y:0,z:2});assert.ok(moved);
 validateWorld({name:'Mixed',blocks:moved});
 const dropped=settleUnsupported(moved.filter(b=>b.id!=='base'));
 assert.deepEqual(dropped.map(b=>b.y),[0,3]);
});
