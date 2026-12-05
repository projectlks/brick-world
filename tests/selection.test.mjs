import test from 'node:test';
import assert from 'node:assert/strict';
import {connectedSelection,translateSelection} from '../src/selection.mjs';
import {validateWorld,MAX_COORD} from '../src/blocks.mjs';
import {settleUnsupported} from '../src/gravity.mjs';
import {history} from '../src/history.mjs';
const brick=(id,x=0,y=0,z=0,type='b11',r=0)=>({id,x,y,z,type,r,color:'#3998ee'});

test('connected selection traverses studs in both directions including hanging branches',()=>{
 const blocks=[brick('pillar-low'),brick('pillar-high',0,3),brick('roof',0,6,0,'p24'),brick('hanging',1,3),brick('neighbor',2,0),brick('remote',10,0)];
 const expected=['pillar-low','pillar-high','roof','hanging'].sort();
 assert.deepEqual(connectedSelection(blocks,'hanging').sort(),expected);
 assert.deepEqual(connectedSelection(blocks,'pillar-low').sort(),expected);
 assert.deepEqual(connectedSelection(blocks,'neighbor'),['neighbor']);
 assert.deepEqual(connectedSelection(blocks,'missing'),[]);
});

test('side and corner contact do not select unrelated structures',()=>{
 const blocks=[brick('a'),brick('side',1),brick('corner',1,0,1)];
 assert.deepEqual(connectedSelection(blocks,'a'),['a']);
});

test('a group moves atomically while preserving IDs, rotations and relative positions',()=>{
 const blocks=[brick('base',0,0,0,'b24',1),brick('top',1,3),brick('remote',20)];
 const ids=connectedSelection(blocks,'top');
 const moved=translateSelection(blocks,ids,{x:1,y:0,z:-2});
 assert.ok(moved);validateWorld({name:'Moved',blocks:moved});
 assert.deepEqual(moved.slice(0,2),blocks.slice(0,2).map(b=>({...b,x:b.x+1,z:b.z-2})));
 assert.equal(moved[2],blocks[2]);
 assert.equal(blocks[0].x,0);
 assert.deepEqual(settleUnsupported(moved),moved);
 let state={past:[],present:blocks,future:[]};
 state=history(state,{type:'commit',blocks:moved});
 state=history(state,{type:'undo'});assert.equal(state.present,blocks);
 state=history(state,{type:'redo'});assert.deepEqual(state.present,moved);
});

test('collision with any member rejects the entire move',()=>{
 const blocks=[brick('base'),brick('top',0,3),brick('obstacle',4,3)];
 assert.equal(translateSelection(blocks,['base','top'],{x:4,y:0,z:0}),null);
 assert.equal(blocks[0].x,0);assert.equal(blocks[1].x,0);
});

test('internal connections cannot keep an entire group floating without an external anchor',()=>{
 const blocks=[brick('base'),brick('top',0,3)];
 assert.equal(translateSelection(blocks,['base','top'],{x:0,y:1,z:0}),null);
 assert.equal(translateSelection(blocks,['base','top'],{x:0,y:-1,z:0}),null);
});

test('group movement accepts a single external anchor and respects full world bounds',()=>{
 const blocks=[brick('base'),brick('top',0,3),brick('landing',5)];
 const ids=['base','top'];
 const moved=translateSelection(blocks,ids,{x:5,y:3,z:0});
 assert.ok(moved);validateWorld({name:'Anchored',blocks:moved});
 assert.equal(moved[0].y,3);assert.equal(moved[1].y,6);
 assert.equal(translateSelection(blocks,ids,{x:MAX_COORD,y:0,z:0}),null);
});

test('invalid selection or coordinate input cannot create a partial move',()=>{
 const blocks=[brick('base')];
 assert.equal(translateSelection(blocks,[],{x:1,y:0,z:0}),null);
 assert.equal(translateSelection(blocks,['base','missing'],{x:1,y:0,z:0}),null);
 assert.equal(translateSelection(blocks,['base'],{x:.5,y:0,z:0}),null);
});

test('deep connected stacks are selected iteratively',()=>{
 const blocks=Array.from({length:200},(_,y)=>brick(String(y),0,y,0,'p12'));
 assert.equal(connectedSelection(blocks,'199').length,200);
});
