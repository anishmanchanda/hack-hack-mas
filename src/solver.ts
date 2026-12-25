import {all,count,edges,fieldMasks,list,size,survives,type Grid,type Config,type Field} from './model'

export function enumerate(g:Grid) {
  if(size(g)>16||size(g)<1||g.min<1||g.min>size(g)) throw Error('Grid outside search bounds')
  const adj=list(size(g)).map(()=>0)
  for(const {a,b} of edges(g)){adj[a]|=1<<b;adj[b]|=1<<a}
  const pieces:number[]=[]
  for(let m=1;m<=all(g);m++){
    if(count(m)<g.min) continue
    let seen=0,todo=m&-m,minX=g.cols,maxX=0,minY=g.rows,maxY=0
    while(todo){
      const bit=todo&-todo,i=31-Math.clz32(bit)
      seen|=bit
      todo=(todo|adj[i])&m&~seen
      const x=i%g.cols,y=Math.floor(i/g.cols)
      minX=Math.min(x,minX);maxX=Math.max(x,maxX)
      minY=Math.min(y,minY);maxY=Math.max(y,maxY)
    }
    if(seen===m&&(!g.straight||(maxX-minX+1)*(maxY-minY+1)===count(m))) pieces.push(m)
  }
  return pieces.sort((a,b)=>count(a)-count(b)||a-b)
}

// bad[m] means that leaving all pockets in m blank misses an allowed piece.
// Propagate this property from subsets in O(n * 2^n).
// `blocked` pockets stay unprinted. stamps is 0 if that leaves some piece without any place for a stamp.
export function minimum(g:Grid,pieces:number[],blocked=0){
  const n=size(g),full=all(g),bad=new Uint8Array(full+1)
  for(const p of pieces) bad[p]=1
  for(let bit=1;bit<=full;bit<<=1)
    for(let m=0;m<=full;m++) if(m&bit) bad[m]|=bad[m^bit]
  let stamps=blocked?0:full
  for(let m=0;m<=full;m++){
    if(!bad[full^m]&&!(m&blocked)&&(!stamps||count(m)<count(stamps))) stamps=m
  }
  const target=count(stamps)
  const proof:number[]=[]
  // In a disjoint certificate each piece must use exactly one distinct stamp.
  function pack(rest:number,free:number):boolean {
    if(!rest) return true
    if(count(rest)*g.min>count(free)) return false
    const bit=rest&-rest
    for(const p of pieces) {
      if(count(p)>count(free)-(count(rest)-1)*g.min) break
      if((p&stamps)!==bit||(p&free)!==p) continue
      proof.push(p)
      if(pack(rest^bit,free^p)) return true
      proof.pop()
    }
    return false
  }
  if(target&&target*g.min<=n) pack(stamps,full)
  return {stamps,proof}
}
export function analyze(c:Config,fields:Field[]){
  const pieces=enumerate(c),masks=fieldMasks(c,fields)
  let worst=0,loss=-1,failed=0
  const missing=masks.map(()=>0)
  for(const p of pieces){
    const kept=survives(p,masks)
    const lost=kept.filter(x=>!x).length
    if(lost>loss){worst=p;loss=lost}
    if(lost) failed++
    kept.forEach((ok,i)=>{if(!ok) missing[i]++})
  }
  return {total:pieces.length,missing,worst,failed,...minimum(c,pieces)}
}
export type Report=ReturnType<typeof analyze>
