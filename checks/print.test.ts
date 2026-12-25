import {inflateSync} from 'node:zlib'
import {expect,test} from 'vitest'
import {PDFDocument,PDFRawStream} from 'pdf-lib'
import {defaults as c,makeFields,metrics,sample} from '../src/model'
import {printPage} from '../src/print'
import {makeRepeat,tolerance} from '../src/repeat'

const mm=72/25.4
async function read(bytes:Uint8Array){
  const doc=await PDFDocument.load(bytes)
  let text=''
  for(const [,o] of doc.context.enumerateIndirectObjects()) if(o instanceof PDFRawStream){
    try{text+=inflateSync(o.getContents()).toString('latin1')+'\n'}catch{}
  }
  const lines=[...text.matchAll(/([\d.]+) ([\d.]+) m\s+([\d.]+) ([\d.]+) l/g)].map(m=>m.slice(1).map(Number))
  const strings=[...text.matchAll(/<([0-9A-F]+)> Tj/g)].map(m=>Buffer.from(m[1],'hex').toString('latin1'))
  return {size:doc.getPage(0).getSize(),lines,strings}
}
test('layout PDF is A4 landscape at true scale',async()=>{
  const {size,lines,strings}=await read(await printPage(c,sample,makeFields(c,sample,341)))
  expect(size.width/mm).toBeCloseTo(297,3)
  expect(size.height/mm).toBeCloseTo(210,3)
  const lengths=lines.map(([x,y,X,Y])=>Math.hypot(X-x,Y-y)/mm)
  for(const want of [c.w*c.cols,c.h*c.rows,50]) expect(lengths.some(l=>Math.abs(l-want)<.01)).toBe(true)
  expect(strings.filter(s=>s==='EXP 08/28')).toHaveLength(5)
  expect(strings.some(s=>s.includes('Fictional medicine'))).toBe(true)
})
test('rescue label prints the confirmed text once',async()=>{
  const label={Name:'TESTOL',Strength:'5 mg',Batch:'Z9',Expiry:'01/30'}
  const {strings,lines}=await read(await printPage({...c,cap:1.6},label,[],true))
  for(const t of ['TESTOL','5 mg','B Z9','EXP 01/30']) expect(strings.filter(s=>s===t)).toHaveLength(1)
  const width=metrics({...c,cap:1.6},label).width+4
  expect(lines.some(([x,y,X,Y])=>Math.abs(Math.hypot(X-x,Y-y)/mm-width)<.01)).toBe(true)
})

test('registered layouts state the slip they allow, and repeating print is clipped to the foil',async()=>{
  const fields=makeFields(c,sample,341),{strings}=await read(await printPage(c,sample,fields,false,tolerance(c,fields)))
  expect(strings.some(s=>s.includes('every 110 mm')&&s.includes('4.2 mm across, 5.7 mm down'))).toBe(true)
  const doc=await PDFDocument.load(await printPage(c,sample,makeRepeat(c,sample,2,3,3)))
  const ops=doc.context.enumerateIndirectObjects().flatMap(([,o])=>{
    if(!(o instanceof PDFRawStream)) return []
    try{return [inflateSync(o.getContents()).toString('latin1')]}catch{return []}
  }).join('\n')
  expect(ops).toMatch(/re\s+W\s+n/)
})
