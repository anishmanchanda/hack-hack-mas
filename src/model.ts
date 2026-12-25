export const keys = ['Name','Strength','Batch','Expiry'] as const
export type Key = typeof keys[number]
export type Label = Record<Key,string>
export type Grid = { rows:number, cols:number, min:number, straight:boolean }
export type Config = Grid & { w:number, h:number, cap:number }
export const sample:Label = {Name:'MELORA', Strength:'250 mg', Batch:'F204', Expiry:'08/28'}
export const defaults:Config = {rows:2,cols:5,min:2,straight:false,w:22,h:22,cap:1.4}
export const list = (n:number) => Array.from({length:n},(_,i)=>i)
export const size = (g:Grid) => g.rows*g.cols
export const all = (g:Grid) => (1<<size(g))-1
export function count(m:number) {
  let n=0
  for(;m;m&=m-1) n++
  return n
}
export type Edge = {a:number,b:number,v:boolean,id:number}
export function edges(g:Grid){
  const result:Edge[]=[]
  for(const i of list(size(g))){
    if(i%g.cols<g.cols-1) result.push({a:i,b:i+1,v:true,id:i*2})
    if(i+g.cols<size(g)) result.push({a:i,b:i+g.cols,v:false,id:i*2+1})
  }
  return result
}
export function components(g:Grid,cuts:number[]) {
  const links=edges(g).filter(e=>!cuts.includes(e.id))
  let remaining=all(g)
  const parts:number[]=[]
  while(remaining){
    let part=remaining & -remaining, before=0
    while(part!==before){
      before=part
      for (const {a,b} of links) {
        const pair=(1<<a)|(1<<b)
        if(part&pair) part|=pair
      }
    }
    remaining^=part
    parts.push(part)
  }
  return parts
}
export const boundary=(g:Grid,m:number)=>edges(g).filter(({a,b})=>((m>>a)^(m>>b))&1).map(e=>e.id)
// Extend a cut through the selected component only. A snip cuts one shared edge.
export function slice(g:Grid,cuts:number[],edge:Edge,snip=false){
  if(snip && !g.straight) return [...cuts,edge.id]
  const part=components(g,cuts).find(p=>p&(1<<edge.a))!
  const axis=(i:number)=>edge.v?i%g.cols:Math.floor(i/g.cols)
  return [...new Set([...cuts,...edges(g).filter(e=>e.v===edge.v && axis(e.a)===axis(edge.a)
    && (part&(1<<e.a)) && (part&(1<<e.b))).map(e=>e.id)])]
}
export function replay(g:Grid,m:number){
  if(!g.straight) return boundary(g,m)
  let cuts:number[]=[]
  for(const e of edges(g)){
    if(!boundary(g,m).includes(e.id)||cuts.includes(e.id)) continue
    cuts=slice(g,cuts,e)
  }
  return cuts
}

export type Field={key:Key,x:number,y:number,w:number,h:number,text:string}
export function metrics(c:Config,label:Label){
  // Standard PDF Courier has a 562-unit cap height and a 600-unit advance.
  const em=c.cap/.562, line=em*1.06
  const text={...label,Batch:'B '+label.Batch,Expiry:'EXP '+label.Expiry}
  const widths=keys.map(k=>text[k].length*em*.6)
  const width=Math.max(...widths),height=4*line
  return {text,widths,em,line,width,height,charArea:widths.reduce((a,b)=>a+b)*line,fits:width<=c.w-2 && height<=c.h-2}
}
export function makeFields(c:Config,label:Label,stamps?:number){
  const {line,text,widths}=metrics(c,label)
  const fields:Field[]=[]
  for(const i of list(size(c))){
    const full=stamps!==undefined||size(c)===1
    if(stamps!==undefined&&!(stamps&(1<<i))) continue
    const names=full?keys:i===size(c)-1?keys.slice(2):keys.slice(0,2)
    const start=full?(c.h-4*line)/2:c.h-2*line-.85
    names.forEach((key,j)=>{
      const w=widths[keys.indexOf(key)]
      fields.push({key,text:text[key],w,h:line,
        x:(i%c.cols)*c.w+(c.w-w)/2,y:Math.floor(i/c.cols)*c.h+start+j*line})
    })
  }
  return fields
}
export function coverage(c:Config,f:Field){
  if(f.x<0||f.y<0||f.x+f.w>c.w*c.cols+1e-7||f.y+f.h>c.h*c.rows+1e-7) return 0
  let mask=0
  for(const i of list(size(c))){
    const x=(i%c.cols)*c.w,y=Math.floor(i/c.cols)*c.h
    if(x<f.x+f.w-1e-7&&x+c.w>f.x+1e-7&&y<f.y+f.h-1e-7&&y+c.h>f.y+1e-7) mask|=1<<i
  }
  return mask
}
export function overlaps(fields:Field[]){
  return fields.some((f,i)=>fields.slice(i+1).some(b=>f.x<b.x+b.w-1e-7&&f.x+f.w>b.x+1e-7&&f.y<b.y+b.h-1e-7&&f.y+f.h>b.y+1e-7))
}
export function fieldMasks(c:Config,fields:Field[],cuts:number[]=[]){
  const broken=edges(c).filter(e=>cuts.includes(e.id))
  return keys.map(key=>fields.filter(f=>f.key===key).map(f=>coverage(c,f))
    .filter(m=>m&&!broken.some(({a,b})=>(m&(1<<a))&&(m&(1<<b)))))
}
export const survives=(m:number,masks:number[][])=>masks.map(set=>set.some(f=>(m&f)===f))
