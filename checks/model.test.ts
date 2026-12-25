import {describe,expect,test} from 'vitest'
import {components,count,coverage,defaults,edges,fieldMasks,list,makeFields,metrics,overlaps,replay,sample,size,slice,survives,type Config} from '../src/model'
import {analyze,enumerate,minimum} from '../src/solver'

const grid=(rows:number,cols:number,min:number,straight=false)=>({rows,cols,min,straight})
const solve=(...a:Parameters<typeof grid>)=>{const g=grid(...a),pieces=enumerate(g);return {pieces,...minimum(g,pieces)}}

describe('piece enumeration, counted by hand',()=>{
  test('1 x 4 has 4+3+2+1 runs',()=>expect(enumerate(grid(1,4,1))).toHaveLength(10))
  test('2 x 2 has 4 singles, 4 pairs, 4 corners and the whole',()=>{
    expect(enumerate(grid(2,2,1))).toHaveLength(13)
    expect(enumerate(grid(2,2,1,true))).toHaveLength(9)
  })
  test('2 x 5 straight cuts give 3 row spans x 15 column spans',()=>expect(enumerate(grid(2,5,1,true))).toHaveLength(45))
  test('diagonal pockets are not one piece',()=>expect(enumerate(grid(2,2,2))).not.toContain(0b1001))
  test('rejects grids outside the search bounds',()=>expect(()=>enumerate(grid(5,5,2))).toThrow())
})

describe('fewest stamps',()=>{
  test('2 x 5 sold in twos needs five, proved by five separate pairs',()=>{
    const r=solve(2,5,2)
    expect(count(r.stamps)).toBe(5)
    expect(r.proof).toHaveLength(5)
    expect(r.proof.reduce((a,b)=>{expect(a&b).toBe(0);expect(count(b)).toBe(2);return a|b},0)).toBe(1023)
  })
  test('single tablets need every pocket stamped',()=>{
    for(const [r,c] of [[2,5],[3,3],[4,4]]) expect(count(solve(r,c,1).stamps)).toBe(r*c)
  })
  test('says when there is no visual proof',()=>expect(solve(2,5,3).proof).toEqual([]))
  test('every grid the editor allows gets a valid layout',()=>{
    let cases=0
    for(let r=1;r<=4;r++) for(let c=1;c<=8&&r*c<=16;c++) for(const straight of [false,true]) for(let min=1;min<=r*c;min++){
      const {stamps,proof,pieces}=solve(r,c,min,straight)
      expect(pieces.every(p=>p&stamps)).toBe(true)
      expect([0,count(stamps)]).toContain(proof.length)
      cases++
    }
    expect(cases).toBeGreaterThan(300)
  })
})

describe('cutting and printed fields',()=>{
  const c=defaults,before=makeFields(c,sample)
  test('the original layout loses batch and expiry, the stamped one loses nothing',()=>{
    const r=analyze(c,before)
    expect(r.missing).toEqual([0,0,148,148])
    expect(r.total).toBe(265)
    const after=analyze(c,makeFields(c,sample,r.stamps))
    expect([after.total,after.failed]).toEqual([265,0])
  })
  test('a cut splits only the piece it goes through',()=>{
    const v=edges(c).find(e=>e.v&&e.a===1)!,h=edges(c).find(e=>!e.v&&e.a===0)!
    const one=slice(c,[],v)
    expect(components(c,one).map(count)).toEqual([4,6])
    expect(components(c,slice(c,one,h)).map(count).sort()).toEqual([2,2,6])
  })
  test('text crossing a cut is lost, and off-foil text never counts',()=>{
    const f={key:'Name' as const,text:'X',x:c.w-3,y:2,w:6,h:2}
    const seam=edges(c).find(e=>e.v&&e.a===0)!
    expect(coverage(c,f)).toBe(0b11)
    expect(survives(1023,fieldMasks(c,[f]))[0]).toBe(true)
    expect(survives(1,fieldMasks(c,[f],slice(c,[],seam)))[0]).toBe(false)
    expect(coverage(c,{...f,x:-1})).toBe(0)
  })
  test('replaying any allowed piece really cuts that piece free',()=>{
    for(const straight of [false,true]){
      const g={...grid(3,3,1,straight)}
      for(const p of enumerate(g)) expect(components(g,replay(g,p))).toContain(p)
    }
  })
  test('fit check reacts to pocket size and letter height',()=>{
    expect(metrics(c,sample).fits).toBe(true)
    expect(metrics({...c,w:12},sample).fits).toBe(false)
    expect(metrics({...c,cap:3},sample).fits).toBe(false)
  })
  test('default layouts never overlap or leave the foil',()=>{
    for(const [rows,cols] of [[2,5],[2,4],[3,3],[1,6],[4,4]]){
      const g:Config={...c,rows,cols}
      for(const f of [makeFields(g,sample),makeFields(g,sample,(1<<size(g))-1)]){
        expect(overlaps(f)).toBe(false)
        expect(f.every(x=>coverage(g,x))).toBe(true)
      }
    }
    expect(list(3)).toEqual([0,1,2])
  })
})
