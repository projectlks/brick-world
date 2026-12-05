import {canBuild,cells,occupancy,MAX_BLOCKS,validateWorld} from './blocks.mjs';
export const HOUSE_SOURCE='https://www.lego.com/cdn/product-assets/product.bi.core.pdf/6262053.pdf#page=6';
export const HOUSE_NAME='Little house - Classic 11001';
const yellow='#f5cd2f',orange='#f57c00',green='#237841',pink='#a85f9d',tan='#c9ae7b',brown='#583927';
const piece=(type,x,y,z,color,r=0)=>({type,x,y,z,color,r});
// Reconstructed from official 11001 instructions, printed pages 6-11, steps 1-9.
// The frame and inserted pane from step 3 are one reusable editor assembly.
export const HOUSE_STEPS=[
 {title:'Foundation',note:'Set the green base on the ground, then add the yellow wall base.',parts:[piece('p44',-2,0,-2,green),piece('b24',-2,1,-2,yellow,1)]},
 {title:'Window supports',note:'Put one brick at each end of the wall.',parts:[piece('b12',-2,4,-2,yellow),piece('b12',1,4,-2,yellow)]},
 {title:'Window',note:'The brown frame and clear pane are already assembled. Place it toward the front of the opening.',parts:[piece('windowGlass',-1,4,-1,brown)]},
 {title:'Raise the walls',note:'Add another brick above each window support.',parts:[piece('b12',-2,7,-2,yellow),piece('b12',1,7,-2,yellow)]},
 {title:'Join the walls',note:'Bridge both walls with the yellow plate.',parts:[piece('p24',-2,10,-2,yellow,1)]},
 {title:'Lower roof',note:'Add the center brick and two orange slopes with their high ends facing inward.',parts:[piece('b22',-1,11,-2,yellow),piece('slope',-3,11,-2,orange,3),piece('slope',1,11,-2,orange,1)]},
 {title:'Upper roof',note:'Place two more inward-facing slopes above the lower roof.',parts:[piece('slope',-2,14,-2,orange,3),piece('slope',0,14,-2,orange,1)]},
 {title:'Chimney and plant',note:'Add the tan cone to the roof and the green cone to the garden.',parts:[piece('cone11',-1,17,-2,tan),piece('cone11',1,1,1,green)]},
 {title:'Flowers',note:'Finish with a flower on the plant and another on the green base.',parts:[piece('flower11',1,4,1,pink),piece('flower11',0,1,1,pink)]},
];
const matches=(a,b)=>['type','x','y','z','r','color'].every(k=>a[k]===b[k]);
export function houseProgress(blocks){const done=HOUSE_STEPS.map(step=>step.parts.every(p=>blocks.some(b=>matches(b,p))));return {done,next:done.indexOf(false),completed:done.filter(Boolean).length};}
export function addHouseStep(blocks,id=()=>crypto.randomUUID()){
 const {next}=houseProgress(blocks);if(next<0)return blocks;
 const result=[...blocks],map=occupancy(blocks);
 for(const p of HOUSE_STEPS[next].parts){
  if(result.some(b=>matches(b,p)))continue;
  const b={...p,id:id()};
  if(result.length>=MAX_BLOCKS||!canBuild(b,map))throw Error('The next step is blocked. Undo changes in the house area or restart the guide.');
  result.push(b);for(const key of cells(b))map.set(key,b.id);
 }
 return result;
}
export function houseTemplate(id=()=>crypto.randomUUID()){return validateWorld({name:HOUSE_NAME,blocks:HOUSE_STEPS.flatMap(s=>s.parts.map(p=>({...p,id:id()})))});}
export function houseInventory(){const rows=new Map();for(const step of HOUSE_STEPS)for(const p of step.parts){const key=p.type+'|'+p.color;const row=rows.get(key)||{type:p.type,color:p.color,count:0};row.count++;rows.set(key,row);}return [...rows.values()];}
