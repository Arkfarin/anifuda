import {useState} from 'react'
import {ChevronLeftIcon,ChevronRightIcon} from '@radix-ui/react-icons'
import {eps,type Language} from '@/lib/profile'
import {calendar,dayMs,heat} from '@/lib/activity'
import { messages } from '@/lib/i18n'

export function Heatmap({points,l}:{points:Map<number,number>,l:Language}){
  const ru=l==='ru',text=messages(l).calendar
  const [offset,page]=useState(0),[picked,pick]=useState<number|null>(null)
  const {cells,pages}=calendar(points,offset)
  const active=picked??cells.findLastIndex(d=>d.count!==null)
  const date=new Intl.DateTimeFormat(ru?'ru-RU':'en-US',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const month=new Intl.DateTimeFormat(ru?'ru-RU':'en-US',{month:'short',timeZone:'UTC'})
  const name=(i:number)=>{
    const {time,count}=cells[i]
    return date.format(time)+' · '+(count===null?text.noData.toLowerCase():count+' '+eps(count,l))
  }
  const weekdays=text.weekdays
  const shift=(delta:number)=>{pick(null);page(offset+delta)}
  const columns=cells.length/7
  return <div className="calendar">
    <div className="heatInfo">
      <span aria-live="polite">{active>=0?name(active):text.noData}</span>
      {pages>1&&<div>
        <button disabled={offset+1>=pages} onClick={()=>shift(1)} aria-label={text.earlier}><ChevronLeftIcon/></button>
        <button disabled={!offset} onClick={()=>shift(-1)} aria-label={text.later}><ChevronRightIcon/></button>
      </div>}
    </div>
    <div className="heatGrid" style={{gridTemplateColumns:'auto repeat('+columns+', minmax(0,1fr))'}} role="group" aria-label={text.activityCalendar}>
      {weekdays.map((s,i)=><small style={{gridColumn:1,gridRow:i+2}} key={s}>{i%2===0?s:''}</small>)}
      {cells.map(({time},i)=>{
        const date=new Date(time)
        if(i%7||(i>0&&date.getUTCDate()>7)||(!i&&columns>1&&new Date(time+7*dayMs).getUTCDate()<=7))return null
        return <small key={time} style={{gridRow:1,gridColumn:(i/7+2)+' / span '+Math.min(3,columns-i/7)}}>{month.format(time)}</small>
      })}
      {cells.map(({count,time},i)=><button key={time} style={{gridRow:i%7+2,gridColumn:2+Math.floor(i/7)}}
        data-heat={heat(count)} aria-label={name(i)} aria-pressed={active===i} tabIndex={i===Math.max(0,active)?0:-1}
        onFocus={()=>pick(i)} onClick={()=>pick(i)} onPointerEnter={e=>{if(e.pointerType==='mouse')pick(i)}}
        onKeyDown={e=>{
          const delta=({ArrowRight:7,ArrowLeft:-7,ArrowUp:-1,ArrowDown:1} as Record<string,number>)[e.key]
          if(!delta)return
          e.preventDefault()
          e.currentTarget.parentElement?.querySelectorAll('button')[i+delta]?.focus()
        }}/>)}
    </div>
    <div className="heatLegend">
      <span><i data-heat="unknown"/>{text.noData}</span>
      {['0','1–2','3–5','6–9','10+'].map((s,i)=><span key={i}><i data-heat={i}/>{s}</span>)}
    </div>
  </div>
}
