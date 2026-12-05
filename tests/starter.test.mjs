import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HOUSE_STEPS,houseTemplate,houseProgress,addHouseStep,houseInventory} from '../src/starter.mjs';
import {canBuild,cells,occupancy,validateWorld} from '../src/blocks.mjs';
import {settleUnsupported} from '../src/gravity.mjs';
import {connectedSelection,translateSelection} from '../src/selection.mjs';
import {history} from '../src/history.mjs';
import {makeMesh,disposeMaterial} from '../src/geometry.mjs';
const ids=()=>{let n=0;return ()=>String(++n);};
test('all nine official house steps build from ground through normal placement rules',()=>{
 let blocks=[];const id=ids();
 for(let i=0;i<9;i++){
  const before=structuredClone(blocks),next=addHouseStep(blocks,id),map=occupancy(blocks);
  assert.deepEqual(blocks,before,'history is not mutated');
  for(const b of next.slice(blocks.length)){assert.ok(canBuild(b,map),b.type);for(const key of cells(b))map.set(key,b.id);}
  blocks=next;assert.equal(houseProgress(blocks).completed,i+1);
  assert.deepEqual(settleUnsupported(blocks),blocks,'no step floats');
 }
 assert.equal(blocks.length,17);assert.deepEqual(blocks,houseTemplate(ids()).blocks);
 assert.equal(addHouseStep(blocks),blocks);assert.equal(houseProgress(blocks).next,-1);
 assert.equal(houseInventory().reduce((n,p)=>n+p.count,0),17);
 assert.equal(HOUSE_STEPS.length,9);
});
test('manual placements are recognized and missing parts of a step can be filled',()=>{
 const first={...HOUSE_STEPS[0].parts[0],id:'manual'};
 const built=addHouseStep([first],ids());assert.equal(built.length,2);assert.equal(built[0],first);assert.equal(houseProgress(built).next,1);
});
test('blocked steps fail atomically and do not overwrite existing work',()=>{
 const blocking={...HOUSE_STEPS[0].parts[1],id:'obstacle',y:0};const original=[blocking],before=structuredClone(original);
 assert.throws(()=>addHouseStep(original),/blocked/);assert.deepEqual(original,before);
});
test('guide progress follows undo and redo instead of a separate step counter',()=>{
 let state={past:[],present:[],future:[]};const id=ids();
 for(let i=0;i<9;i++)state=history(state,{type:'commit',blocks:addHouseStep(state.present,id)});
 state=history(state,{type:'undo'});assert.equal(houseProgress(state.present).next,8);assert.equal(state.present.length,15);
 state=history(state,{type:'redo'});assert.equal(houseProgress(state.present).completed,9);
});
test('the complete house can move as one connected group and round-trip through saved JSON',()=>{
 const world=houseTemplate(ids());assert.deepEqual(validateWorld(JSON.parse(JSON.stringify(world))),world);
 const selected=connectedSelection(world.blocks,world.blocks[0].id);assert.equal(selected.length,17);
 const moved=translateSelection(world.blocks,selected,{x:9,y:0,z:5});assert.ok(moved);assert.deepEqual(settleUnsupported(moved),moved);
 const dropped=settleUnsupported(world.blocks.slice(1));assert.deepEqual(dropped.map(b=>b.y),world.blocks.slice(1).map(b=>b.y-1));
});
test('house roof slopes face inward and chimney rests on the high stud row',()=>{
 const world=houseTemplate(ids()),roof=world.blocks.filter(b=>b.type==='slope');
 for(const b of roof){const m=makeMesh(b);m.updateMatrixWorld();const h=x=>new T.Raycaster(new T.Vector3(x,20,-1.5),new T.Vector3(0,-1,0)).intersectObject(m)[0].point.y;
  assert.ok(b.r===3?h(b.x+1.75)>h(b.x+.25):h(b.x+.25)>h(b.x+1.75));disposeMaterial(m.material);}
 const chimney=world.blocks.find(b=>b.type==='cone11'&&b.y===17);assert.equal(chimney.x,-1);
});
test('glazed window has a tinted frame and a separate transparent pane in reusable meshes',()=>{
 const b=houseTemplate(ids()).blocks.find(b=>b.type==='windowGlass'),mesh=makeMesh(b);
 assert.equal(mesh.material.length,2);assert.equal(mesh.material[0].color.getHexString(),b.color.slice(1));
 assert.equal(mesh.material[1].transparent,true);assert.ok(mesh.material[1].opacity<.5);
 assert.deepEqual(new Set(mesh.geometry.groups.map(g=>g.materialIndex)),new Set([0,1]));
 let disposed=0;for(const m of mesh.material)m.addEventListener('dispose',()=>disposed++);disposeMaterial(mesh.material);assert.equal(disposed,2);
});
