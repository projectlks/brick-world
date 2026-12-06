"use client";
import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {DESIGN_CATALOG,findDesign} from './design-catalog.mjs';
import {PARTS} from './blocks.mjs';
import {loadDesignGeometry,makeMesh,disposeMaterial} from './geometry.mjs';

function Preview({type,color,onReady}){
 const host=useRef(null);
 useEffect(()=>{
  let disposed=false,renderer,mesh,controls,frame,observer;
  onReady('loading');
  loadDesignGeometry(type).then(()=>{
   if(disposed)return;
   try{
    const el=host.current;renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));el.appendChild(renderer.domElement);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,200);
    scene.add(new T.HemisphereLight('#ffffff','#7c8c9b',2.2));
    const light=new T.DirectionalLight('#ffffff',3);light.position.set(5,8,5);scene.add(light);
    mesh=makeMesh({type,color,x:0,y:0,z:0,r:0});mesh.position.set(0,0,0);scene.add(mesh);
    const p=PARTS[type],radius=Math.hypot(p.w,p.d,p.h/3)/2;
    camera.position.set(radius*1.8,radius*1.6,radius*2.2);
    controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.minDistance=radius;controls.maxDistance=radius*8;
    observer=new ResizeObserver(()=>{const {clientWidth:w,clientHeight:h}=el;if(w&&h){renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}});observer.observe(el);
    const render=()=>{frame=requestAnimationFrame(render);controls.update();renderer.render(scene,camera);};render();onReady('ready');
   }catch{onReady('preview-unavailable');}
  }).catch(()=>{if(!disposed)onReady('error');});
  return()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();if(mesh)disposeMaterial(mesh.material);renderer?.dispose();renderer?.domElement.remove();};
 },[type,color,onReady]);
 return <div className="design-preview" ref={host} role="img" aria-label="Interactive 3D part preview"/>;
}

export default function DesignImporter({color,availableTypes,disabled,onAdd,onClose}){
 const [query,setQuery]=useState(''),[design,setDesign]=useState(null),[message,setMessage]=useState(''),[preview,setPreview]=useState('loading'),[chosenColor,setColor]=useState(color),[retry,setRetry]=useState(0);
 const container=useRef(null),input=useRef(null);
 useEffect(()=>{const previous=document.activeElement;input.current?.focus();return()=>previous?.focus();},[]);
 function lookup(value){
  setQuery(value);setPreview('loading');const part=findDesign(value);setDesign(part);
  setMessage(part?'':/^\d{4,5}$/.test(value.trim())?'This Design ID is not supported yet. Choose an ID from the supported list below.':'Enter a 4 or 5 digit Design ID, for example 3001. Element IDs are not supported.');
 }
 function keydown(e){
  if(e.key==='Escape'){e.stopPropagation();onClose();}
  if(e.key==='Tab'){
   const items=[...container.current.querySelectorAll('button:not(:disabled),input,a[href],summary')].filter(el=>el.getClientRects().length);
   if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus();}
   else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus();}
  }
 }
 const already=design&&availableTypes.has(design.type);
 return <div className="modal-backdrop" onClick={onClose}>
  <section className="modal design-modal" role="dialog" aria-modal="true" aria-labelledby="design-title" ref={container} onKeyDown={keydown} onClick={e=>e.stopPropagation()}>
   <div className="modal-header"><h2 id="design-title">Add by Design ID</h2><button onClick={onClose} aria-label="Close Design ID dialog">Close</button></div>
   <p className="hint">{DESIGN_CATALOG.length} supported designs: bricks, plates, tiles and slopes. Models are bundled with the app.</p>
   <form className="design-search" onSubmit={e=>{e.preventDefault();lookup(query);}}>
    <label htmlFor="design-id">Design ID</label><div><input id="design-id" ref={input} value={query} maxLength={24} inputMode="numeric" placeholder="e.g. 3001" onChange={e=>{setQuery(e.target.value);setDesign(null);setMessage('');}}/><button type="submit" className="primary">Find brick</button></div>
   </form>
   {message&&<p className="design-error" role="alert">{message}</p>}
   {design&&<div className="design-result">
    <h3>{design.name}</h3><p className="hint">Design ID {design.designId} · {design.category} · {design.w} × {design.d} studs · {design.h} plate{design.h===1?'':'s'} high</p>
    <Preview key={design.type+'-'+retry} type={design.type} color={chosenColor} onReady={setPreview}/>
    <div role="status" className="hint">{preview==='loading'?'Loading 3D model…':preview==='error'?'The model could not load. Check the app connection and retry.':preview==='preview-unavailable'?'3D preview is unavailable on this device. The part model is ready.':'Drag to rotate · Scroll to zoom'}</div>
    {preview==='error'&&<button onClick={()=>setRetry(n=>n+1)}>Retry model</button>}
    <label className="custom-color">Part color<input aria-label="Imported part color" type="color" value={chosenColor} onChange={e=>setColor(e.target.value)}/></label>
    <p className="hint">{already?'Already in your library. Use this part without adding a duplicate.':'Add to your library, then click the ground or a connected block to place it.'}</p>
    <button className="primary wide" disabled={disabled||!['ready','preview-unavailable'].includes(preview)} onClick={()=>onAdd(design,chosenColor)}>{already?'Use this brick':'Add to library'}</button>
    <a className="source-link" href={'https://library.ldraw.org/library/official/parts/'+design.file} target="_blank" rel="noreferrer">LDraw source: {design.file}</a>
   </div>}
   <details className="design-supported"><summary>Supported Design IDs ({DESIGN_CATALOG.length})</summary>{['Bricks','Plates','Tiles','Slopes'].map(category=><div key={category}><h4>{category}</h4><div className="design-id-list">{DESIGN_CATALOG.filter(p=>p.category===category).map(p=><button key={p.designId} onClick={()=>lookup(p.designId)} title={p.name}>{p.designId} <small>{p.name}</small></button>)}</div></div>)}</details>
   <p className="hint">LDraw community models · <a className="source-link" href="/models/designs/credits.json" target="_blank" rel="noreferrer">Authors and CC BY 4.0 credits</a>Placement uses this app's grid and simplified support rules.</p>
  </section>
 </div>;
}
