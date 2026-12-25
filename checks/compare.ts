import {writeFileSync} from 'node:fs'
import load from 'highs'
import {defaults,sample} from '../src/model'
import {sweep} from '../src/repeat'
import {enumerate,minimum} from '../src/solver'
import {solveSplit} from '../src/split'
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
const highs=await load(),split=[],shifts=[]
for(const [rows,cols] of [[1,6],[2,3],[2,5],[3,3]]) for(const straight of [false,true]) for(const min of [1,2,3,4,5,6])
  for(const [h,cap,blocked] of [[12,1.4,0],[12,2,0],[12,2.6,0],[22,2.6,0],[22,3,0],[12,1.4,2]]){
    if(min>rows*cols) continue
    const c={...defaults,rows,cols,min,straight,h,cap}
    split.push({...c,blocked,...solveSplit(highs,c,sample,blocked)})
  }
for(const [rows,cols] of [[1,6],[2,5],[3,3]]) for(const h of [22,12]) for(const min of [2,3]) for(const gap of [1,5]){
  const c={...defaults,rows,cols,min,h}
  shifts.push({...c,gap,...sweep(c,sample,gap)})
}
writeFileSync('.cache/cases.json',JSON.stringify(cases))
writeFileSync('.cache/split.json',JSON.stringify(split))
writeFileSync('.cache/shifts.json',JSON.stringify(shifts))
