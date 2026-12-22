import { useRef, useState } from 'react'
import { Snowflake } from 'lucide-react'
import { BrandText } from './brand'
import './unwrap.css'

function Parcel() {
  return <svg className="parcel" viewBox="0 0 320 310" role="presentation" aria-hidden="true">
    <defs>
      <linearGradient id="pine" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#367e68"/><stop offset="1" stopColor="#10382f"/></linearGradient>
      <linearGradient id="gold"><stop stopColor="#ad7639"/><stop offset=".38" stopColor="#ffdf9d"/><stop offset=".65" stopColor="#e8bd72"/><stop offset="1" stopColor="#b18046"/></linearGradient>
      <pattern id="paper" width="20" height="20" patternUnits="userSpaceOnUse"><path d="m10 6 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#e3d197" opacity=".42"/></pattern>
    </defs>
    <g className="parcel-base">
      <rect x="54" y="134" width="212" height="131" rx="6" fill="url(#pine)" stroke="#738b69"/>
      <rect x="60" y="143" width="200" height="116" rx="3" fill="url(#paper)" stroke="#bda577" strokeOpacity=".45"/>
      <path d="M145 134h30v131h-30z" fill="url(#gold)"/>
      <rect x="54" y="153" width="212" height="6" fill="#031d16" opacity=".25"/>
      <path d="M58 134l10-12h184l10 12z" fill="#f5d7a3"/>
    </g>
    <g className="parcel-lid">
      <path d="m48 126 14-16h196l14 16z" fill="#50947c" stroke="#829c81"/>
      <rect x="48" y="126" width="224" height="28" rx="3" fill="#295b48" stroke="#909678"/>
      <path d="M145 110h30v44h-30z" fill="url(#gold)"/>
      <path id="bow-loop" d="M160 108C141 80 105 51 90 66c-22 24 26 52 70 46l-5-8c-32 1-65-17-57-29 9-12 42 18 57 36z" fill="url(#gold)"/>
      <use href="#bow-loop" transform="translate(320 0) scale(-1 1)"/>
      <rect x="150" y="100" width="20" height="16" rx="6" fill="url(#gold)"/>
    </g>
  </svg>
}

export function Intro({onUnlock,onReveal,onFinish}) {
  const started=useRef(false)
  const [opening,setOpening]=useState(false)
  function open(){
    if(started.current)return
    started.current=true
    onUnlock();onReveal();setOpening(true)
  }
  return <section className={'unwrap'+(opening?' opening':'')} aria-label="圣诞礼盒" onAnimationEnd={event=>{
    if(event.target===event.currentTarget&&opening)onFinish()
  }}>
    <div className="unwrap-brand"><Snowflake size={18}/><BrandText/></div>
    <div className="parcel-stage" aria-hidden="true">
      <div className="parcel-glow"/>
      <div className="parcel-float"><Parcel/></div>
      <div className="parcel-sparks">{Array.from({length:28},(_,index)=><i key={index} style={{
        '--dx':`${Math.cos(index*2.4)*(55+index%7*16)}px`,'--dy':`${-40-index%9*22}px`,'--delay':`${index%5*.04}s`
      }}>✦</i>)}</div>
    </div>
    <div className="unwrap-title" aria-hidden="true"><span>CHRISTMAS POST</span><strong>Merry <em>Christmas</em></strong></div>
    <button className="unwrap-target" aria-label="打开圣诞礼盒" onClick={open}/>
  </section>
}
