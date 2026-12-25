import type {Highs} from './highs'
import {count,keys,list,metrics,size,type Config,type Field,type Label} from './model'
import {enumerate,minimum} from './solver'

// Split labels: each field may sit in a different pocket, or run across the seam between pockets when it is too wide for one.
// A copy survives in a piece only if the piece holds every pocket the copy touches.
export type Place={field:number,start:number,span:number}
export type Split={status:'optimal'|'impossible'|'timeout',places:Place[],chars:number}
export const caps=list(21).map(i=>(10+i)/10)
export const placeMask=(p:Place)=>((1<<p.span)-1)<<p.start
export const maxLines=(c:Config,label:Label)=>Math.min(4,Math.floor((c.h-2)/metrics(c,label).line+1e-9))
// Pockets each field needs side by side, with a 1 mm margin at both ends.
export const spans=(c:Config,label:Label)=>metrics(c,label).widths.map(w=>Math.ceil((w+2)/c.w-1e-9))

// Only pieces that contain no smaller allowed piece matter: the others are covered by the piece inside them.
export function minimalPieces(pieces:number[]){
  const kept:number[]=[]
  for(const p of pieces) if(!kept.some(k=>(k&p)===k)) kept.push(p)
  return kept
}
// Fewest printed characters such that every allowed piece holds a full copy of all four fields.
// Pockets marked in `blocked` stay unprinted, and no pocket gets more lines than fit.
export function solveSplit(highs:Highs,c:Config,label:Label,blocked=0,pieces=minimalPieces(enumerate(c)),seconds=20):Split{
  const lines=maxLines(c,label),span=spans(c,label),lengths=keys.map(k=>metrics(c,label).text[k].length)
  const none=(status:Split['status'])=>({status,places:[],chars:0})
  if(lines<1||span.some(s=>s>c.cols)) return none('impossible')
  const options:Place[]=[]
  for(const field of list(4)) for(const start of list(size(c))){
    const p={field,start,span:span[field]}
    if(start%c.cols+p.span<=c.cols&&!(placeMask(p)&blocked)) options.push(p)
  }
  const name=(p:Place)=>`x${p.field}_${p.start}`
  const rows:string[]=[]
  for(const field of list(4)) for(const piece of pieces){
    const inside=options.filter(p=>p.field===field&&(placeMask(p)&piece)===placeMask(p))
    if(!inside.length) return none('impossible')
    rows.push(inside.map(name).join(' + ')+' >= 1')
  }
  // A detail that fits one pocket needs at least as many copies as whole stamps would. Stating it saves the solver much time.
  const floor=count(minimum(c,pieces,blocked).stamps)
  for(const field of list(4)) if(span[field]===1) rows.push(options.filter(p=>p.field===field).map(name).join(' + ')+' >= '+floor)
  // Needed even when four lines fit: two copies of one field can meet in a pocket when they run across seams.
  for(const i of list(size(c))){
    const here=options.filter(p=>placeMask(p)&(1<<i))
    if(here.length) rows.push(here.map(name).join(' + ')+' <= '+lines)
  }
  const model='Minimize\n obj: '+options.map(p=>lengths[p.field]+' '+name(p)).join(' + ')
    +'\nSubject To\n'+rows.map((r,i)=>` r${i}: ${r}`).join('\n')+'\nBinary\n '+options.map(name).join(' ')+'\nEnd'
  const result=highs.solve(model,{output_flag:false,time_limit:seconds,mip_rel_gap:0})
  if(result.Status==='Infeasible') return none('impossible')
  if(result.Status!=='Optimal') return none('timeout')
  const places=options.filter(p=>(result.Columns[name(p)] as {Primal:number}).Primal>.5)
  return {status:'optimal',places,chars:places.reduce((n,p)=>n+lengths[p.field],0)}
}

export function splitFields(c:Config,label:Label,places:Place[]):Field[]{
  const {line,text,widths}=metrics(c,label),fields:Field[]=[]
  for(const row of list(c.rows)){
    const here=places.filter(p=>Math.floor(p.start/c.cols)===row).sort((a,b)=>a.start-b.start||a.field-b.field)
    // Copies on one line never share a pocket. Taking the first free line needs no more lines than the fullest pocket has.
    const ends:number[]=[]
    const lines=here.map(p=>{
      const free=ends.findIndex(e=>e<=p.start),k=free<0?ends.length:free
      ends[k]=p.start+p.span
      return k
    })
    here.forEach((p,i)=>{
      const key=keys[p.field],w=widths[p.field]
      fields.push({key,text:text[key],w,h:line,x:p.start%c.cols*c.w+(p.span*c.w-w)/2,
        y:row*c.h+(c.h-ends.length*line)/2+lines[i]*line})
    })
  }
  return fields
}
// Whole stamps against split labels, at the chosen letter height and at the largest one that works.
export function compareSplit(highs:Highs,c:Config,label:Label,blocked=0){
  const pieces=enumerate(c),inner=minimalPieces(pieces)
  const stamps=minimum(c,pieces,blocked).stamps
  const at=(cap:number)=>({...c,cap})
  const whole=(cap:number)=>stamps!==0&&metrics(at(cap),label).fits
  // Larger letters only ever need more pockets and leave fewer lines, so a binary search over the heights is safe.
  const seen=new Map<string,Split>()
  const split=(cap:number)=>{
    const id=maxLines(at(cap),label)+':'+spans(at(cap),label)
    if(!seen.has(id)) seen.set(id,solveSplit(highs,at(cap),label,blocked,inner,5))
    return seen.get(id)!
  }
  const current=split(c.cap)
  let low=-1,high=caps.length,timeout=current.status==='timeout'
  while(high-low>1){
    const mid=(low+high)>>1,r=split(caps[mid])
    if(r.status==='optimal') low=mid
    else {high=mid;timeout||=r.status==='timeout'}
  }
  const wholeCap=[...caps].reverse().find(whole)
  return {
    whole:{stamps,chars:whole(c.cap)?count(stamps)*keys.reduce((n,k)=>n+metrics(c,label).text[k].length,0):0,largest:wholeCap},
    split:current,
    largest:low<0?undefined:{cap:caps[low],...split(caps[low])},
    timeout,
  }
}
export type Comparison=ReturnType<typeof compareSplit>
