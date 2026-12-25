import {useEffect,useMemo,useState} from 'react'
import {ArrowRight,Check,ChevronDown,CircleHelp,Download,Grid2X2,Info,Minus,MousePointer2,Plus,Printer,RotateCcw,ScanLine,Scissors,ShieldCheck,SlidersHorizontal,Stamp,Tag,Undo2,Upload,X} from 'lucide-react'
import {components,count,coverage,defaults,fieldMasks,keys,list,makeFields,metrics,overlaps,replay,sample,size,slice,survives,type Config,type Field} from './model'
import {Foil,colors} from './Foil'
import {Dialog,Export,Help,Rescue,Results} from './Dialogs'
import type {Report} from './solver'

// On a phone the controls sit below the strip, so bring the strip back into view.
const showStrip=()=>setTimeout(()=>document.querySelector('.workspace-main')?.scrollIntoView?.({behavior:'smooth',block:'nearest'}))
const format=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:1})
type Modal='How it works'|'Rescue label'|'Export layout'|'Every piece tested'|null
const presets=[[2,5],[2,4],[3,3],[1,6],[4,4]]
function useSearch(config:Config,fields:Field[]){
  const [state,set]=useState<{config:Config,fields:Field[],result:Report}>()
  const [error,fail]=useState(false)
  useEffect(()=>{
    const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
    w.onmessage=e=>{fail(false);set({config,fields,result:e.data})}
    w.onerror=()=>fail(true)
    w.postMessage({config,fields})
    return ()=>w.terminate()
  },[config,fields])
  return {error,report:state?.config===config&&state.fields===fields?state.result:undefined}
}

export default function App(){
  const [c,configure]=useState(defaults)
  const [history,record]=useState<number[][]>([[]])
  const cuts=history[history.length-1]
  const [edit,setEdit]=useState(false),[snip,setSnip]=useState(false)
  const [placed,place]=useState<Field[]|null>(null)
  const [optimized,optimize]=useState(false),[showProof,prove]=useState(false)
  const [photo,trace]=useState(''),[modal,open]=useState<Modal>(null)
  const [focus,highlight]=useState(0)
  const original=useMemo(()=>placed??makeFields(c,sample),[placed,c])
  const {report:base,error}=useSearch(c,original)
  const fitted=metrics(c,sample)
  const active=optimized&&!!base&&fitted.fits
  const fields=useMemo(()=>active?makeFields(c,sample,base!.stamps):original,[active,base,c,original])
  const {report:verified,error:secondError}=useSearch(c,fields)
  const report=active?verified:base
  const n=size(c),parts=components(c,cuts),masks=fieldMasks(c,fields,cuts)
  const minimum=base?count(base.stamps):0
  const warning=fields.some(f=>!coverage(c,f))?'Text falls outside the foil. Move it or resize the pockets.':
    overlaps(fields)?'Some fields overlap. Move them apart or resize the pockets.':''
  const reset=()=>{record([[]]);highlight(0);prove(false)}
  function change(patch:Partial<Config>,resetFields=false){
    const next={...c,...patch}
    next.min=Math.min(next.min,size(next))
    configure(next);reset()
    if(next.straight)setSnip(false)
    if(resetFields){place(null);optimize(false)}
  }
  function solve(){
    reset();setEdit(false);open(null);optimize(true);showStrip()
  }
  function move(i:number,x:number,y:number){
    const f=fields[i]
    const clamp=(v:number,max:number)=>Math.max(0,Math.min(max,Math.round(v*10)/10))
    place(fields.map((v,j)=>i===j?{...f,x:clamp(x,c.cols*c.w-f.w),y:clamp(y,c.rows*c.h-f.h)}:v))
    optimize(false)
  }
  function undo(){
    record(history.slice(0,-1));highlight(0)
  }
  const proof=showProof&&base?base.proof:[]
  const mode=c.straight?'Straight cuts':'All connected pieces'
  return <>
    <header><div className="shell top">
      <div className="brand"><img src="./mark.svg" alt="" width="36" height="36"/>Cut Strip</div>
      <div className="actions">
        <button className="plain help" onClick={()=>open('How it works')} aria-label="How it works"><CircleHelp/><span>How it works</span></button>
        <span className="divider"/>
        <button className="secondary rescue" onClick={()=>open('Rescue label')}><Tag/>Rescue label</button>
        <button className="navy" onClick={()=>open('Export layout')}><Download/>Export<span> layout</span></button>
      </div>
    </div></header>
    <main className="shell">
      <div className="intro between">
        <div><h1>Strip simulator</h1>
          <p>Cut a tablet strip to see which pieces keep their printed details.</p>
        </div>
        <label className="preset"><Grid2X2/> {c.rows} × {c.cols} strip <span className="sample">Sample</span><ChevronDown/>
          <select value={c.rows+'x'+c.cols} aria-label="Sample strip" onChange={e=>{
            const [rows,cols]=e.target.value.split('x').map(Number)
            change({...defaults,rows,cols},true);setEdit(false);trace('')
          }}>
            {!presets.some(([a,b])=>a===c.rows&&b===c.cols)&&<option value={c.rows+'x'+c.cols}>Custom</option>}
            {presets.map(([a,b])=><option value={a+'x'+b} key={a+'x'+b}>{a} × {b} strip</option>)}
          </select>
        </label>
      </div>
      <div className="layout">
        <div className="workspace stack">
          <section className="panel workspace-main">
            <div className="toolbar between">
              <div className="tabs">
                <button aria-pressed={!edit} onClick={()=>setEdit(false)}><Scissors/>Cut mode</button>
                <button aria-pressed={edit} onClick={()=>{reset();setEdit(true)}}><SlidersHorizontal/>Edit strip</button>
              </div>
              <div className="tools">
                {!edit&&<button className="plain" aria-label="Undo cut" disabled={!cuts.length} onClick={undo}><Undo2/><span>Undo</span></button>}
                <button className="plain" aria-label={edit?'Reset fields':'Reset cuts'} onClick={()=>{reset();if(edit){place(null);optimize(false);trace('')}}}><RotateCcw/><span>Reset{edit?' fields':''}</span></button>
              </div>
            </div>
            {edit&&<div className="editor">
              <div className="dimensions">{([['rows','Rows',1,Math.min(4,Math.floor(16/c.cols))],['cols','Columns',1,Math.min(8,Math.floor(16/c.rows))],['w','Width · mm',12,30],['h','Height · mm',12,30]] as const).map(([k,l,a,b])=>
                <label key={k}>{l}<select aria-label={l} value={c[k]} onChange={e=>change({[k]:+e.target.value},true)}>{list(b-a+1).map(i=><option key={i}>{a+i}</option>)}</select></label>)}
                <label>Letter height · mm<select aria-label="Letter height" value={c.cap} onChange={e=>change({cap:+e.target.value},true)}>
                  {list(21).map(i=><option key={i} value={(10+i)/10}>{((10+i)/10).toFixed(1)}</option>)}
                </select></label>
              </div>
              <div className="between trace"><span>Pocket dimensions · up to 16 tablets. Resizing resets fields.</span>
                {photo?<button className="plain" onClick={()=>trace('')}><X/>Remove photo</button>:<label className="upload"><Upload/>Trace photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
                  const f=e.target.files?.[0]
                  if(!f)return
                  const reader=new FileReader()
                  reader.onload=()=>trace(String(reader.result))
                  reader.readAsDataURL(f)
                }}/></label>}
              </div>
            </div>}
            <div className="canvas">
              <Foil c={c} fields={fields} cuts={cuts} editing={edit} stamped={active} snip={snip} photo={photo} proof={proof} focus={focus}
                onCut={e=>{record([...history,slice(c,cuts,e,snip)]);highlight(0);prove(false)}} onMove={move}/>
            </div>
            <div className="hint between">
              <span className="inline"><MousePointer2/>{edit?'Drag each printed field into position.':showProof?'Each color is a separate allowed piece.':snip?'Click scissors to cut one pocket edge.':'Click a dashed line or scissors to cut.'}</span>
              {edit?<button className="link" onClick={()=>setEdit(false)}>Done editing <Check/></button>:!c.straight&&<label className="inline"><input type="checkbox" checked={snip} onChange={()=>setSnip(!snip)}/>Single snips</label>}
            </div>
          </section>
          {warning&&<div className="warn">{warning}</div>}
          {optimized&&base&&<section className="panel answer" aria-live="polite">
            <div className="between"><h2>{minimum} {minimum===1?'stamp':'stamps'} needed</h2>
              <button className="link" onClick={()=>{reset();optimize(false)}}>Restore original</button>
            </div>
            {!fitted.fits?<p className="warn">The minimum is theoretical. A complete stamp won’t fit, so the original layout is still shown.</p>:<p>{c.min===1?'Single tablets can be sold. Every pocket needs a stamp.':'Each allowed piece contains at least one complete stamp.'} {verified&&verified.failed===0&&'Checked all '+verified.total+' pieces.'}</p>}
            {base.proof.length?<><p>{minimum} non-overlapping pieces each need their own stamp. {minimum>1?minimum-1+' cannot cover them all.':'Zero cannot cover any.'}</p>
              <button className="secondary" onClick={()=>{reset();prove(!showProof)}}>{showProof?'Hide proof':'Show proof'}<Grid2X2/></button></>:<p>Minimum found by exhaustive search. No disjoint-piece proof is available.</p>}
          </section>}
          <section className="panel details">
            <div className="between"><h2>Piece details <span className="badge">{parts.length} {parts.length===1?'piece':'pieces'}</span></h2>
              {focus!==0&&<button className="link" onClick={()=>highlight(0)}>Clear replay</button>}
            </div>
            <table><thead><tr><th>Piece</th><th>Tablets</th>{keys.map(k=><th key={k}>{k}</th>)}</tr></thead>
              <tbody>{parts.map((part,i)=><tr key={part} className={focus===part?'focused':''}>
                <td><span className="piece-id" style={{background:colors[i%colors.length]}}>{String.fromCharCode(65+i)}</span>{focus===part&&<small>Worst</small>}</td>
                <td>{count(part)}{count(part)<c.min&&<small>Below min.</small>}</td>
                {survives(part,masks).map((ok,j)=><td key={j}><span className={'status '+(ok?'good':'bad')}>{ok?<Check/>:<X/>}<span>{ok?sample[keys[j]]:'Lost'}</span><b>{ok?'Kept':'Lost'}</b></span></td>)}
              </tr>)}</tbody>
            </table>
            <div className="about-sample">Fictional medicine · Sample data</div>
          </section>
        </div>
        <aside className="stack">
          <section className="panel rules">
            <h2>Test your layout</h2>
            <div className="setting">Smallest piece sold</div>
            <div className="stepper">
              <button aria-label="Decrease minimum" onClick={()=>change({min:c.min-1})} disabled={c.min===1}><Minus/></button>
              <strong>{c.min} {c.min===1?'tablet':'tablets'}</strong>
              <button aria-label="Increase minimum" onClick={()=>change({min:c.min+1})} disabled={c.min===n}><Plus/></button>
            </div>
            <label className="between toggle-row">Straight cuts only
              <button role="switch" aria-checked={c.straight} aria-label="Straight cuts only" className="toggle" onClick={()=>change({straight:!c.straight})}><span/></button>
            </label>
            {c.straight&&<small>Only rectangles from edge-to-edge cuts.</small>}
            {c.min===1&&<p className="single">Every pocket needs a stamp for single-tablet sales.</p>}
            <hr/>
            <button className="wide primary" onClick={()=>open('Every piece tested')} disabled={!report}><ScanLine/>Try every piece<ArrowRight className="end"/></button>
            <button className="wide secondary blue" onClick={solve} disabled={!base}><Stamp/>Fewest stamps</button>
            {(error||secondError)&&<p role="alert">Couldn’t run the search. Reload this page to retry.</p>}
          </section>
          <section className="panel compare">
            <h2><Printer/>Print comparison</h2>
            {[[n,'Every pocket'],[minimum,'Fewest stamps']].map(([number,title])=><div className="measure" key={title}>
              <div className="between"><span>{title}</span><strong>{number||'…'} {number===1?'stamp':'stamps'}</strong></div>
              <div className="bar"><i style={{width:(+number/n*100)+'%'}}/></div>
              <small>{number?format(+number*fitted.area):'…'} mm²</small>
            </div>)}
            <hr/>
            <div className={'fit inline '+(fitted.fits?'green':'orange')}><ShieldCheck/>{fitted.fits?'Full stamp fits':'Full stamp won’t fit'}</div>
            <p>{format(fitted.width)} × {format(fitted.height)} mm at {c.cap} mm letter height<br/>{c.w} × {c.h} mm pocket · 1 mm margins</p>
            {!fitted.fits&&<p>Both layouts need more room. Adjust pocket size or letter height in Edit strip.</p>}
          </section>
        </aside>
      </div>
      <footer><Info/>Checks whether printed details survive cutting. It does not assess medicine quality, legal compliance or whether a strip should be cut.</footer>
    </main>
    {modal&&<Dialog title={modal} close={()=>open(null)}>
      {modal==='How it works'?<Help/>:modal==='Rescue label'?<Rescue c={c}/>:modal==='Export layout'?<Export c={c} label={sample} fields={fields} warning={warning}/>:report?<><span className="badge">{mode}</span><Results c={c} report={report} solve={solve} replay={()=>{
        setEdit(false);prove(false);record([[],replay(c,report.worst)]);highlight(report.worst);open(null);showStrip()
      }}/></>:null}
    </Dialog>}
  </>
}
