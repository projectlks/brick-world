import {DESIGN_CATALOG} from './design-catalog.mjs';
// Grid units: one stud horizontally; one plate vertically (1/3 world unit).
export const UNIT_Y=1/3;
export const MAX_BLOCKS=10000, MAX_COORD=512;
export const PARTS={
 b11:{"name":"1 × 1 brick","w":1,"d":1,"h":3,"category":"Bricks","shape":"brick"},
 b12:{"name":"1 × 2 brick","w":1,"d":2,"h":3,"category":"Bricks","shape":"brick"},
 b13:{"name":"1 × 3 brick","w":1,"d":3,"h":3,"category":"Bricks","shape":"brick"},
 b14:{"name":"1 × 4 brick","w":1,"d":4,"h":3,"category":"Bricks","shape":"brick"},
 b16:{"name":"1 × 6 brick","w":1,"d":6,"h":3,"category":"Bricks","shape":"brick"},
 b18:{"name":"1 × 8 brick","w":1,"d":8,"h":3,"category":"Bricks","shape":"brick"},
 b22:{"name":"2 × 2 brick","w":2,"d":2,"h":3,"category":"Bricks","shape":"brick"},
 b23:{"name":"2 × 3 brick","w":2,"d":3,"h":3,"category":"Bricks","shape":"brick"},
 b24:{"name":"2 × 4 brick","w":2,"d":4,"h":3,"category":"Bricks","shape":"brick"},
 b26:{"name":"2 × 6 brick","w":2,"d":6,"h":3,"category":"Bricks","shape":"brick"},
 b44:{"name":"4 × 4 brick","w":4,"d":4,"h":3,"category":"Bricks","shape":"brick"},
 p11:{"name":"1 × 1 plate","w":1,"d":1,"h":1,"category":"Plates","shape":"brick"},
 p12:{"name":"1 × 2 plate","w":1,"d":2,"h":1,"category":"Plates","shape":"brick"},
 p13:{"name":"1 × 3 plate","w":1,"d":3,"h":1,"category":"Plates","shape":"brick"},
 p14:{"name":"1 × 4 plate","w":1,"d":4,"h":1,"category":"Plates","shape":"brick"},
 p16:{"name":"1 × 6 plate","w":1,"d":6,"h":1,"category":"Plates","shape":"brick"},
 p22:{"name":"2 × 2 plate","w":2,"d":2,"h":1,"category":"Plates","shape":"brick"},
 p23:{"name":"2 × 3 plate","w":2,"d":3,"h":1,"category":"Plates","shape":"brick"},
 p24:{"name":"2 × 4 plate","w":2,"d":4,"h":1,"category":"Plates","shape":"brick"},
 p26:{"name":"2 × 6 plate","w":2,"d":6,"h":1,"category":"Plates","shape":"brick"},
 p28:{"name":"2 × 8 plate","w":2,"d":8,"h":1,"category":"Plates","shape":"brick"},
 p44:{"name":"4 × 4 plate","w":4,"d":4,"h":1,"category":"Plates","shape":"brick"},
 p46:{"name":"4 × 6 plate","w":4,"d":6,"h":1,"category":"Plates","shape":"brick"},
 t11:{"name":"1 × 1 tile","w":1,"d":1,"h":1,"category":"Tiles","shape":"tile"},
 t12:{"name":"1 × 2 tile","w":1,"d":2,"h":1,"category":"Tiles","shape":"tile"},
 t14:{"name":"1 × 4 tile","w":1,"d":4,"h":1,"category":"Tiles","shape":"tile"},
 t16:{"name":"1 × 6 tile","w":1,"d":6,"h":1,"category":"Tiles","shape":"tile"},
 t22:{"name":"2 × 2 tile","w":2,"d":2,"h":1,"category":"Tiles","shape":"tile"},
 t24:{"name":"2 × 4 tile","w":2,"d":4,"h":1,"category":"Tiles","shape":"tile"},
 cheese:{"name":"1 × 1 cheese slope","w":1,"d":1,"h":2,"category":"Slopes","shape":"slope"},
 s12:{"name":"1 × 2 slope","w":1,"d":2,"h":3,"category":"Slopes","shape":"slope"},
 s13:{"name":"1 × 3 slope","w":1,"d":3,"h":3,"category":"Slopes","shape":"slope"},
 slope:{"name":"2 × 2 slope","w":2,"d":2,"h":3,"category":"Slopes","shape":"slope"},
 c12:{"name":"1 × 2 curved slope","w":1,"d":2,"h":3,"category":"Curves","shape":"curve"},
 c22:{"name":"2 × 2 curved slope","w":2,"d":2,"h":3,"category":"Curves","shape":"curve"},
 rb11:{"name":"1 × 1 round brick","w":1,"d":1,"h":3,"category":"Round","shape":"round"},
 rp11:{"name":"1 × 1 round plate","w":1,"d":1,"h":1,"category":"Round","shape":"round"},
 rt11:{"name":"1 × 1 round tile","w":1,"d":1,"h":1,"category":"Round","shape":"round-tile"},
 rb22:{"name":"2 × 2 round brick","w":2,"d":2,"h":3,"category":"Round","shape":"round"},
 rp22:{"name":"2 × 2 round plate","w":2,"d":2,"h":1,"category":"Round","shape":"round"},
 rt22:{"name":"2 × 2 round tile","w":2,"d":2,"h":1,"category":"Round","shape":"round-tile"},
 cone11:{name:'1 × 1 cone',w:1,d:1,h:3,category:'Round',shape:'cone'},
 flower11:{name:'1 × 1 flower',w:1,d:1,h:1,category:'Special',shape:'flower'},
 windowGlass:{name:'2 × 1 window with glass',w:2,d:1,h:6,category:'Special',shape:'window-glass'},
 window:{"name":"2 × 1 window","w":2,"d":1,"h":6,"category":"Special","shape":"window"},
 wheel:{"name":"Wheel","w":1,"d":2,"h":6,"category":"Machines","shape":"wheel"},
 motor:{"name":"Motor","w":2,"d":2,"h":3,"category":"Machines","shape":"brick"},
 gear:{"name":"Gear","w":1,"d":2,"h":6,"category":"Machines","shape":"gear"}
};
// Stable catalog IDs let imported worlds validate on both the browser and server.
for(const design of DESIGN_CATALOG){
 if(!PARTS[design.type])PARTS[design.type]={name:design.name,w:design.w,d:design.d,h:design.h,category:design.category,shape:design.shape,catalogOnly:true};
 PARTS[design.type].designId=design.designId;
}
export const COLORS=['#e8494e','#f5b942','#f0df54','#31b781','#3998ee','#895be5','#f5f6fa','#252b37','#a9bacb','#ed7db0','#a66b43','#f5cd2f','#f57c00','#237841','#a85f9d','#c9ae7b','#583927'];
export const dims=b=>{const p=PARTS[b.type];return {w:b.r%2?p.d:p.w,d:b.r%2?p.w:p.d,h:p.h}};
export const center=b=>{const {w,d,h}=dims(b);return [b.x+w/2,(b.y+h/2)*UNIT_Y,b.z+d/2]};
export function* cells(b){const {w,d,h}=dims(b);for(let x=b.x;x<b.x+w;x++)for(let y=b.y;y<b.y+h;y++)for(let z=b.z;z<b.z+d;z++)yield `${x},${y},${z}`;}
export function occupancy(blocks){const map=new Map();for(const b of blocks)for(const k of cells(b))map.set(k,b.id);return map;}
export function canPlace(b,map,ignore=new Set()){if(!Object.hasOwn(PARTS,b.type)||![b.x,b.y,b.z,b.r].every(Number.isInteger)||b.r<0||b.r>3)return false;const {w,h,d}=dims(b);if(b.y<0||b.y+h>MAX_COORD||b.x< -MAX_COORD||b.x+w>MAX_COORD||b.z< -MAX_COORD||b.z+d>MAX_COORD)return false;for(const k of cells(b))if(map.has(k)&&!ignore.has(map.get(k)))return false;return true;}
// Interactive placement needs ground contact or a vertical connection above or below.
// Keep saved-world validation independent of block order and construction rules.
export function canBuild(b,map,ignore=new Set()){
 if(!canPlace(b,map,ignore))return false;
 if(b.y===0)return true;
 const {w,h,d}=dims(b);
 for(let x=b.x;x<b.x+w;x++)for(let z=b.z;z<b.z+d;z++){
  for(const y of [b.y-1,b.y+h]){
   const key=`${x},${y},${z}`;
   if(map.has(key)&&!ignore.has(map.get(key)))return true;
  }
 }
 return false;
}
export function validateWorld(world){if(!world||typeof world.name!=='string'||!world.name.trim()||world.name.length>100||!Array.isArray(world.blocks)||world.blocks.length>MAX_BLOCKS)throw Error('Invalid world or block limit exceeded');const map=new Map(),ids=new Set();const blocks=world.blocks.map(b=>{if(!b||typeof b.id!=='string'||b.id.length>80||!b.id||ids.has(b.id)||typeof b.color!=='string'||!/^#[0-9a-f]{6}$/i.test(b.color)||!canPlace(b,map))throw Error('Invalid or overlapping block');const clean={id:b.id,type:b.type,x:b.x,y:b.y,z:b.z,r:b.r,color:b.color};ids.add(b.id);for(const k of cells(clean))map.set(k,b.id);return clean});return {version:2,name:world.name.trim(),blocks};}
export function snapped(hit,normal,part,r){const size=dims({type:part,r});const p=[hit[0],hit[1]/UNIT_Y,hit[2]];const sizes=[size.w,size.h,size.d];let pos=p.map((v,i)=>Math.floor(v-sizes[i]/2+0.5));let axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));pos[axis]=Math.round(p[axis])-(normal[axis]<0?sizes[axis]:0);pos[1]=Math.max(0,pos[1]);return {x:pos[0],y:pos[1],z:pos[2]};}
export function connectedGroups(blocks){const map=occupancy(blocks),byId=new Map(blocks.map(b=>[b.id,b])),seen=new Set(),groups=[];for(const b of blocks){if(seen.has(b.id))continue;const queue=[b],group=[];seen.add(b.id);for(let i=0;i<queue.length;i++){const curr=queue[i];group.push(curr);for(const k of cells(curr)){const [x,y,z]=k.split(',').map(Number);for(const [a,c,d] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const id=map.get(`${x+a},${y+c},${z+d}`);if(id&&!seen.has(id)){seen.add(id);queue.push(byId.get(id));}}}}groups.push(group)}return groups;}
export function carTemplate(id=()=>crypto.randomUUID()){let blocks=[];const add=(type,x,y,z,color,r=0)=>blocks.push({id:id(),type,x,y,z,r,color});add('p46',-2,5,-3,'#3998ee');add('b24',-1,6,-2,'#e8494e');add('motor',-1,6,2,'#f5b942');add('b22',-1,9,-2,'#f5f6fa');for(const x of [-3,2])for(const z of [-3,1])add('wheel',x,0,z,'#252b37');return {version:2,name:'Roadster',blocks};}
