import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as T from 'three';
import {DESIGN_CATALOG,findDesign,restoreDesignLibrary,rememberDesign} from '../src/design-catalog.mjs';
import {PARTS,canBuild,occupancy,validateWorld} from '../src/blocks.mjs';
import {parseDesignGeometry} from '../src/design-geometry.mjs';
import {loadDesignGeometry,clearGeometry} from '../src/geometry.mjs';
import {connectedSelection,translateSelection} from '../src/selection.mjs';
import {settleUnsupported} from '../src/gravity.mjs';
const model=id=>fs.readFile(new URL('../public/models/designs/'+id+'.mpd',import.meta.url),'utf8');

test('Design ID lookup distinguishes supported numeric IDs, invalid input and existing types',()=>{
 assert.equal(findDesign(' 3001 ').type,'b24');
 assert.equal(findDesign('6111').type,'design_6111');
 assert.equal(findDesign('3068').file,'3068b.dat');
 assert.equal(findDesign('3040').file,'3040b.dat');
 for(const id of ['',null,'99999','300101','../3001','3001.dat','3068b','constructor'])assert.equal(findDesign(id),null);
 assert.equal(new Set(DESIGN_CATALOG.map(p=>p.designId)).size,DESIGN_CATALOG.length);
 for(const p of DESIGN_CATALOG){assert.deepEqual([PARTS[p.type].w,PARTS[p.type].d,PARTS[p.type].h],[p.w,p.d,p.h]);assert.equal(PARTS[p.type].designId,p.designId);}
});

test('library persistence deduplicates IDs and handles corrupt or obsolete storage safely',()=>{
 assert.deepEqual(restoreDesignLibrary('["6111","6111","99999",3001,"3068"]'),['6111','3068']);
 for(const text of ['broken','{}','null',null])assert.deepEqual(restoreDesignLibrary(text),[]);
 assert.deepEqual(rememberDesign(['6111'],'6111'),['6111']);
 assert.deepEqual(rememberDesign(['6111'],'3001'),['6111','3001']);
});

test('all bundled LDraw models have complete dependencies, credits and valid grid-aligned geometry',{timeout:20000},async()=>{
 const oldFetch=globalThis.fetch;globalThis.fetch=()=>{throw Error('Bundled models must not request dependencies');};
 try{
  const credits=JSON.parse(await fs.readFile(new URL('../public/models/designs/credits.json',import.meta.url),'utf8'));
  for(const p of DESIGN_CATALOG){
   const text=await model(p.designId),files=new Set([...text.matchAll(/^0 FILE (.+)$/gm)].map(m=>m[1].trim().toLowerCase()));
   assert.ok(files.has(p.file),p.designId);
   for(const m of text.matchAll(/^1\s+[^\n]*?\s([^\s]+\.dat)\s*$/gm))assert.ok(files.has(m[1].replaceAll('\\','/').toLowerCase()),p.designId+' dependency '+m[1]);
   assert.ok(credits.files.some(f=>f.url.endsWith('/parts/'+p.file)&&f.author&&f.license==='CC BY 4.0'));
   const g=await parseDesignGeometry(text,PARTS[p.type]),bounds=g.boundingBox;
   assert.ok(g.attributes.position.count>30);
   for(const key of ['position','normal','uv'])assert.ok(g.attributes[key].array.every(Number.isFinite),p.designId+' '+key);
   assert.ok(Math.abs(bounds.min.y+p.h/6)<.001,p.designId+' bottom');
   assert.ok(Math.abs(bounds.max.x-p.w/2)<.04,p.designId+' width');
   assert.ok(Math.abs(bounds.max.z-p.d/2)<.04,p.designId+' depth');
   if(p.shape==='tile')assert.ok(bounds.max.y<=p.h/6+.001,p.designId+' smooth tile');
   if(p.shape==='slope'){
    const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(g,material);mesh.updateMatrixWorld();
    const height=z=>new T.Raycaster(new T.Vector3(0,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0].point.y;
    assert.ok(height(-p.d*.35)>height(p.d*.35),p.designId+' high end');material.dispose();
   }
   g.dispose();
  }
 }finally{globalThis.fetch=oldFetch;}
});

test('imported designs retain normal placement, JSON restoration, group movement and falling',()=>{
 const base={id:'base',type:findDesign('6111').type,x:0,y:0,z:0,r:0,color:'#3998ee'};
 const top={id:'top',type:findDesign('3460').type,x:0,y:3,z:0,r:0,color:'#f5cd2f'};
 assert.ok(canBuild(base,occupancy([])));assert.ok(canBuild(top,occupancy([base])));
 const world=validateWorld({name:'Imported IDs',blocks:[base,top]});
 assert.deepEqual(validateWorld(JSON.parse(JSON.stringify(world))),world);
 const ids=connectedSelection(world.blocks,'top');assert.equal(ids.length,2);
 assert.ok(translateSelection(world.blocks,ids,{x:4,y:0,z:2}));
 assert.equal(settleUnsupported([top])[0].y,0);
});

test('model loading coalesces duplicate imports, caches results and allows retry after failure',async()=>{
 clearGeometry();const originalFetch=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;return {ok:false};};
  await assert.rejects(loadDesignGeometry('design_6111'),/retry/);
  const text=await model('6111');globalThis.fetch=async url=>{calls++;assert.equal(url,'/models/designs/6111.mpd');return {ok:true,text:async()=>text};};
  const [a,b]=await Promise.all([loadDesignGeometry('design_6111'),loadDesignGeometry('design_6111')]);
  assert.equal(a,b);assert.equal(await loadDesignGeometry('design_6111'),a);assert.equal(calls,2);
 }finally{globalThis.fetch=originalFetch;clearGeometry();}
});
