import {useEffect,useState} from 'react'
import {Cross2Icon,ImageIcon,ReloadIcon,StarFilledIcon} from '@radix-ui/react-icons'
import {lookup,Problem} from '@/lib/api'
import {compare,type Mode} from '@/lib/insights'
import {address,allCount,idOf,value,type Profile,type Options,type Language} from '@/lib/profile'
import {sections} from './charts'
import {Picture} from './media'
import { messages } from '@/lib/i18n'

type Props={p:Profile,o:Options,pinned:string,close:()=>void}
const pageSize=20
function issue(code:number,ru:boolean){
  switch(code){
    case 400:return ru?'Введите числовой ID второго профиля':'Enter a numeric ID for the second profile'
    case 409:return ru?'Укажите другой профиль':'Choose a different profile'
    case 403:return ru?'Профиль или его статистика скрыты':'This profile or its stats are private'
    case 404:case 410:return ru?'Профиль не найден':'Profile not found'
    case 429:return ru?'Слишком много запросов. Попробуйте позже.':'Too many requests. Try again later.'
    default:return ru?'Не удалось загрузить данные':'Could not load the data'
  }
}

export function Comparison({p,o,pinned,close}:Props){
  const ru=o.lang==='ru',text=messages(o.lang)
  const [input,write]=useState(pinned!==p.id?pinned:'')
  const [target,load]=useState<{id:string}|null>(null)
  const [other,setOther]=useState<Profile|null>(null),[error,fail]=useState(0)
  const [mode,setMode]=useState<Mode>('votes')
  useEffect(()=>{
    if(!target)return
    const controller=new AbortController(),signal=controller.signal
    lookup(target.id,signal).then(result=>{
      if(signal.aborted)return
      if(result.private||result.hideStats)fail(403)
      else setOther(result)
    }).catch(e=>{if(!signal.aborted)fail(e instanceof Problem?e.status:502)})
    return ()=>controller.abort()
  },[target])
  return <section className="comparison">
    <div className="row"><h2>{ru?'Сравнение профилей':'Compare profiles'}</h2>
      <button className="iconbtn" onClick={close} aria-label={ru?'Закрыть сравнение':'Close comparison'}><Cross2Icon/></button>
    </div>
    <form noValidate onSubmit={e=>{
      e.preventDefault()
      const id=idOf(input.trim())
      setOther(null);setMode('votes')
      if(!id||id===p.id){load(null);fail(id?409:400);return}
      write(id);fail(0);load({id})
    }}>
      <input type="text" inputMode="numeric" autoComplete="off" enterKeyHint="go" value={input}
        aria-label={ru?'ID второго профиля':'Second profile ID'} placeholder={ru?'ID второго профиля':'Second profile ID'}
        onChange={e=>write(e.target.value)}/>
      <button type="submit" className="primary">{ru?'Сравнить':'Compare'}</button>
    </form>
    {!!error?<p role="alert">{issue(error,ru)}</p>:other?<>
      <div className="duo">
        {[p,other].map(person=><a key={person.id} href={address(location.href,person.id,o)} target="_blank" rel="noreferrer">
          <span className="face"><Picture src={person.avatar} fallback={person.login[0]} />{person.is_online&&<span className="onlineIndicator" aria-label={text.activity.online} title={text.activity.online} />}</span>
          <span>{person.login}<small>ID {person.id}</small></span>
        </a>)}
      </div>
      <div className="switch wide compareMode" role="group" aria-label={ru?'Что сравнить':'Compare by'}>
        <button aria-pressed={mode==='votes'} onClick={()=>setMode('votes')}>{ru?'Оценки':'Ratings'}</button>
        <button aria-pressed={mode==='lists'} onClick={()=>setMode('lists')}>{ru?'Вся библиотека':'Full library'}</button>
      </div>
      <Results key={other.id+mode} a={p} b={other} mode={mode} l={o.lang}/>
    </>:target?<p role="status">{ru?'Загружаем профиль…':'Loading profile…'}</p>:
      <p>{ru?'Сравните оценки и найдите общие тайтлы в открытых списках.':'Compare ratings and find shared titles in public lists.'}</p>}
  </section>
}

function Results({a,b,mode,l}:{a:Profile,b:Profile,mode:Mode,l:Language}){
  const ru=l==='ru',votes=mode==='votes',labels=sections(l)
  const [data,show]=useState<Awaited<ReturnType<typeof compare>>|null>(null)
  const [loaded,progress]=useState(0),[error,fail]=useState(0),[attempt,retry]=useState(0)
  const [filter,choose]=useState(0),[limit,expand]=useState(pageSize)
  useEffect(()=>{
    const controller=new AbortController(),signal=controller.signal
    fail(0)
    compare(a,b,mode,signal,progress).then(result=>{
      if(!signal.aborted)show(result)
    }).catch(e=>{
      if(signal.aborted)return
      controller.abort()
      fail(e instanceof Problem?e.status:502)
    })
    return ()=>controller.abort()
  },[a,b,mode,attempt])
  if(error)return <div className="requestNote" role="alert">{issue(error,ru)}
    <button className="subtle" onClick={()=>retry(n=>n+1)}><ReloadIcon/>{ru?'Повторить':'Retry'}</button>
  </div>
  const leftTotal=allCount(a),rightTotal=allCount(b)
  const total=leftTotal!==null&&rightTotal!==null?leftTotal+rightTotal:null
  if(!data)return <div className="requestNote" role="status"><ReloadIcon className="spin"/>
    {votes?ru?'Сверяем оценки':'Comparing ratings':ru?'Сверяем пять списков':'Comparing all five lists'} · {value(loaded,l)}{!votes&&total!==null&&total>=loaded&&' / '+value(total,l)}
  </div>
  const {rows,exact,similarity}=data
  const completed=rows.filter(r=>r.left===2&&r.right===2)
  const visible=!filter?rows:!votes?completed:rows.filter(r=>filter===1?r.left===r.right:r.left!==r.right)
  const totals=votes?[rows.length,exact,rows.length-exact]:[rows.length,completed.length]
  const filters=votes?(ru?['Все','Совпали','Разошлись']:['All','Same','Different']):
    (ru?['Общие тайтлы','Оба просмотрели']:['Shared titles','Both completed'])
  return <>
    {votes&&<div className="matchSummary">
      <div><small>{ru?'Близость оценок':'Rating similarity'}</small><b>{similarity===null?'—':similarity+'%'}</b></div>
      <div><small>{ru?'Оценили оба':'Rated by both'}</small><b>{value(rows.length,l)}</b></div>
      <div><small>{ru?'Совпали':'Exact matches'}</small><b>{value(exact,l)}</b></div>
    </div>}
    {votes&&!!rows.length&&<details>
      <summary>{ru?'Как считается близость оценок?':'How is similarity calculated?'}</summary>
      <p>{ru?'За одинаковые оценки тайтл получает 100%. Каждая звезда разницы вычитает 25 процентных пунктов. Берём среднее по всем тайтлам, которые оценили оба.':'Each shared rating starts at 100%. Each star of difference subtracts 25 percentage points. The result is the average across titles rated by both profiles.'}</p>
    </details>}
    {!rows.length?<div className="empty">{votes?ru?'Нет тайтлов, которые оценили оба':'No titles rated by both profiles':ru?'В библиотеках нет общих тайтлов':'No shared titles in these libraries'}</div>:<>
      <div className="choices">
        {filters.map((s,i)=><button key={i} disabled={!totals[i]} aria-pressed={i===filter} onClick={()=>{choose(i);expand(pageSize)}}>
          {s} <span>{value(totals[i],l)}</span>
        </button>)}
      </div>
      <table className="pairs">
        <thead><tr><th scope="col">{ru?'Аниме':'Anime'}</th><th scope="col">{a.login}</th><th scope="col">{b.login}</th></tr></thead>
        <tbody>{visible.slice(0,limit).map(({title,left,right})=><tr key={title.id}>
          <td><a href={'https://anixart-app.com/release/'+title.id} rel="noreferrer" target="_blank">
            <span className="frame"><Picture src={title.image} fallback={<ImageIcon/>}/></span>
            {title[l]}
          </a></td>
          {[left,right].map((n,i)=><td key={i}>{votes?<span>{n} <StarFilledIcon/></span>:labels[n]}</td>)}
        </tr>)}</tbody>
      </table>
      {limit<visible.length&&<button className="subtle more" onClick={()=>expand(n=>n+pageSize)}>{ru?'Ещё':'Load more'} · {value(visible.length-limit,l)}</button>}
    </>}
  </>
}
