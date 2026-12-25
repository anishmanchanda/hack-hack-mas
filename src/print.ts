import {PDFDocument,StandardFonts,clip,endPath,popGraphicsState,pushGraphicsState,rectangle,rgb} from 'pdf-lib'
import {keys,metrics,type Config,type Label,type Field} from './model'

const mm=72/25.4
const floor=(n:number)=>(Math.floor(n*10+1e-6)/10).toFixed(1)
export async function printPage(c:Config,label:Label,fields:Field[],rescue=false,drift?:{x:number,y:number}) {
  const doc=await PDFDocument.create()
  const page=doc.addPage([297*mm,210*mm])
  const font=await doc.embedFont(StandardFonts.CourierBold)
  const caption=await doc.embedFont(StandardFonts.Helvetica)
  const ink=rgb(.04,.13,.28),grey=rgb(.4,.48,.58)
  const m=metrics(c,label)
  const W=rescue?m.width+4:c.w*c.cols,H=rescue?m.height+4:c.h*c.rows
  function line(x:number,y:number,X:number,Y:number,dash=false){
    page.drawLine({start:{x:x*mm,y:(210-y)*mm},end:{x:X*mm,y:(210-Y)*mm},
      color:grey,thickness:.5,dashArray:dash?[3,2]:undefined})
  }
  function note(t:string,x:number,y:number,size=10){
    page.drawText(t,{font:caption,x:x*mm,y:(210-y)*mm,size,color:ink})
  }
  note(rescue?'Cut Strip   /   Rescue label':'Cut Strip   /   Sample foil layout',20,19,16)
  note('Print at 100% (actual size). Check the scale below before cutting.',20,27)
  if(!rescue) note('Fictional medicine. Paper demonstration only. Dashed lines mark pocket boundaries.',20,33)
  const X=20,Y=43
  line(X,Y,X+W,Y);line(X,Y+H,X+W,Y+H);line(X,Y,X,Y+H);line(X+W,Y,X+W,Y+H)
  if(!rescue){
    for(let i=1;i<c.cols;i++) line(X+i*c.w,Y,X+i*c.w,Y+H,true)
    for(let j=1;j<c.rows;j++) line(X,Y+j*c.h,X+W,Y+j*c.h,true)
  }
  const data=rescue?keys.map((k,i)=>({text:m.text[k],x:2,y:2+i*m.line})):fields
  // Repeating print runs off the foil edge, so clip it there.
  page.pushOperators(pushGraphicsState(),rectangle(X*mm,(210-Y-H)*mm,W*mm,H*mm),clip(),endPath())
  for(const f of data) page.drawText(f.text,{font,size:m.em*mm,color:ink,
    x:(X+f.x)*mm,y:(210-Y-f.y-.79*m.line)*mm})
  page.pushOperators(popGraphicsState())
  if(drift) note(`Print repeats every ${W} mm along the strip. Allowed slip: ${floor(drift.x)} mm across, ${floor(drift.y)} mm down.`,20,Y+H+8)
  line(20,180,70,180);line(20,178,20,182);line(70,178,70,182)
  note('50 mm scale',20,188)
  note('Print survival only. This does not assess medicine quality, legal compliance or whether a strip should be cut.',20,196,9)
  return doc.save()
}
export function saveFile(data:Uint8Array,name:string){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:'application/pdf'}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
