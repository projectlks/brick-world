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
