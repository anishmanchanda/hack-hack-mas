import {ArrowRight} from 'lucide-react'
import {keys,list,metrics,sample,size,type Config} from './model'
import {spans,type Comparison} from './split'

const mm=(cap?:number)=>cap?cap.toFixed(1)+' mm':'None'
export function SplitPanel({c,result:r,error,blocked,onBlock,large,onLarge,verified,restore}:{
  c:Config,result?:Comparison,error:boolean,blocked:number,onBlock:(m:number)=>void,
  large:boolean,onLarge:(v:boolean)=>void,verified:number,restore:()=>void
}){
  const area=(chars:number,cap:number)=>{
    const m=metrics({...c,cap},sample)
    return Math.round(chars*m.em*.6*m.line)+' mm²'
  }
  const chosen=r&&(large?r.largest:{...r.split,cap:c.cap})
  const wide=chosen?.places.length?keys.filter((_,i)=>spans({...c,cap:chosen.cap},sample)[i]>1):[]
  return <section className="panel answer split" aria-live="polite">
    <div className="between"><h2>Split label</h2><button className="link" onClick={restore}>Restore original</button></div>
    <p>Each detail may go in a different pocket, or run across neighbouring pockets. The solver finds the least print that still keeps all four on every allowed piece.</p>
    {error?<p role="alert" className="warn">Couldn’t run the solver. Reload this page to retry.</p>:!r?<p role="status">Searching… Large strips can take up to half a minute.</p>:<>
      <table><thead><tr><th/><th>Whole stamps</th><th>Split label</th></tr></thead><tbody>
        <tr><td>Print at {mm(c.cap)} letters</td>
          <td>{r.whole.chars?area(r.whole.chars,c.cap):r.whole.stamps?'Does not fit':'Impossible'}</td>
          <td>{r.split.status==='optimal'?area(r.split.chars,c.cap):r.split.status==='timeout'?'Not settled in time':'Impossible'}</td></tr>
        <tr><td>Largest letters that work</td><td>{mm(r.whole.largest)}</td><td><b>{mm(r.largest?.cap)}</b></td></tr>
      </tbody></table>
      {r.timeout&&<p className="warn">The search hit its time limit for some letter heights. Larger letters may still be possible.</p>}
      {!!chosen?.places.length&&<p>Shown: {chosen.places.length} printed lines at {mm(chosen.cap)} letters.{wide.length>0&&` ${wide.join(' and ')} ${wide.length>1?'run':'runs'} across pockets.`}{verified>0&&` Checked all ${verified} pieces.`}</p>}
      {!chosen?.places.length&&<p>No split layout to show at {mm(c.cap)} letters, so the original is still on screen.</p>}
      {r.largest&&r.largest.cap!==c.cap&&<button className="secondary" onClick={()=>onLarge(!large)}>{large?`Back to ${mm(c.cap)} letters`:`Show ${mm(r.largest.cap)} letters`}<ArrowRight/></button>}
    </>}
    <div className="keep-clear"><span>Pockets to keep clear of print, for a logo or barcode</span>
      <div style={{gridTemplateColumns:`repeat(${c.cols},30px)`}}>{list(size(c)).map(i=><button key={i} aria-label={'Keep pocket '+(i+1)+' clear'} aria-pressed={!!(blocked&(1<<i))} onClick={()=>onBlock(blocked^(1<<i))}>{i+1}</button>)}</div>
    </div>
  </section>
}
