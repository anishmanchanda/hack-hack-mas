import {coverage,list,metrics,makeFields,size,type Config,type Field,type Label} from './model'
import {enumerate} from './solver'

// Foil printed with the same text block over and over, not lined up with the pockets.
export const pitch=(c:Config,label:Label,gap:number)=>{
  const m=metrics(c,label)
  return {x:m.width+gap,y:m.height+gap}
}
// One text block with its top left corner at 0,0.
function block(c:Config,label:Label):Field[]{
  const m=metrics(c,label),one=makeFields({...c,rows:1,cols:1,w:m.width,h:m.height},label)
  return one.map(f=>({...f,x:Math.max(0,f.x),y:Math.max(0,f.y)}))
}
export function makeRepeat(c:Config,label:Label,gap:number,dx=0,dy=0):Field[]{
  const p=pitch(c,label,gap),W=c.w*c.cols,H=c.h*c.rows,mod=(a:number,b:number)=>((a%b)+b)%b
  const fields:Field[]=[]
  for(let y=mod(dy,p.y)-p.y;y<H;y+=p.y) for(let x=mod(dx,p.x)-p.x;x<W;x+=p.x)
    for(const f of block(c,label)) if(x+f.x<W&&x+f.x+f.w>0&&y+f.y<H&&y+f.y+f.h>0) fields.push({...f,x:x+f.x,y:y+f.y})
  return fields
}
export const shiftFields=(fields:Field[],dx:number,dy:number)=>dx||dy?fields.map(f=>({...f,x:f.x+dx,y:f.y+dy})):fields

// How far the whole print may slip before any copy crosses into another pocket or off the foil.
export function tolerance(c:Config,fields:Field[]){
  let x=Infinity,y=Infinity
  for(const f of fields){
    const mask=coverage(c,f)
    if(!mask) return {x:0,y:0}
    const on=list(size(c)).filter(i=>mask&(1<<i)),cols=on.map(i=>i%c.cols),rows=on.map(i=>Math.floor(i/c.cols))
    x=Math.min(x,f.x-Math.min(...cols)*c.w,(Math.max(...cols)+1)*c.w-f.x-f.w)
    y=Math.min(y,f.y-Math.min(...rows)*c.h,(Math.max(...rows)+1)*c.h-f.y-f.h)
  }
  return {x:Math.max(0,x),y:Math.max(0,y)}
}

type Slot={at:number,share:number}
// The outcome changes only when a text edge passes a pocket edge. One test between each two such shifts covers them all.
function slots(edges:number[],texts:[number,number][],period:number):Slot[]{
  const mod=(a:number)=>((a%period)+period)%period
  const stops=[0,period,...edges.flatMap(e=>texts.flatMap(([a,len])=>[mod(e-a),mod(e-a-len)]))].sort((a,b)=>a-b)
  return stops.slice(1).flatMap((s,i)=>s-stops[i]>1e-6?[{at:(s+stops[i])/2,share:(s-stops[i])/period}]:[])
}
// Pocket ranges [first,last] that fully hold one copy along one axis.
function ranges(at:number,start:number,len:number,period:number,cell:number,n:number){
  const found=new Set<string>()
  for(let a=at+start-period*Math.ceil((at+start)/period);a+len<=n*cell+1e-7;a+=period)
    if(a>=-1e-7) found.add(Math.floor(a/cell+1e-7)+','+(Math.ceil((a+len)/cell-1e-7)-1))
  return [...found]
}
// Every possible shift of the repeat against the pockets: worst, best and average number of pieces that lose a detail.
export function sweep(c:Config,label:Label,gap:number,pieces=enumerate(c)){
  const p=pitch(c,label,gap),fields=block(c,label)
  const xs=slots(list(c.cols+1).map(i=>i*c.w),fields.map(f=>[f.x,f.w]),p.x)
  const ys=slots(list(c.rows+1).map(i=>i*c.h),fields.map(f=>[f.y,f.h]),p.y)
  const lostBy=new Map<string,Uint8Array>(),totals=new Map<string,number>()
  function lost(key:string){
    let hit=lostBy.get(key)
    if(!hit){
      const [cols,rows]=key.split('/').map(s=>s?s.split(' ').map(r=>r.split(',').map(Number)):[])
      const masks=rows.flatMap(([r,R])=>cols.map(([a,b])=>list(size(c)).reduce((m,i)=>{
        const x=i%c.cols,y=Math.floor(i/c.cols)
        return x>=a&&x<=b&&y>=r&&y<=R?m|1<<i:m
      },0)))
      hit=Uint8Array.from(pieces,q=>masks.some(m=>(m&q)===m)?0:1)
      lostBy.set(key,hit)
    }
    return hit
  }
  const across=xs.map(s=>fields.map(f=>ranges(s.at,f.x,f.w,p.x,c.w,c.cols).join(' ')))
  const down=ys.map(s=>fields.map(f=>ranges(s.at,f.y,f.h,p.y,c.h,c.rows).join(' ')))
  const out={total:pieces.length,worst:-1,best:Infinity,mean:0,dx:0,dy:0}
  xs.forEach((x,i)=>ys.forEach((y,j)=>{
    const keys=fields.map((_,k)=>across[i][k]+'/'+down[j][k]),id=[...new Set(keys)].sort().join('|')
    let failed=totals.get(id)
    if(failed===undefined){
      const sets=[...new Set(keys)].map(lost)
      failed=0
      for(let q=0;q<pieces.length;q++) if(sets.some(s=>s[q])) failed++
      totals.set(id,failed)
    }
    out.mean+=failed*x.share*y.share
    out.best=Math.min(out.best,failed)
    if(failed>out.worst) Object.assign(out,{worst:failed,dx:x.at,dy:y.at})
  }))
  return out
}
export type Sweep=ReturnType<typeof sweep>
// Printed area of an endless repeat on this strip, one rectangle per text line like the other layouts.
export const repeatArea=(c:Config,label:Label,gap:number)=>{
  const p=pitch(c,label,gap)
  return c.w*c.cols*c.h*c.rows*metrics(c,label).charArea/(p.x*p.y)
}
