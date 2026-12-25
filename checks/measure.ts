// Prints the layout comparison quoted in README.md: node --import tsx checks/measure.ts
import {defaults,makeFields,metrics,sample,size,type Config} from '../src/model'
import {analyze} from '../src/solver'
import {repeatArea,sweep,tolerance} from '../src/repeat'
import {compareSplit,splitFields} from '../src/split'
import highsLoader from 'highs'

const highs=await highsLoader()
const mm2=(n:number)=>Math.round(n)+' mm2'
for(const h of [22,12]){
  const c:Config={...defaults,h},m=metrics(c,sample)
  const once=analyze(c,makeFields(c,sample)),swept=sweep(c,sample,2)
  console.log(`\n2 x 5 strip, 22 x ${h} mm pockets, ${c.cap} mm letters, pieces of ${c.min}+ tablets`)
  console.log(`printed once:    ${once.failed} of ${once.total} lose a detail, ${mm2(m.charArea)}`)
  console.log(`repeating print: ${swept.best} to ${swept.worst} of ${swept.total}, ${mm2(repeatArea(c,sample,2))}`)
  if(m.fits){
    for(const [name,stamps] of [['fewest stamps',once.stamps],['every pocket',2**size(c)-1]] as const){
      const fields=makeFields(c,sample,stamps),r=analyze(c,fields),t=tolerance(c,fields)
      console.log(`${name}: ${r.failed} of ${r.total}, ${mm2(fields.length/4*m.charArea)}, slip ${JSON.stringify(t)}`)
    }
  } else console.log('whole stamps:    do not fit')
  const s=compareSplit(highs,c,sample)
  const fields=splitFields(c,sample,s.split.places)
  console.log(`split label:     ${analyze(c,fields).failed} of ${once.total}, ${mm2(s.split.chars*m.em*.6*m.line)}; largest letters ${s.largest?.cap} mm`)
  if(s.largest){
    const big={...c,cap:s.largest.cap}
    console.log(`  slip at ${big.cap} mm: ${JSON.stringify(tolerance(big,splitFields(big,sample,s.largest.places)))}`)
  }
}
