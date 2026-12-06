import {dims,occupancy,canPlace,canBuild} from './blocks.mjs';

// Match the top/bottom stud connections used for construction and falling.
export function connectedSelection(blocks,id,map=occupancy(blocks)){
 const byId=new Map(blocks.map(b=>[b.id,b]));
 if(!byId.has(id))return [];
 const ids=[id],seen=new Set(ids);
 for(let i=0;i<ids.length;i++){
  const b=byId.get(ids[i]),{w,h,d}=dims(b);
  for(let x=b.x;x<b.x+w;x++)for(let z=b.z;z<b.z+d;z++)for(const y of [b.y-1,b.y+h]){
   const neighbor=map.get(x+','+y+','+z);
   if(byId.has(neighbor)&&!seen.has(neighbor)){seen.add(neighbor);ids.push(neighbor);}
  }
 }
 return ids;
}

// Translate the whole selection atomically; its original cells are not obstacles.
export function translateSelection(blocks,ids,delta){
 if(!ids.length||!['x','y','z'].every(k=>Number.isInteger(delta[k])))return null;
 const selected=new Set(ids),map=occupancy(blocks);
 const moving=blocks.filter(b=>selected.has(b.id));
 if(moving.length!==selected.size)return null;
 const translated=moving.map(b=>({...b,x:b.x+delta.x,y:b.y+delta.y,z:b.z+delta.z}));
 if(!translated.every(b=>canPlace(b,map,selected)))return null;
 // Internal connections travel with the group; at least one external anchor is required.
 if(!translated.some(b=>canBuild(b,map,selected)))return null;
 const replacements=new Map(translated.map(b=>[b.id,b]));
 return blocks.map(b=>replacements.get(b.id)??b);
}

// Quarter turns around Y, keeping the selection's minimum X/Z grid corner fixed.
// This also keeps odd/even footprints on whole studs and makes four turns reversible.
export function rotateSelection(blocks,ids,turns=1){
 if(!ids.length||!Number.isInteger(turns))return null;
 const selected=new Set(ids),moving=blocks.filter(b=>selected.has(b.id));
 if(moving.length!==selected.size)return null;
 const steps=((turns%4)+4)%4;
 if(!steps)return blocks;
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(const b of moving){const {w,d}=dims(b);minX=Math.min(minX,b.x);minZ=Math.min(minZ,b.z);maxX=Math.max(maxX,b.x+w);maxZ=Math.max(maxZ,b.z+d);}
 let rotated=moving,width=maxX-minX,depth=maxZ-minZ;
 for(let i=0;i<steps;i++){
  rotated=rotated.map(b=>({...b,x:minX+b.z-minZ,z:minZ+width-(b.x-minX)-dims(b).w,r:(b.r+1)%4}));
  [width,depth]=[depth,width];
 }
 const map=occupancy(blocks);
 if(!rotated.every(b=>canPlace(b,map,selected)))return null;
 if(!rotated.some(b=>canBuild(b,map,selected)))return null;
 const replacements=new Map(rotated.map(b=>[b.id,b]));
 return blocks.map(b=>replacements.get(b.id)??b);
}
