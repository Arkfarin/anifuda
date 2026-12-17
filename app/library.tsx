'use client'
import {useState,useEffect,useRef} from 'react'
import {CheckIcon,ImageIcon,StarIcon,StarFilledIcon,ReloadIcon} from '@radix-ui/react-icons'
import {listing} from '@/lib/api'
import {resolveCompletions,watchLabel,type WatchLabel} from '@/lib/recent'
import {Picture} from './media'
import type {Title,Profile,Language,ListResult} from '@/lib/profile'
import {order,value} from '@/lib/profile'
import {Empty,eps,sections} from './charts'
const words:Record<string,string>={'Сёнен':'Shonen','Сёнэн':'Shonen','Сэйнэн':'Seinen','Сёдзё':'Shojo','Фэнтези':'Fantasy','Экшен':'Action','Приключения':'Adventure','Драма':'Drama','Романтика':'Romance','Магия':'Magic','Сверхъестественное':'Supernatural','Школа':'School','Космос':'Space','Повседневность':'Slice of life','Фантастика':'Sci-fi','Меха':'Mecha','Комедия':'Comedy','Исекай':'Isekai','Триллер':'Thriller','Детектив':'Mystery','Исторический':'Historical','Психологическое':'Psychological','Музыка':'Music','Спорт':'Sports'}
function translate(s:string){
  return s.split(', ').map(t=>words[t.charAt(0).toUpperCase()+t.slice(1)]||t).join(', ')
}
type Props={p:Profile,l:Language}
type Select={select:(item:Title)=>void}
export function Shelves({items,l,select,labels}:{items:Title[],l:Language,labels?:(WatchLabel|null)[]}&Select){
  return <div className="shelf" style={{'--columns':Math.min(items.length,6)} as React.CSSProperties}>{items.map((t,i)=>{
    const label=labels?.[i]
    return <button className="poster" key={t.id+'-'+i} onClick={()=>select(t)}>
      <span className="frame"><Picture src={t.image} fallback={<ImageIcon/>}/>
        {label&&<WatchTag label={label}/>}
        {!!t.score&&t.score<=5&&<span className="rating"><StarFilledIcon/>{t.score}</span>}</span>
      <strong>{t[l]}</strong><small>{[t.year,t.episodes?t.episodes+' '+eps(t.episodes,l):''].filter(Boolean).join(' · ')}</small>
    </button>})}</div>
}
export function TitleView({item,l}:{item:Title,l:Language}){
  const ru=l==='ru'
  return <div className="detail">
    <span className="frame"><Picture src={item.image} fallback={<ImageIcon/>}/></span>
    <div><h3>{item[l]}</h3><p>{[item.year,item.episodes?item.episodes+' '+eps(item.episodes,l):''].filter(Boolean).join(' · ')}</p>
    <p>{ru?item.genres:translate(item.genres)}</p>
    {!!item.score&&item.score<=5&&<p className="stars" aria-label={String(item.score)+'/5'}>{[1,2,3,4,5].map(i=>i<=(item.score??0)?<StarFilledIcon key={i}/>:<StarIcon key={i}/>)}</p>}
    <a className="primary" href={'https://anixart-app.com/release/'+item.id} rel="noreferrer" target="_blank">Anixart</a></div>
  </div>
}
function WatchTag({label}:{label:WatchLabel}){
  return <span className="watchTag" data-status={label.status}>
    {label.status==='completed'&&<CheckIcon aria-hidden/>}{label.text}
    {label.episode&&<span className="watchEpisode">{label.episode}</span>}
  </span>
}
export function Recent({p,l,select}:{p:Profile,l:Language}&Select){
  const [finished,setFinished]=useState<ReadonlySet<string>>(()=>new Set())
  const [now,setNow]=useState(Date.now)
  const section=useRef<HTMLElement>(null)
  useEffect(()=>{
    const node=section.current
    if(!node)return
    const controller=new AbortController()
    const load=()=>{
      resolveCompletions(p,controller.signal,setFinished).catch(()=>{
        // Missing or restricted lists must not hide the history or imply completion.
      })
    }
    let observer:IntersectionObserver|undefined
    if('IntersectionObserver' in window){
      observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){observer?.disconnect();load()}
      },{rootMargin:'400px'})
      observer.observe(node)
    }else load()
    return ()=>{observer?.disconnect();controller.abort()}
  },[p])
  const items=p.history.slice(0,6)
  const labels=items.map(t=>watchLabel(t,finished,now,l))
  const nextAt=Math.min(...labels.map(label=>label?.nextAt??Infinity))
  useEffect(()=>{
    if(!Number.isFinite(nextAt))return
    const refresh=()=>setNow(Date.now())
    const timer=window.setTimeout(refresh,Math.max(0,nextAt-Date.now()))
    document.addEventListener('visibilitychange',refresh)
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',refresh)}
  },[nextAt,now])
  if(!p.history.length)return null
  return <section ref={section} className="recent"><h2>{l==='ru'?'Недавние просмотры':'Recently watched'}</h2>
    <Shelves items={items} l={l} select={select} labels={labels}/></section>
}
function LoadingShelf(){
  return <div className="shelf" aria-hidden>{Array.from({length:6},(_,i)=>
    <div key={i}><div className="frame skeleton"/><div className="skeleton lineCaption"/></div>)}</div>
}
export function Library({p,l,section,open,select}:Props&Select&{section:number,open:(n:number)=>void}){
  const ru=l==='ru',[list,set]=useState<ListResult|null>(null),[page,load]=useState(0),[fail,error]=useState(false),[trial,retry]=useState(0),[pending,wait]=useState(false)
  const labels=sections(l)
  useEffect(()=>{
    if(p.hideStats)return
    const controller=new AbortController()
    wait(true)
    listing(p,section+1,page,controller.signal).then(data=>{
      if(!controller.signal.aborted)set(prev=>!page?data:{...data,titles:[...(prev?.titles||[]),...data.titles]})
    }).catch(()=>{if(!controller.signal.aborted)error(true)}).finally(()=>{if(!controller.signal.aborted)wait(false)})
    return ()=>controller.abort()
  },[p,section,page,trial])
  if(p.hideStats)return <div className="panel"><Empty hidden ru={ru}/></div>
  const items=list?.titles||[]
  return <section className="library" aria-busy={pending}>
    {section!==5?<div className="choices">{order.map(i=><button key={i} aria-pressed={section===i} onClick={()=>open(i)}>{labels[i]}{p.counts[i]!=null&&<span>{value(p.counts[i],l)}</span>}</button>)}</div>:
      <h2>{ru?'Оценки по дате':'Ratings by date'}</h2>}
    {items.length>0?<Shelves items={items} l={l} select={select}/>:!fail&&list&&<Empty ru={ru}/>}
    {!fail&&(!list||pending)&&<LoadingShelf/>}
    {fail?<div className="empty">{ru?'Список недоступен':'List unavailable'}<button className="subtle" onClick={()=>{error(false);retry(trial+1)}}>{ru?'Повторить':'Retry'}</button></div>:list&&list.pages>page+1&&<button className="subtle more" disabled={pending} onClick={()=>load(page+1)}>{pending?<ReloadIcon className="spin"/>:ru?'Ещё':'Load more'}</button>}
  </section>
}
export function Taste({p,l}:Props){
  const ru=l==='ru',labels=ru?['Жанр','Тема','Аудитория']:['Genre','Theme','Audience']
  const rows=p.taste.flatMap((group,index)=>group.map(t=>({...t,category:labels[index]})))
  if(!rows.length)return null
  return <section className="prefs"><h2>{ru?'Предпочтения':'Preferences'}</h2>
    <ul className="bars">{rows.map(({name,percentage,category},i)=><li key={i}>
      <span>{ru?name.charAt(0).toUpperCase()+name.slice(1):translate(name)}<small>{category}</small></span>
      <div className="track"><i style={{width:Math.min(100,percentage)+'%'}}/></div><b>{value(percentage,l)}%</b>
    </li>)}</ul>
  </section>
}
