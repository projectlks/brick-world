function db(){return new Promise((resolve,reject)=>{const request=indexedDB.open('brick-world',1);request.onupgradeneeded=()=>request.result.createObjectStore('worlds',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function run(mode,fn){const database=await db();try{return await new Promise((resolve,reject)=>{const tx=database.transaction('worlds',mode),request=fn(tx.objectStore('worlds'));tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{database.close()}}
export const saveLocal=world=>run('readwrite',s=>s.put({...world,id:world.id||crypto.randomUUID(),updated:Date.now()}));
export const listLocal=()=>run('readonly',s=>s.getAll());
export const deleteLocal=id=>run('readwrite',s=>s.delete(id));
