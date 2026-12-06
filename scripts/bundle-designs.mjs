import fs from 'node:fs/promises';
import {DESIGN_CATALOG} from '../src/design-catalog.mjs';
const base='https://library.ldraw.org/library/official/';
const cache=new Map(),credits=new Map();
async function source(name,root=false){
 name=name.replaceAll('\\','/').toLowerCase();
 if(!/^[a-z0-9_./-]+\.dat$/.test(name)||name.includes('..'))throw Error('Unsafe dependency '+name);
 const key=(root?'root:':'')+name;
 if(cache.has(key))return cache.get(key);
 const job=(async()=>{for(const prefix of root?['parts/']:name.startsWith('s/')?['parts/']:['p/','parts/']){
   const url=base+prefix+name;let res;for(let attempt=0;attempt<6;attempt++){await new Promise(r=>setTimeout(r,attempt?Math.min(20000,2000*2**attempt):300));res=await fetch(url,{signal:AbortSignal.timeout(30000)});if(res.status!==429&&res.status<500)break;}
   if(res.status===404)continue;if(!res.ok)throw Error(url+' '+res.status);
   const text=await res.text();if(!text.startsWith('0 ')||!/^0 !LICENSE .*CC BY 4\.0/m.test(text))throw Error('Unexpected format or licence '+url);
   credits.set(url,{url,author:text.match(/^0 Author: (.*)$/m)?.[1]?.trim()||'See source',license:'CC BY 4.0'});
   return text.replaceAll('\r','');
  }throw Error('Missing '+name);})();cache.set(key,job);return job;
}
await fs.mkdir('public/models/designs',{recursive:true});
// Reuse previously packed sources when resuming a refresh, including their attribution.
for(const file of await fs.readdir('public/models/designs'))if(file.endsWith('.mpd')){
 const packed=await fs.readFile('public/models/designs/'+file,'utf8');
 for(const match of packed.matchAll(/^0 FILE ([^\n]+)\n([\s\S]*?)(?=^0 NOFILE)/gm)){
  const name=match[1],text=match[2],prefix=/^0 !LDRAW_ORG .*Primitive/m.test(text)?'p/':'parts/',url=base+prefix+name;
  cache.set(name,Promise.resolve(text));cache.set('root:'+name,Promise.resolve(text));
  credits.set(url,{url,author:text.match(/^0 Author: (.*)$/m)?.[1]?.trim()||'See source',license:'CC BY 4.0'});
 }
}
for(const part of DESIGN_CATALOG){
 const files=new Map();
 async function collect(name,root=false){name=name.replaceAll('\\','/').toLowerCase();if(files.has(name))return;const text=await source(name,root);files.set(name,text);const deps=[...text.matchAll(/^1\s+[^\n]*?\s([^\s]+\.dat)\s*$/gm)].map(m=>m[1]);for(const dep of deps)await collect(dep);}
 await collect(part.file,true);
 const packed=[...files].map(([name,text])=>'0 FILE '+name+'\n'+text+'\n0 NOFILE\n').join('\n');
 await fs.writeFile('public/models/designs/'+part.designId+'.mpd',packed);
 console.log(part.designId,part.name,files.size+' source files');
}
await fs.writeFile('public/models/designs/credits.json',JSON.stringify({source:'LDraw official parts library',license:'https://creativecommons.org/licenses/by/4.0/',retrieved:new Date().toISOString(),files:[...credits.values()]},null,2));
console.log('Bundled',DESIGN_CATALOG.length,'designs');
