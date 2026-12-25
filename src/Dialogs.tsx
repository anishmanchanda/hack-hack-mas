import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Download, Play, X, CircleCheck,Stamp} from 'lucide-react'
import {keys,type Config,type Field,type Label} from './model'
import type {Report} from './solver'

export function Dialog({title,close,children}:{title:string,close:()=>void,children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}} aria-label={title}>
    <div className="modal-body">
      <div className="between"><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X/></button></div>
      {children}
    </div>
  </dialog>
}
export const pct=(a:number,b:number)=>Number((100*a/b).toFixed(2))+'%'
export function Results({report:r,c,replay,solve}:{report:Report,c:Config,replay:()=>void,solve:()=>void}){
  return <>
    <div className={'score '+(r.failed?'bad':'good')}><strong>{r.failed} of {r.total}</strong> pieces lose at least one detail</div>
    <p>Each {c.straight?'rectangular':'edge-connected'} piece with at least {c.min} {c.min===1?'tablet':'tablets'} counts once, including the intact strip.</p>
    {keys.map((k,i)=><div key={k} className="loss">
      <span>{k} lost</span><div className="bar"><i style={{width:pct(r.missing[i],r.total)}}/></div>
      <span>{r.missing[i]}/{r.total}</span><b>{pct(r.missing[i],r.total)}</b>
    </div>)}
    <p className="muted">Fractions are exact. Percentages are rounded. These are possible shapes, not sale probabilities.</p>
    <div className="buttons">{!!r.failed&&<button className="secondary" onClick={replay}><Play/>Replay worst piece</button>}
      <button className="primary" onClick={solve}><Stamp/>Fewest stamps</button></div>
  </>
}
function Agreement({file,fields}:{file:string,fields:string}){
  const [result,set]=useState('')
  const [counts,setCounts]=useState<{same:number,total:number,brute:number}>()
  useEffect(()=>{
    fetch('./'+file).then(r=>r.ok?r.text():Promise.reject()).then(t=>{
      const [head,...rows]=t.trim().split(/\r?\n/).map(r=>r.split(','))
      const at=(k:string)=>head.indexOf(k),a=at('typescript'),b=at('cp_sat'),d=at('brute_force')
      const same=rows.filter(r=>r[a]===r[b]&&(!r[d]||r[d]===r[a])).length
      setCounts({same,total:rows.length,brute:rows.filter(r=>r[d]).length})
    }).catch(()=>set('The saved comparison could not be loaded.'))
  },[])
  if(!counts) return <p>{result||'Loading the saved comparison…'}</p>
  return <div className="score good"><strong>{counts.same} of {counts.total}</strong> saved cases give the same {fields} in this app’s solver and in a separate Python solver (OR-Tools CP-SAT).{counts.brute>0&&` Brute force also checked ${counts.brute} of them.`}</div>
}
export function Help(){
  return <>
    <p>Imagine selling part of a tablet strip. Does the buyer still have the name, strength, batch and expiry?</p>
    <h3>Cut the sample</h3>
    <p>Click scissors or a dashed seam to split the current piece. Use single snips for one pocket edge at a time. A field survives if one copy stays complete. B marks the batch and EXP marks expiry.</p>
    <h3>Test every piece</h3>
    <p>Try every piece checks all edge-connected groups meeting the minimum, even when a leftover is smaller. Straight cuts restrict the search to rectangles. Manual cuts can still make undersized pieces.</p>
    <h3>Prove a minimum</h3>
    <p>Fewest stamps searches every pocket subset for the smallest layout that hits all allowed pieces. Each stamp repeats all four fields. Disjoint pieces give a visual lower bound when available.</p>
    <p>Check the letter height in Edit strip. Printed area counts one rectangle per text line, excluding margins. The PDF uses Courier Bold and a 1 mm margin for stamps. Inspect the paper output at actual size.</p>
    <h3>Compare ways of printing</h3>
    <p>Repeating print copies the text block over the whole foil without lining it up with the pockets. The page tests every possible shift of that pattern. Stamps must line up, so the page shows how far the print may slip before a stamp crosses a cut line. This is geometry only: no foil has been printed on a press.</p>
    <h3>Split the label</h3>
    <p>Each detail is placed on its own, one line per copy. The HiGHS solver minimises printed characters while every allowed piece keeps all four details and no pocket gets more lines than fit. It also finds the largest letters that still work.</p>
    <h3>Separate solvers, same answers</h3>
    <Agreement file="comparison.csv" fields="stamp count"/>
    <Agreement file="split-comparison.csv" fields="split label result"/>
    <div className="link-row"><a download href="./comparison.csv">Stamp comparison CSV</a><a download href="./split-comparison.csv">Split comparison CSV</a><a download href="./sample-original.pdf">Sample PDF</a><a download href="./sample-optimized.pdf">Optimized PDF</a></div>
  </>
}
type Drift={x:number,y:number}
export async function download(c:Config,label:Label,fields:Field[],rescue=false,drift?:Drift){
  const {printPage,saveFile}=await import('./print')
  saveFile(await printPage(c,label,fields,rescue,drift),rescue?'rescue-label.pdf':'cut-strip.pdf')
}
export function Rescue({c}:{c:Config}){
  const [text,setText]=useState<Label>({Name:'',Strength:'',Batch:'',Expiry:''})
  const [confirmed,confirm]=useState(false)
  const valid=keys.every(k=>/^[ -~]+$/.test(text[k])&&!!text[k].trim())
  return <form onSubmit={e=>{e.preventDefault();if(valid&&confirmed)void download({...c,cap:1.6},text,[],true)}}>
    <p>Copy all four details from the intact original before separating a piece. Never guess missing information.</p>
    <div className="input-grid">{keys.map(k=><label key={k}>{k}
      <input required maxLength={40} value={text[k]} onChange={e=>{confirm(false);setText({...text,[k]:e.target.value})}}/>
    </label>)}</div>
    <p className="muted">Use basic Latin characters, numbers and punctuation. Everything stays in this tab.</p>
    <label className="confirm"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>I verified every detail against the original strip.</label>
    <button className="primary wide" disabled={!valid||!confirmed}><Download/>Download rescue PDF</button>
  </form>
}
export function Export({c,label,fields,warning,drift}:{c:Config,label:Label,fields:Field[],warning:string,drift?:Drift}){
  return <>
    <p>Export the entire foil with pocket guides, including your current field placements. Trial cuts and photos are omitted.</p>
    <div className="paper">
      <strong>{c.w*c.cols} × {c.h*c.rows} mm</strong> · {c.cols*c.rows} pockets
      <p>{label.Name} · {label.Strength} · B {label.Batch} · EXP {label.Expiry}</p>
      Fictional medicine · Sample data
    </div>
    <p>Choose A4 landscape and print at 100% scale. Check the 50 mm reference line with a ruler.</p>
    {warning?<p className="warn">{warning}</p>:<p className="green inline"><CircleCheck/>Layout ready for a paper test</p>}
    <button className="wide primary" disabled={!!warning} onClick={()=>download(c,label,fields,false,drift)}><Download/>Download PDF</button>
  </>
}
