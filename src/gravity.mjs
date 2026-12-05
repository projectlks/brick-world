import {dims} from './blocks.mjs';

// Stud connections join touching top/bottom faces; side contact alone is not a bond.
// Advance all detached assemblies together to their next collision, preserving the grid.
export function settleUnsupported(blocks){
 const items=blocks.map(block=>({block,y:block.y,...dims(block)}));
 const parent=items.map((_,i)=>i),rank=items.map(()=>0),columns=new Map();
 function find(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
 function join(a,b){a=find(a);b=find(b);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++;}
 items.forEach(({block,w,d},i)=>{
  for(let x=block.x;x<block.x+w;x++)for(let z=block.z;z<block.z+d;z++){
   const key=x+','+z;
   if(!columns.has(key))columns.set(key,[]);
   columns.get(key).push(i);
  }
 });
 for(const column of columns.values())column.sort((a,b)=>items[a].y-items[b].y);
 while(true){
  for(const column of columns.values())for(let i=1;i<column.length;i++){
   const lower=items[column[i-1]],upper=items[column[i]];
   if(lower.y+lower.h===upper.y)join(column[i-1],column[i]);
  }
  const grounded=new Set();
  items.forEach((item,i)=>{if(item.y===0)grounded.add(find(i));});
  const moving=items.map((_,i)=>!grounded.has(find(i)));
  if(!moving.some(Boolean))break;
  let drop=Infinity;
  for(const column of columns.values()){
   let floor=0;
   for(const i of column){
    const item=items[i];
    if(moving[i])drop=Math.min(drop,item.y-floor);
    else floor=item.y+item.h;
   }
  }
  // Every event grounds at least one assembly; existing bonds never separate.
  items.forEach((item,i)=>{if(moving[i])item.y-=drop;});
 }
 return items.map(({block,y})=>y===block.y?block:{...block,y});
}
