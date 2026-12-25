import {useRef,useState,type PointerEvent} from 'react'
import {Scissors} from 'lucide-react'
import {edges,list,size,components,metrics,type Config,type Edge,type Field,sample} from './model'

export const colors=['#3263eb','#e28427','#099582','#9660cc','#dc507a','#437d99','#9d7727','#638735']
type Props={
  c:Config,fields:Field[],cuts:number[],stamped:boolean,editing:boolean,snip:boolean,
  photo:string,proof:number[],focus:number,blocked:number,onCut:(e:Edge)=>void,
  onMove:(i:number,x:number,y:number)=>void
}

function Metal(){
  return <defs>
    <linearGradient id="sheet" x2=".9" y2=".36">
      {['#a5adb7','#eef1f3','#b1b8c1','#e0e5e9','#c1c7cc','#f8fafb','#b4bbc2','#dce0e4','#a8b1ba'].map((s,i)=>
        <stop key={i} offset={i/8} stopColor={s}/>)}
    </linearGradient>
    <pattern id="weave" width=".72" height=".72" patternUnits="userSpaceOnUse">
      <path d="M0 .36 L.36 0 L.72 .36 L.36 .72Z" fill="#3a5067" opacity=".16"/>
      <path d="M0 .36 L.36 0 L.72 .36" stroke="white" strokeWidth=".13" opacity=".83" fill="none"/>
      <path d="M0 .36 L.36 .72 L.72 .36" stroke="#344456" strokeWidth=".09" opacity=".47" fill="none"/>
    </pattern>
    <radialGradient id="shadow" cx=".5" cy=".52">
      <stop offset=".67" stopColor="#37434e" stopOpacity=".67"/>
      <stop offset=".84" stopColor="#45505f" stopOpacity=".35"/>
      <stop offset="1" stopColor="#293442" stopOpacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x2=".52" y2="1">
      {['#fff','#a1abb5','#eef3f6','#7c8791','#bac4cd','#fff'].map((s,i)=><stop key={i} offset={i/5} stopColor={s}/>)}
    </linearGradient>
    <radialGradient id="pill" cx=".32" cy=".22" r=".79">
      <stop stopColor="#fff"/><stop offset=".42" stopColor="#f0f2f4"/>
      <stop offset=".72" stopColor="#d8dee4"/><stop offset=".9" stopColor="#bcc4ce"/>
      <stop offset="1" stopColor="#909ba6"/>
    </radialGradient>
    <g id="pocket">
      <circle cy=".55" r="7.4" fill="url(#shadow)"/>
      <circle r="6.55" stroke="#7d8895" strokeWidth=".15" fill="url(#rim)"/>
      <circle r="6.1" stroke="white" strokeWidth=".14" fill="#818c96"/>
      <circle cy="-.13" r="5.92" fill="url(#rim)"/>
      <circle cy="-.2" r="5.54" fill="url(#pill)" stroke="#9ba4ad" strokeWidth=".1"/>
      <path d="M-5.1 -.7 A5.15 5.15 0 0 1 -.65 -5.2" fill="none" stroke="white" strokeLinecap="round" strokeWidth=".35" opacity=".96"/>
      <g transform="rotate(-38)" strokeLinecap="round">
        <path d="M-4.55 0H4.55" stroke="#fff" opacity=".8" strokeWidth=".62"/>
        <path d="M-4.6 -.18H4.55" stroke="#adb7c2" strokeWidth=".46"/>
        <path d="M-4.6 -.34H4.55" stroke="#8994a2" strokeWidth=".12"/>
      </g>
    </g>
    <clipPath id="edge"><rect width="100%" height="100%"/></clipPath>
  </defs>
}

export function Foil({c,fields,cuts,stamped,editing,snip,photo,proof,focus,blocked,onCut,onMove}:Props){
  const [hover,setHover]=useState(-1)
  const drag=useRef<{i:number,x:number,y:number}|null>(null)
  const ref=useRef<SVGSVGElement>(null)
  const W=c.cols*c.w,H=c.rows*c.h,parts=components(c,cuts),lines=edges(c)
  const em=metrics(c,sample).em
  const point=(e:PointerEvent)=>{
    const r=ref.current!.getBoundingClientRect()
    return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}
  }
  const move=(e:PointerEvent)=>{
    if(!drag.current) return
    const {i,x,y}=drag.current,p=point(e)
    onMove(i,p.x-x,p.y-y)
  }
  const wrap=(i:number)=>parts.findIndex(m=>m&(1<<i))
  const handle=(e:Edge)=>!cuts.includes(e.id)&&(snip || (e.v?e.a<c.cols:e.a%c.cols===0)
    ||wrap(e.a)!==wrap(e.a-(e.v?c.cols:1)))
  function target(e:Edge){
    return snip?e.id:100+wrap(e.a)*100+(e.v?e.a%c.cols:20+Math.floor(e.a/c.cols))
  }
  const anchor=(e:Edge)=>({x:(e.a%c.cols+(e.v?1:0))*c.w,y:(Math.floor(e.a/c.cols)+(e.v?0:1))*c.h})
  const activePhoto=editing&&photo
  return <div className="board-wrap" style={{aspectRatio:W/H,maxWidth:Math.min(880,380*W/H)+'px'}}>
    <svg ref={ref} className="foil" role="img" aria-label={c.rows+' by '+c.cols+' tablet strip'} viewBox={'0 0 '+W+' '+H} xmlns="http://www.w3.org/2000/svg"
      onPointerMove={move} onLostPointerCapture={()=>drag.current=null} onPointerUp={()=>drag.current=null}>
      <Metal/>
      <rect width={W} height={H} rx="1.7" fill="url(#sheet)" />
      <rect width={W} height={H} rx="1.7" fill="url(#weave)" />
      <rect x=".12" y=".12" width={W-.24} height={H-.24} rx="1.6" stroke="#87929e" strokeWidth=".24" fill="none"/>
      <rect x=".58" y=".58" width={W-1.16} height={H-1.16} rx="1.25" stroke="#fff" opacity=".86" strokeWidth=".18" fill="none"/>
      {activePhoto?<image href={photo} width={W} height={H} preserveAspectRatio="none"/>:list(size(c)).map(i=>{
        const x=i%c.cols*c.w,y=Math.floor(i/c.cols)*c.h
        const big=stamped||size(c)===1, available=big?c.h:c.h-2*em*1.06-1
        const k=Math.max(.16,Math.min((c.w-1)/14,(available-1)/14))
        const certificate=proof.findIndex(p=>p&(1<<i)),idx=certificate>=0?certificate:wrap(i)
        return <g key={i} transform={'translate('+x+' '+y+')'}>
          <use href="#pocket" transform={'translate('+c.w/2+' '+(big?c.h/2:Math.max(available/2+.35,1.8))+') scale('+k+')'}/>
          {(parts.length>1||proof.length>0)&&<>
            <rect width={c.w} height={c.h} fill={colors[idx%colors.length]} opacity={certificate>=0?.33:.09}/>
            <rect x=".58" y=".58" width={c.w-1.16} height={c.h-1.16} rx=".7" stroke={colors[idx%colors.length]} strokeWidth=".4" fill="none"/>
            <circle cx="2.3" cy="2.3" r="1.45" fill={colors[idx%colors.length]}/>
            <text x="2.3" y="2.9" textAnchor="middle" fill="white" fontSize="1.8" fontWeight="bold">{certificate>=0?idx+1:String.fromCharCode(65+idx)}</text>
          </>}
          {!!(blocked&(1<<i))&&<rect x="1" y="1" width={c.w-2} height={c.h-2} rx="1" fill="#fff" opacity=".6" stroke="#bf462a" strokeWidth=".35" strokeDasharray="1 .6"/>}
          {focus!==0&&!(focus&(1<<i))&&<rect width={c.w} height={c.h} fill="#fff" opacity=".7"/>}
        </g>
      })}
      <g clipPath="url(#edge)">{fields.map((f,i)=><g key={i} transform={'translate('+f.x+' '+f.y+')'} className={editing?'draggable':''}
        onPointerDown={e=>{
          if(!editing)return
          e.currentTarget.setPointerCapture(e.pointerId)
          const p=point(e)
          drag.current={i,x:p.x-f.x,y:p.y-f.y}
        }}>
        {(editing||stamped||size(c)===1)&&<rect x="-.14" width={f.w+.28} height={f.h} fill={editing?'#fff':'#f5f9ff'} opacity=".87" stroke={editing?'#245ce5':'none'} strokeWidth=".14" rx=".28"/>}
        <text fontFamily="IBM Plex Mono,monospace" fontWeight="600" fontSize={em} textLength={f.w} lengthAdjust="spacingAndGlyphs"
          fill="#142f61" y={f.h*.79}>{f.text}</text>
      </g>)}</g>
      {lines.map(e=>{
        const {x,y}=anchor(e),cut=cuts.includes(e.id),hot=hover===target(e)
        return <g key={e.id}>
          <path d={'M'+x+' '+y+(e.v?'v'+c.h:'h'+c.w)}
            stroke={cut?'#f6f9fd':hot?'#1759ff':'#475976'} strokeWidth={cut?1.35:hot?.54:.27}
            strokeDasharray={cut?undefined:'1 .68'} fill="none"/>
          {!editing&&!cut&&<path d={'M'+x+' '+y+(e.v?'v'+c.h:'h'+c.w)}
            stroke="transparent" strokeWidth="3.6" cursor="pointer" onPointerEnter={()=>setHover(target(e))}
            onPointerLeave={()=>setHover(-1)} onClick={()=>{setHover(-1);onCut(e)}}/>}
        </g>
      })}
    </svg>
    {!editing&&lines.filter(handle).map(e=>{
      const {x,y}=anchor(e)
      const side=e.v?'column':'row'
      const n=e.v?e.a%c.cols+1:Math.floor(e.a/c.cols)+1
      return <button key={e.id} className={'snip '+(e.v?'up ':'')+(hover===target(e)?'hot ':'')+(snip?'small':'')}
        aria-label={'Cut after '+side+' '+n+' at pocket '+(e.a+1)}
        style={{left:100*(x+(!e.v?(snip?c.w/2:-2.3):0))/W+'%',top:100*(y+(e.v?(snip?c.h/2:-2.3):0))/H+'%'}}
        onPointerEnter={()=>setHover(target(e))} onPointerLeave={()=>setHover(-1)} onClick={()=>{setHover(-1);onCut(e)}}>
        <Scissors size={17} strokeWidth={2.2}/>
      </button>
    })}
  </div>
}
