import {writeFileSync} from 'node:fs'
import {enumerate,minimum} from '../src/solver'
const cases=[]
for(const [rows,cols] of [[1,4],[2,2],[2,3],[2,5],[3,3],[3,4],[4,4]]){
  for(const straight of [false,true]){
    for(let min=1;min<=rows*cols;min++){
      const g={rows,cols,min,straight}
      const pieces=enumerate(g)
      cases.push({...g,total:pieces.length,...minimum(g,pieces)})
    }
  }
}
writeFileSync('.cache/cases.json',JSON.stringify(cases))
