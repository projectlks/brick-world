import test from 'node:test';import assert from 'node:assert/strict';import {dims,occupancy,canPlace,canBuild,validateWorld,connectedGroups,carTemplate,snapped} from '../src/blocks.mjs';import {history} from '../src/history.mjs';
const brick=(id,x=0,y=0,z=0,type='b24',r=0)=>({id,x,y,z,type,r,color:'#aa0000'});
test('rotation swaps width and depth',()=>assert.deepEqual(dims(brick('a',0,0,0,'b24',1)),{w:4,d:2,h:3}));
test('occupancy rejects overlaps and allows stacking',()=>{const map=occupancy([brick('a')]);assert.equal(canPlace(brick('b',1),map),false);assert.equal(canPlace(brick('b',0,3),map),true);assert.equal(canPlace(brick('b',0,-1),map),false);assert.equal(canPlace(brick('b',0,0,0),map,new Set(['a'])),true);});
test('snap to floor, top and side of a brick',()=>{assert.equal(snapped([1,0,2],[0,1,0],'b24',0).y,0);assert.equal(snapped([1,1,2],[0,1,0],'b24',0).y,3);assert.equal(snapped([2,.5,2],[1,0,0],'b24',0).x,2);assert.equal(snapped([0,.5,2],[-1,0,0],'b24',0).x,-2);});
test('world validation rejects invalid IDs, unknown types and overlaps',()=>{assert.throws(()=>validateWorld({name:'X',blocks:[brick('a'),brick('b')]}));assert.throws(()=>validateWorld({name:'X',blocks:[brick('a'),brick('a',9)]}));assert.throws(()=>validateWorld({name:'X',blocks:[brick('a',0,0,0,'constructor')]}));assert.equal(validateWorld({name:'X',blocks:[brick('a')]}).version,2);});
test('connected groups and car template',()=>{let n=0;const car=validateWorld(carTemplate(()=>String(++n)));assert.equal(car.blocks.filter(b=>b.type==='wheel').length,4);assert.equal(connectedGroups(car.blocks).length,1);assert.equal(connectedGroups([brick('a'),brick('b',20)]).length,2);});
test('undo redo and branch history',()=>{let s={past:[],present:[],future:[]};s=history(s,{type:'commit',blocks:[brick('a')]});s=history(s,{type:'undo'});assert.equal(s.present.length,0);s=history(s,{type:'redo'});assert.equal(s.present.length,1);s=history(s,{type:'undo'});s=history(s,{type:'commit',blocks:[brick('b')]});assert.equal(s.future.length,0);assert.equal(s.present[0].id,'b');});

test('first block must be on the ground',()=>{
 const empty=occupancy([]);
 assert.equal(canBuild(brick('first'),empty),true);
 assert.equal(canBuild(brick('floating',0,1),empty),false);
 assert.equal(canBuild(brick('below',0,-1),empty),false);
});
test('building on a base requires vertical contact, not only a side connection',()=>{
 const map=occupancy([brick('base')]);
 assert.equal(canBuild(brick('stack',0,3),map),true);
 assert.equal(canBuild(brick('gap',0,4),map),false);
 assert.equal(canBuild(brick('side',2,1),map),false);
 assert.equal(canBuild(brick('ground',2,0),map),true);
 assert.equal(canBuild(brick('overlap'),map),false);
});
test('support follows the rotated footprint and allows partial overhangs',()=>{
 const map=occupancy([brick('base',3,0,0,'b11')]);
 assert.equal(canBuild(brick('wide',0,3,0,'b24',1),map),true);
 assert.equal(canBuild(brick('narrow',0,3,0,'b24',0),map),false);
 assert.equal(canBuild(brick('outside',4,3,0,'b24',1),map),false);
});
test('moving a block cannot use its old position as support',()=>{
 const map=occupancy([brick('moving')]),ignore=new Set(['moving']);
 assert.equal(canBuild(brick('moving',0,1),map,ignore),false);
 assert.equal(canBuild(brick('moving'),map,ignore),true);
});

test('a block can hang from the underside of a grounded overhang',()=>{
 const world=[brick('pillar-low',0,0,0,'b11'),brick('pillar-high',0,3,0,'b11'),brick('roof',0,6,0,'p24')];
 const map=occupancy(world);
 const hanging={...brick('hanging',0,0,0,'b11'),...snapped([1.5,2,.5],[0,-1,0],'b11',0)};
 assert.deepEqual([hanging.x,hanging.y,hanging.z],[1,3,0]);
 assert.equal(map.has('1,2,0'),false);
 assert.equal(canBuild(hanging,map),true);
 assert.equal(canBuild({...hanging,y:2},map),false);
 assert.equal(canBuild({...hanging,y:4},map),false);
 assert.equal(canBuild({...hanging,x:2},map),false);
});
test('overhead connections respect rotation, partial contact and plate height',()=>{
 const map=occupancy([brick('roof',3,6,0,'b11')]);
 assert.equal(canBuild(brick('wide',0,3,0,'b24',1),map),true);
 assert.equal(canBuild(brick('narrow',0,3,0,'b24',0),map),false);
 assert.equal(canBuild(brick('plate',0,5,0,'p24',1),map),true);
 assert.equal(canBuild(brick('gap',0,4,0,'p24',1),map),false);
});
test('moving a block cannot attach to its own previous cells above',()=>{
 const map=occupancy([brick('moving',0,6)]),ignore=new Set(['moving']);
 assert.equal(canBuild(brick('moving',0,3),map,ignore),false);
 assert.equal(canBuild(brick('moving',0,4),map,ignore),false);
 const withRoof=occupancy([brick('moving',0,6),brick('roof',0,9)]);
 assert.equal(canBuild(brick('moving',0,6),withRoof,ignore),true);
});
