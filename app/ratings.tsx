import {useEffect,useMemo,useState} from 'react'
import {ReloadIcon,StarFilledIcon} from '@radix-ui/react-icons'
import {collect,summarize} from '@/lib/insights'
import {quantity,value,type Profile,type Language,type Title} from '@/lib/profile'
import {Empty} from './charts'
import {LoadingShelf,Shelves} from './library'

const pageSize=24
const scores=[5,4,3,2,1]
export function Ratings({p,l,select}:{p:Profile,l:Language,select:(t:Title)=>void}){
  const ru=l==='ru'
  const [attempt,retry]=useState(0),[status,setStatus]=useState<'loading'|'ready'|'failed'>('loading')
  const [items,setItems]=useState<Title[]>([])
  const [filter,choose]=useState(0),[limit,expand]=useState(pageSize)
  useEffect(()=>{
    const controller=new AbortController(),signal=controller.signal
    setStatus('loading')
    collect(p,6,signal,rows=>{
      setItems(Array.from(rows.values()))
    }).then(titles=>{
      if(signal.aborted)return
      setItems(titles);setStatus('ready')
    }).catch(()=>{if(!signal.aborted)setStatus('failed')})
    return ()=>controller.abort()
  },[p,attempt])
  const {average,bins,votes}=useMemo(()=>summarize(items),[items])
  const visible=filter?votes.filter(t=>t.score===filter):votes
  const apply=(n:number)=>{choose(filter===n?0:n);expand(pageSize)}
  const count=votes.length,fmt=new Intl.NumberFormat(l,{minimumFractionDigits:2,maximumFractionDigits:2})
  return <section className="library ratings" aria-busy={status==='loading'}>
    {status==='failed'?<div className="requestNote" role="alert">
      {ru?'Не удалось загрузить все оценки':'Could not load all ratings'}
      <button className="subtle" onClick={()=>retry(n=>n+1)}><ReloadIcon/>{ru?'Повторить':'Retry'}</button>
    </div>:status==='loading'?<div className="requestNote" role="status">
      <ReloadIcon className="spin"/>{ru?'Загружаем оценки':'Loading ratings'} · {value(items.length,l)}
    </div>:average===null?<Empty ru={ru}/>:<>
      <div className="distribution">
        <div className="average">
          <h2>{ru?'Средняя оценка':'Average rating'}</h2>
          <div>{fmt.format(average)} <small>/ 5</small></div>
          <button aria-pressed={!filter} onClick={()=>apply(0)}>{ru?'Все оценки':'All ratings'} <b>{value(count,l)}</b></button>
        </div>
        <div className="histogram" role="group" aria-label={ru?'Фильтр по оценке':'Filter by rating'}>
          {scores.map(n=>{
            const size=bins[n-1],percent=100*size/count
            return <button key={n} disabled={!size} aria-pressed={filter===n} onClick={()=>apply(n)}
              aria-label={n+' '+quantity(n,l,['звезда','звезды','звёзд'],'star')+' · '+size}>
              <span>{n}<StarFilledIcon/></span><span className="track"><i style={{width:percent+'%'}}/></span>
              <b>{value(size,l)}</b><small>{value(percent,l)}%</small>
            </button>
          })}
        </div>
      </div>
      <div className="row">
        <h2>{filter?(ru?'Оценка ':'Rated ')+filter+' / 5':ru?'Оценки по дате':'Ratings by date'}</h2>
        <span aria-live="polite">{value(visible.length,l)} {quantity(visible.length,l,['тайтл','тайтла','тайтлов'],'title')}</span>
      </div>
    </>}
    {status==='loading'&&!items.length&&<LoadingShelf/>}
    {!!visible.length&&<Shelves items={visible.slice(0,limit)} l={l} select={select}/>}
    {visible.length>limit&&<button className="subtle more" onClick={()=>expand(n=>n+pageSize)}>
      {ru?'Ещё':'Load more'} · {value(visible.length-limit,l)}
    </button>}
  </section>
}
