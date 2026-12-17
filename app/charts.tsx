'use client'
import {useState} from 'react'
import type {PointerEvent} from 'react'
import {LockClosedIcon} from '@radix-ui/react-icons'
import {allCount,order,shortDate,value} from '@/lib/profile'
import type {Profile,Language} from '@/lib/profile'

export const sections=(l:Language)=>l==='ru'?['Смотрю','В планах','Просмотрено','Отложено','Брошено','Оценки']:['Watching','Plan to watch','Completed','On hold','Dropped','Ratings']
export function quantity(n:number,l:Language,forms:string[],en:string){
  if(l==='en')return en+(n===1?'':'s')
  return forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]
}
export const eps=(n:number,l:Language)=>quantity(n,l,['эпизод','эпизода','эпизодов'],'episode')
export function Empty({hidden=false,ru}:{hidden?:boolean,ru:boolean}){
  return <div className="empty">{hidden&&<LockClosedIcon/>}{hidden?ru?'Статистика скрыта':'Stats are private':ru?'Пока нет данных':'No data yet'}</div>
}

type Props={p:Profile,l:Language}
function ActivityPlot({p,l}:Props){
  const [span,setSpan]=useState(30),[hover,point]=useState<number|null>(null)
  const ru=l==='ru',d=p.days.slice(-span),total=d.reduce((n,i)=>n+i.count,0)
  const step=Math.max(1,Math.ceil(Math.max(...d.map(i=>i.count),0)/4))
  const active=hover??d.length-1
  const ticks=Math.min(7,d.length)
  const labels=Array.from({length:ticks},(_,i)=>Math.round(i*(d.length-1)/Math.max(1,ticks-1)))
  const pick=(e:PointerEvent<HTMLDivElement>)=>{
    const box=e.currentTarget.getBoundingClientRect()
    point(Math.max(0,Math.min(d.length-1,Math.floor((e.clientX-box.left)/box.width*d.length))))
  }
  return <article className="plot">
    <div className="row">
      <h2>{ru?'Активность':'Activity'}</h2>
      {p.days.length>7&&<div className="switch">
        {[7,30].map(n=><button key={n} aria-pressed={n===span} onClick={()=>{setSpan(n);point(null)}}>{n}{ru?' дней':' days'}</button>)}
      </div>}
    </div>
    {!d.length?<Empty hidden={p.hideStats} ru={ru}/>:<>
      <div className="plotHint">{value(total,l)} {eps(total,l)} {ru?'за период':'in this period'}</div>
      <div className="plotArea" tabIndex={0} role="slider" aria-label={ru?'Эпизоды по дням':'Daily episodes'}
        aria-valuemin={1} aria-valuemax={d.length} aria-valuenow={active+1}
        aria-valuetext={shortDate(d[active].time,l)+' · '+d[active].count}
        onKeyDown={e=>{
          if(e.key==='ArrowRight'||e.key==='ArrowLeft'||e.key==='ArrowUp'||e.key==='ArrowDown'){
            e.preventDefault()
            const delta=e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1
            point(Math.max(0,Math.min(d.length-1,active+delta)))
          }
          if(e.key==='Home'||e.key==='End'){e.preventDefault();point(e.key==='Home'?0:d.length-1)}
          if(e.key==='Escape')point(null)
        }}
        onFocus={()=>point(v=>v??d.length-1)} onBlur={()=>point(null)}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={e=>{if(e.pointerType==='mouse')point(null)}}>
        {[4,3,2,1,0].map(i=><div key={i} className="rule" style={{top:(4-i)*25+'%'}}><span>{value(i*step,l)}</span></div>)}
        {d.map(({count},i)=><div className="day" key={i}>
          <i style={{height:count/(4*step)*100+'%'}} data-muted={hover!==null&&i!==hover}/>
        </div>)}
        {hover!==null&&<div className="tip" style={{left:'clamp(56px, '+(hover+.5)/d.length*100+'%, 100% - 56px)'}}>
          {shortDate(d[hover].time,l)} · {d[hover].count}
        </div>}
        {labels.map((i,j)=><span key={i} className={'tick '+(j%2&&j!==labels.length-1?'minor':'')} style={{left:(i+.5)/d.length*100+'%'}}>{shortDate(d[i].time,l)}</span>)}
      </div>
    </>}
  </article>
}

function Breakdown({p,l,open}:Props&{open:(s:number)=>void}){
  const ru=l==='ru',n=allCount(p),labels=sections(l)
  return <article className="breakdown">
    <div className="row">
      <h2>{ru?'Библиотека':'Library'}</h2>
      {n!==null&&<span>{value(n,l)} {quantity(n,l,['тайтл','тайтла','тайтлов'],'title')}</span>}
    </div>
    {n===null?<Empty hidden={p.hideStats} ru={ru}/>:<div className="legend">
      {order.map(i=><button key={i} disabled={p.hideStats} onClick={()=>open(i)}>
        <span>{labels[i]}</span>
        <span className="track"><i style={{width:Number(p.counts[i])/(n||1)*100+'%'}}/></span>
        <b>{value(p.counts[i],l)}</b>
      </button>)}
    </div>}
  </article>
}
export function Charts({p,l,open}:Props&{open:(s:number)=>void}){
  return <div className="charts"><ActivityPlot p={p} l={l}/><Breakdown p={p} l={l} open={open}/></div>
}
