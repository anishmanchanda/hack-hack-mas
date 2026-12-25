import {describe,expect,test} from 'vitest'
import load from 'highs'
import {count,coverage,defaults as c,keys,makeFields,metrics,overlaps,sample,type Config} from '../src/model'
import {makeRepeat,shiftFields,sweep,tolerance} from '../src/repeat'
import {analyze} from '../src/solver'
import {caps,compareSplit,placeMask,solveSplit,splitFields} from '../src/split'

const highs=await load()
const slim={...c,h:12}
const failed=(g:Config,f:ReturnType<typeof makeFields>)=>analyze(g,f).failed

describe('repeating print',()=>{
  test('the reported worst shift really loses that many pieces on screen',()=>{
    for(const g of [c,slim]) for(const gap of [1,2,5]){
      const s=sweep(g,sample,gap)
      expect(failed(g,makeRepeat(g,sample,gap,s.dx,s.dy))).toBe(s.worst)
      expect(s.best).toBeLessThanOrEqual(s.mean)
      expect(s.mean).toBeLessThanOrEqual(s.worst)
    }
  })
  test('shifting by a whole repeat changes nothing, and copies never overlap',()=>{
    const m=metrics(c,sample),a=makeRepeat(c,sample,2,3,4),b=makeRepeat(c,sample,2,3+m.width+2,4-m.height-2)
    expect(b.map(f=>[f.key,f.x.toFixed(6),f.y.toFixed(6)])).toEqual(a.map(f=>[f.key,f.x.toFixed(6),f.y.toFixed(6)]))
    expect(overlaps(a)).toBe(false)
  })
})
test('five stamps survive the stated slip in every direction, and fail just past it',()=>{
  const f=makeFields(c,sample,analyze(c,makeFields(c,sample)).stamps),t=tolerance(c,f)
  for(const x of [-t.x,t.x]) for(const y of [-t.y,t.y]) expect(failed(c,shiftFields(f,x,y))).toBe(0)
  expect(failed(c,shiftFields(f,t.x+.05,0))).toBeGreaterThan(0)
  expect(failed(c,shiftFields(f,0,t.y+.05))).toBeGreaterThan(0)
})

describe('split labels',()=>{
  test('every layout keeps all pieces labelled, inside the margins, without overlaps',()=>{
    let shown=0
    for(const h of [12,22]) for(const min of [2,3,4,5]) for(const cap of [1.4,2,2.6,3]) for(const blocked of [0,2]){
      const g={...c,h,min,cap},s=solveSplit(highs,g,sample,blocked)
      expect(s.status).not.toBe('timeout')
      if(s.status!=='optimal') continue
      const f=splitFields(g,sample,s.places),t=tolerance(g,f)
      expect(failed(g,f)).toBe(0)
      expect(overlaps(f)).toBe(false)
      expect(Math.min(t.x,t.y)).toBeGreaterThanOrEqual(1-1e-6)
      expect(s.places.every((p,i)=>!(placeMask(p)&blocked)&&f.some(x=>x.key===keys[p.field]&&coverage(g,x)===placeMask(p)))).toBe(true)
      shown++
    }
    expect(shown).toBeGreaterThan(20)
  })
  test('works on a slim pocket where no whole stamp fits',()=>{
    const r=compareSplit(highs,slim,sample)
    expect(metrics(slim,sample).fits).toBe(false)
    expect(r.split.status).toBe('optimal')
    expect(r.largest!.cap).toBeGreaterThan(r.whole.largest!)
    // The largest height is the last one that works in a plain scan of the list.
    const works=caps.filter(cap=>solveSplit(highs,{...slim,cap},sample).status==='optimal')
    expect(r.largest!.cap).toBe(Math.max(...works))
  })
  test('is impossible when single tablets are sold and four lines do not fit',()=>
    expect(solveSplit(highs,{...slim,min:1},sample).status).toBe('impossible'))
  test('blocked pockets stay empty, and blocking a whole piece is impossible',()=>{
    const r=compareSplit(highs,c,sample,0b10)
    expect(r.whole.stamps&0b10).toBe(0)
    expect(count(r.whole.stamps)).toBe(5)
    const none=compareSplit(highs,c,sample,0b11)
    expect([none.whole.stamps,none.split.status,none.largest]).toEqual([0,'impossible',undefined])
  })
})
