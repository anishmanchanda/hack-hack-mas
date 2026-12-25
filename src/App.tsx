import {useEffect,useMemo,useState} from 'react'
import {ArrowRight,Check,ChevronDown,CircleHelp,Download,Eye,Grid2X2,Info,Minus,MousePointer2,Play,Plus,Printer,RotateCcw,ScanLine,Scissors,ShieldCheck,SlidersHorizontal,Split as SplitIcon,Stamp,Tag,Undo2,Upload,X} from 'lucide-react'
import {components,count,coverage,defaults,fieldMasks,keys,list,makeFields,metrics,overlaps,replay,sample,size,slice,survives,type Config,type Field} from './model'
import {Foil,colors} from './Foil'
import {Dialog,Export,Help,Rescue,Results} from './Dialogs'
import type {Report} from './solver'
import {makeRepeat,pitch,repeatArea,shiftFields,tolerance,type Sweep} from './repeat'
import {splitFields,type Comparison} from './split'
import {SplitPanel} from './SplitPanel'

// On a phone the controls sit below the strip, so bring the strip back into view.
const showStrip=()=>setTimeout(()=>document.querySelector('.workspace-main')?.scrollIntoView?.({behavior:'smooth',block:'nearest'}))
const down1=(n:number)=>(Math.floor(n*10+1e-6)/10).toFixed(1)
const format=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:1})
type Modal='How it works'|'Rescue label'|'Export layout'|'Every piece tested'|null
// How the foil is printed: once, as an unregistered repeat, or in register with the pockets.
type Print='once'|'repeat'|'stamps'|'every'|'split'
const presets=[[2,5,22,22],[2,5,22,12],[2,4,22,22],[3,3,22,22],[1,6,22,22],[4,4,22,22]]
const presetId=(c:Config)=>[c.rows,c.cols,c.w,c.h].join('x')
const presetName=([r,k,,h]:number[])=>`${r} × ${k} ${h<22?'slim ':''}strip`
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

function useSweep(config:Config,gap:number){
  const [state,set]=useState<{config:Config,gap:number,result:Sweep}>()
  useEffect(()=>{
    const w=new Worker(new URL('./sweepWorker.ts',import.meta.url),{type:'module'})
    w.onmessage=e=>set({config,gap,result:e.data})
    w.postMessage({config,gap,label:sample})
    return ()=>w.terminate()
  },[config,gap])
  return state?.config===config&&state.gap===gap?state.result:undefined
}
function useSplit(config:Config,blocked:number,on:boolean){
  const [state,set]=useState<{config:Config,blocked:number,result?:Comparison}>()
  useEffect(()=>{
    if(!on) return
    const w=new Worker(new URL('./splitWorker.ts',import.meta.url),{type:'module'})
    w.onmessage=e=>set({config,blocked,result:e.data})
    w.onerror=()=>set({config,blocked})
    w.postMessage({config,blocked,label:sample})
    return ()=>w.terminate()
  },[config,blocked,on])
  const done=on&&state?.config===config&&state.blocked===blocked
  return {result:done?state!.result:undefined,error:done&&!state!.result}
}

export default function App(){
  const [c,configure]=useState(defaults)
  const [history,record]=useState<number[][]>([[]])
  const cuts=history[history.length-1]
  const [edit,setEdit]=useState(false),[snip,setSnip]=useState(false)
  const [placed,place]=useState<Field[]|null>(null)
  const [print,setPrint]=useState<Print>('once'),[showProof,prove]=useState(false)
  const [gap,setGap]=useState(2),[shift,setShift]=useState({x:0,y:0})
  const [blocked,block]=useState(0),[large,setLarge]=useState(false)
  const [photo,trace]=useState(''),[modal,open]=useState<Modal>(null)
  const [focus,highlight]=useState(0)
  const original=useMemo(()=>placed??makeFields(c,sample),[placed,c])
  const {report:base,error}=useSearch(c,original)
  const fitted=metrics(c,sample)
  const optimized=print==='stamps'
  const swept=useSweep(c,gap)
  const {result:comparison,error:splitError}=useSplit(c,blocked,print==='split')
  const chosen=large&&comparison?.largest?comparison.largest:comparison&&{...comparison.split,cap:c.cap}
  // The strip as drawn and exported. Only the largest-letters layout changes the letter height.
  const cap=print==='split'&&chosen?.places.length?chosen.cap:c.cap
  const shown=useMemo(()=>cap===c.cap?c:{...c,cap},[c,cap])
  const places=print==='split'?chosen?.places:undefined
  // Registered layouts before any print shift. Undefined while the original or the repeat is on screen.
  const registered=useMemo(()=>print==='split'?(places?.length?splitFields(shown,sample,places):undefined):
    !fitted.fits?undefined:print==='every'?makeFields(c,sample,2**size(c)-1):
    print==='stamps'&&base?makeFields(c,sample,base.stamps):undefined,[print,places,shown,c,base,fitted.fits])
  const active=!!registered||print==='repeat'
  const fields=useMemo(()=>print==='repeat'?makeRepeat(c,sample,gap,shift.x,shift.y):
    registered?shiftFields(registered,shift.x,shift.y):original,[print,registered,shift,gap,c,original])
  const {report:verified,error:secondError}=useSearch(shown,fields)
  const report=active?verified:base
  const drift=registered&&tolerance(shown,registered)
  const reach=print==='repeat'?pitch(c,sample,gap):{x:c.w,y:c.h}
  const n=size(c),parts=components(c,cuts),masks=fieldMasks(shown,fields,cuts)
  const minimum=base?count(base.stamps):0
  const warning=active?'':fields.some(f=>!coverage(c,f))?'Text falls outside the foil. Move it or resize the pockets.':
    overlaps(fields)?'Some fields overlap. Move them apart or resize the pockets.':''
  const reset=()=>{record([[]]);highlight(0);prove(false)}
  function change(patch:Partial<Config>,resetFields=false){
    const next={...c,...patch}
    next.min=Math.min(next.min,size(next))
    configure(next);reset()
    if(next.straight)setSnip(false)
    setShift({x:0,y:0});setLarge(false)
    if(size(next)!==n||next.cols!==c.cols)block(0)
    if(resetFields){place(null);setPrint('once')}
  }
  function choose(next:Print){
    reset();setEdit(false);open(null);setPrint(next);setShift({x:0,y:0});showStrip()
  }
  const solve=()=>choose('stamps')
  function move(i:number,x:number,y:number){
    const f=fields[i]
    const clamp=(v:number,max:number)=>Math.max(0,Math.min(max,Math.round(v*10)/10))
    place(fields.map((v,j)=>i===j?{...f,x:clamp(x,c.cols*c.w-f.w),y:clamp(y,c.rows*c.h-f.h)}:v))
  }
  function undo(){
    record(history.slice(0,-1));highlight(0)
  }
  const proof=showProof&&base?base.proof:[]
  const range=!swept?'…':swept.best===swept.worst?String(swept.worst):swept.best+' to '+swept.worst
  const methods:[Print,string,number,string,''|'register'][]=[
    ['once',placed?'Your layout':'Printed once',fitted.charArea,String(base?.failed??'…'),''],
    ['repeat','Repeating print',repeatArea(c,sample,gap),range,''],
    ['stamps','Fewest stamps',minimum*fitted.charArea,'0','register'],
    ['every','Every pocket',n*fitted.charArea,'0','register'],
  ]
  const most=Math.max(...methods.map(m=>m[2]))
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
        <label className="preset"><Grid2X2/> {presetName([c.rows,c.cols,c.w,c.h])} <span className="sample">Sample</span><ChevronDown/>
          <select value={presetId(c)} aria-label="Sample strip" onChange={e=>{
            const [rows,cols,w,h]=e.target.value.split('x').map(Number)
            change({...defaults,rows,cols,w,h},true);setEdit(false);trace('')
          }}>
            {!presets.some(p=>p.join('x')===presetId(c))&&<option value={presetId(c)}>Custom</option>}
            {presets.map(p=><option value={p.join('x')} key={p.join('x')}>{presetName(p)}, {p[2]} × {p[3]} mm pockets</option>)}
          </select>
        </label>
      </div>
      <div className="layout">
        <div className="workspace stack">
          <section className="panel workspace-main">
            <div className="toolbar between">
              <div className="tabs">
                <button aria-pressed={!edit} onClick={()=>setEdit(false)}><Scissors/>Cut mode</button>
                <button aria-pressed={edit} onClick={()=>{reset();setPrint('once');setEdit(true)}}><SlidersHorizontal/>Edit strip</button>
              </div>
              <div className="tools">
                {!edit&&<button className="plain" aria-label="Undo cut" disabled={!cuts.length} onClick={undo}><Undo2/><span>Undo</span></button>}
                <button className="plain" aria-label={edit?'Reset fields':'Reset cuts'} onClick={()=>{reset();setShift({x:0,y:0});if(edit){place(null);trace('')}}}><RotateCcw/><span>Reset{edit?' fields':''}</span></button>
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
              <Foil c={shown} blocked={print==='split'?blocked:0} fields={fields} cuts={cuts} editing={edit} stamped={active} snip={snip} photo={photo} proof={proof} focus={focus}
                onCut={e=>{record([...history,slice(c,cuts,e,snip)]);highlight(0);prove(false)}} onMove={move}/>
            </div>
            <div className="hint between">
              <span className="inline"><MousePointer2/>{edit?'Drag each printed field into position.':showProof?'Each color is a separate allowed piece.':snip?'Click scissors to cut one pocket edge.':'Click a dashed line or scissors to cut.'}</span>
              {edit?<button className="link" onClick={()=>setEdit(false)}>Done editing <Check/></button>:!c.straight&&<label className="inline"><input type="checkbox" checked={snip} onChange={()=>setSnip(!snip)}/>Single snips</label>}
            </div>
          </section>
          {active&&<section className="panel shift">
            <div className="between"><h2>{print==='repeat'?'Slide the print':'Let the print slip'}</h2>
              <strong className={report?.failed?'bad':'good'} aria-live="polite">{report?report.failed+' of '+report.total+' pieces lose a detail':'Checking…'}</strong></div>
            <div className="sliders">{(['x','y'] as const).map(k=><label key={k}>{k==='x'?'Across':'Down'} <b>{format(shift[k])} mm</b>
              <input type="range" aria-label={'Print shift '+(k==='x'?'across':'down')} min={-Math.floor(reach[k]*5)/10} max={Math.floor(reach[k]*5)/10} step=".1" value={shift[k]}
                onChange={e=>setShift({...shift,[k]:+e.target.value})}/></label>)}</div>
            {drift?<p>Every copy stays inside its pockets while the print slips up to <b>±{down1(drift.x)} mm</b> across and <b>±{down1(drift.y)} mm</b> down. The press must hold that. Each strip prints the same, so the pattern repeats every {c.w*c.cols} mm along the strip.</p>:
              <p>Repeating print is not lined up with the pockets, so any shift can happen. {swept&&<>Over all shifts, {swept.best===swept.worst?swept.worst:swept.best+' to '+swept.worst} of {swept.total} pieces lose a detail, {format(swept.mean)} on average.</>}</p>}
            {print==='repeat'&&<div className="between"><label className="inline">Gap between copies <select aria-label="Gap between copies" value={gap} onChange={e=>{setGap(+e.target.value);setShift({x:0,y:0})}}>{[1,2,3,4,5,8].map(g=><option key={g} value={g}>{g} mm</option>)}</select></label>
              {!!swept?.worst&&<button className="secondary" onClick={()=>{
                // Same position, written as a shift between minus and plus half a repeat.
                const near=(v:number,p:number)=>v>p/2?v-p:v
                setShift({x:near(swept.dx,reach.x),y:near(swept.dy,reach.y)})
              }}><Play/>Worst shift</button>}</div>}
          </section>}
          {print==='split'&&<SplitPanel c={c} result={comparison} error={splitError} blocked={blocked} onBlock={m=>{reset();block(m);setShift({x:0,y:0})}} large={large}
            onLarge={v=>{reset();setLarge(v);setShift({x:0,y:0})}} verified={verified&&registered&&!verified.failed?verified.total:0} restore={()=>choose('once')}/>}
          {warning&&<div className="warn">{warning}</div>}
          {optimized&&base&&<section className="panel answer" aria-live="polite">
            <div className="between"><h2>{minimum} {minimum===1?'stamp':'stamps'} needed</h2>
              <button className="link" onClick={()=>choose('once')}>Restore original</button>
            </div>
            {!fitted.fits?<p className="warn">The minimum is theoretical. A complete stamp won’t fit, so the original layout is still shown.</p>:<p>{c.min===1?'Single tablets can be sold. Every pocket needs a stamp.':'Each allowed piece contains at least one complete stamp.'} {verified&&verified.failed===0&&'Checked all '+verified.total+' pieces.'}</p>}
            {base.proof.length?<><p>{minimum} non-overlapping pieces each need their own stamp. {minimum>1?minimum-1+' cannot cover them all.':'Zero cannot cover any.'}</p>
              <button className="secondary" onClick={()=>{reset();prove(!showProof);if(!showProof)showStrip()}}>{showProof?'Hide proof':'Show proof'}<Grid2X2/></button></>:<p>Minimum found by exhaustive search. No disjoint-piece proof is available.</p>}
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
            <button className="wide secondary blue" onClick={()=>choose('split')}><SplitIcon/>Split the label</button>
            {(error||secondError)&&<p role="alert">Couldn’t run the search. Reload this page to retry.</p>}
          </section>
          <section className="panel compare">
            <h2><Printer/>Print comparison</h2>
            {methods.map(([id,title,area,lost,needs])=><div className={'measure'+(print===id?' on':'')} key={id}>
              <div className="between"><span>{title}</span><button className="link" aria-label={'Show '+title} aria-pressed={print===id} disabled={needs==='register'&&!fitted.fits} onClick={()=>choose(id)}><Eye/>{print===id?'Shown':'Show'}</button></div>
              <div className="bar"><i style={{width:Math.min(100,area/most*100)+'%'}}/></div>
              <small>{area?format(area):'…'} mm² printed · {needs==='register'&&!fitted.fits?'does not fit':<b className={lost==='0'?'green':'orange'}>{lost} of {base?.total??'…'} lose a detail</b>}</small>
            </div>)}
            <p>Repeating print needs no lining up. Stamps must line up with the pockets.</p>
            <hr/>
            <div className={'fit inline '+(fitted.fits?'green':'orange')}><ShieldCheck/>{fitted.fits?'Full stamp fits':'Full stamp won’t fit'}</div>
            <p>{format(fitted.width)} × {format(fitted.height)} mm at {c.cap} mm letter height<br/>{c.w} × {c.h} mm pocket · 1 mm margins</p>
            {!fitted.fits&&<p>Whole stamps need more room. Try Split the label, or change the pocket or letter size in Edit strip.</p>}
          </section>
        </aside>
      </div>
      <footer><Info/>Checks whether printed details survive cutting. It does not assess medicine quality, legal compliance or whether a strip should be cut.</footer>
    </main>
    {modal&&<Dialog title={modal} close={()=>open(null)}>
      {modal==='How it works'?<Help/>:modal==='Rescue label'?<Rescue c={c}/>:modal==='Export layout'?<Export c={shown} label={sample} fields={registered??fields} warning={warning} drift={drift}/>:report?<><span className="badge">{mode}</span><Results c={c} report={report} solve={solve} replay={()=>{
        setEdit(false);prove(false);record([[],replay(c,report.worst)]);highlight(report.worst);open(null);showStrip()
      }}/></>:null}
    </Dialog>}
  </>
}
