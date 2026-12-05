import PartIcon from './PartIcon.jsx';
import {PARTS} from './blocks.mjs';
import {HOUSE_SOURCE,HOUSE_STEPS,houseProgress,houseInventory} from './starter.mjs';
export default function StarterGuide({blocks,active,disabled,onStart,onLoad,onAdd,onChoose,onClose}) {
 const {next,completed}=houseProgress(blocks),step=HOUSE_STEPS[next];
 return <section className="starter-guide" aria-label="Little house starter model">
  <div className="panel-title">STARTER MODEL <span>9 steps</span></div>
  <h3>Little house</h3><p className="hint">From LEGO Classic 11001. 18 physical pieces / 17 editor blocks; the window includes its glass.</p>
  <a className="source-link" href={HOUSE_SOURCE} target="_blank" rel="noreferrer">Official instructions (PDF, pp. 6-11)</a>
  {!active ? <div className="starter-actions"><button className="primary wide" disabled={disabled} onClick={onStart}>Build step by step</button><button className="wide" disabled={disabled} onClick={onLoad}>Load complete house</button></div> : <>
   <div className="starter-progress" role="status">{completed} / 9 steps complete</div>
   <progress value={completed} max="9" aria-label="House progress" />
   {step ? <><h4>Step {next+1}: {step.title}</h4><p className="hint">{step.note}</p>
    <div className="step-parts">{step.parts.map((p,i)=><button key={i} disabled={disabled} onClick={()=>onChoose(p)} title={'Choose '+PARTS[p.type].name+' at X '+p.x+', Y '+p.y+', Z '+p.z+', rotation '+p.r*90+' degrees'}><PartIcon part={PARTS[p.type]} color={p.color}/><span>{PARTS[p.type].name}</span><small>X {p.x} / Y {p.y} / Z {p.z}<br/>Rotate {p.r*90} deg</small></button>)}</div>
    <button className="primary wide" disabled={disabled} onClick={onAdd}>Place step {next+1}</button>
   </> : <p className="hint">House complete! Select, move, paint or save your model.</p>}
   <button className="wide" onClick={onClose}>Close guide</button>
  </>}
  <details><summary>Required parts (17 blocks)</summary><ul className="starter-inventory">{houseInventory().map(p=><li key={p.type+p.color}><i style={{background:p.color}}/><span>{p.count} x {PARTS[p.type].name}</span></li>)}</ul></details>
 </section>;
}
