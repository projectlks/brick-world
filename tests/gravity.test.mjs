import test from 'node:test';
import assert from 'node:assert/strict';
import {settleUnsupported} from '../src/gravity.mjs';
import {validateWorld,MAX_BLOCKS} from '../src/blocks.mjs';
import {history} from '../src/history.mjs';

const brick=(id,x,y,z=0,type='b11',r=0)=>({id,x,y,z,type,r,color:'#3998ee'});
const heights=blocks=>Object.fromEntries(blocks.map(b=>[b.id,b.y]));
function settle(blocks){
 const result=settleUnsupported(blocks);
 validateWorld({name:'Settled',blocks:result});
 assert.deepEqual(settleUnsupported(result),result,'settling must be stable');
 return result;
}

test('deleting the base drops a connected stack together without mutating history',()=>{
 const original=[brick('base',0,0),brick('middle',0,3),brick('top',0,6)];
 original.forEach(Object.freeze);Object.freeze(original);
 const result=settle(original.filter(b=>b.id!=='base'));
 assert.deepEqual(heights(result),{middle:0,top:3});
 assert.deepEqual(heights(original),{base:0,middle:3,top:6});
 let state={past:[],present:original,future:[]};
 state=history(state,{type:'commit',blocks:result});
 state=history(state,{type:'undo'});assert.deepEqual(state.present,original);
 state=history(state,{type:'redo'});assert.deepEqual(state.present,result);
});

test('a falling block stops on another block rather than passing through it',()=>{
 const result=settle([brick('base',0,0),brick('top',0,6)]);
 assert.deepEqual(heights(result),{base:0,top:3});
});

test('an alternate ground connection keeps a bridge and its hanging block in place',()=>{
 const blocks=[brick('left-upper',0,3),brick('right-lower',3,0),brick('right-upper',3,3),brick('roof',0,6,0,'p24',1),brick('hanging',1,3)];
 const result=settle(blocks);
 assert.deepEqual(result,blocks);
 result.forEach((b,i)=>assert.equal(b,blocks[i]));
});

test('a detached bridge and hanging blocks drop as one assembly',()=>{
 const blocks=[brick('left-upper',0,3),brick('right-upper',3,3),brick('roof',0,6,0,'p24',1),brick('hanging',1,3)];
 assert.deepEqual(heights(settle(blocks)),{'left-upper':0,'right-upper':0,roof:3,hanging:0});
});

test('side contact with a grounded wall does not hold a floating block up',()=>{
 assert.deepEqual(heights(settle([brick('wall',0,0,0,'window'),brick('loose',2,3)])),{wall:0,loose:0});
});

test('separate falling assemblies settle in order regardless of array order',()=>{
 const blocks=[brick('base',0,0),brick('low',0,6),brick('middle',0,12),brick('high',0,18),brick('remote',10,9)];
 const expected={base:0,low:3,middle:6,high:9,remote:0};
 assert.deepEqual(heights(settle(blocks)),expected);
 assert.deepEqual(heights(settle([...blocks].reverse())),expected);
});

test('rotated overhangs stop when any part lands, preserving the attached assembly',()=>{
 const blocks=[brick('obstacle',0,0),brick('roof',-3,9,0,'p24',1),brick('hanging',-3,6)];
 assert.deepEqual(heights(settle(blocks)),{obstacle:0,roof:3,hanging:0});
});

test('empty and already grounded worlds do not change',()=>{
 assert.deepEqual(settle([]),[]);
 const blocks=[brick('a',-10,0),brick('b',10,0)];
 assert.deepEqual(settle(blocks),blocks);
});

test('settling supports the editor block limit without recursion',()=>{
 const blocks=Array.from({length:MAX_BLOCKS},(_,i)=>brick(String(i),(i%100)*2,3,Math.floor(i/100)*2));
 const result=settleUnsupported(blocks);
 assert.equal(result.length,MAX_BLOCKS);
 assert.ok(result.every(b=>b.y===0));
});

test('moving the base drops its stack and records movement and falling in one undo',()=>{
 const original=[brick('base',0,0),brick('middle',0,3),brick('top',0,6)];
 const moved=original.map(b=>b.id==='base'?{...b,x:5}:b);
 const result=settle(moved);
 assert.equal(result.length,original.length);
 assert.equal(result.find(b=>b.id==='base').x,5);
 assert.deepEqual(heights(result),{base:0,middle:0,top:3});
 assert.deepEqual(heights(original),{base:0,middle:3,top:6});
 let state={past:[],present:original,future:[]};
 state=history(state,{type:'commit',blocks:result});
 state=history(state,{type:'undo'});assert.deepEqual(state.present,original);
 state=history(state,{type:'redo'});assert.deepEqual(state.present,result);
});

test('rotating a support drops blocks outside its new footprint',()=>{
 const original=[brick('base',0,0,0,'b24'),brick('top',0,3,3)];
 const rotated=original.map(b=>b.id==='base'?{...b,r:1}:b);
 const result=settle(rotated);
 assert.deepEqual(heights(result),{base:0,top:0});
 assert.equal(result[0].r,1);
});

test('moving one support leaves a bridge held by another support in place',()=>{
 const original=[brick('left',0,0),brick('right',3,0),brick('roof',0,3,0,'p24',1)];
 const moved=original.map(b=>b.id==='left'?{...b,x:-5}:b);
 assert.deepEqual(settle(moved),moved);
});
