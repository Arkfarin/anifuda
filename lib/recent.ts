import {BookmarkSortType, BookmarkType} from 'anixapi'
import {listing} from './api'
import type {Language,Profile,Title} from './profile'

const minute=60_000,hour=60*minute,day=24*hour
export const freshWindow=5*minute
const relative={
  ru:new Intl.RelativeTimeFormat('ru',{numeric:'always'}),
  en:new Intl.RelativeTimeFormat('en',{numeric:'always'})
}
export type WatchLabel={
  status:'completed'|'recent'|'elapsed'|'old'
  text:string
  episode?:string
  nextAt:number
}

function episodeText(name:string,lang:Language){
  const match=name.match(/^(?:серия |episode )?(\d+(?:[.,]\d+)?)(?: серия)?$/i)
  if(!match)return name
  return (lang==='ru'?'Серия ':'Episode ')+match[1]
}

// Keep the same UTC time on the anniversary, clamping Jan 31 to Feb 28/29.
function monthAfter(start:number){
  const date=new Date(start)
  const d=date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth()+2,0)
  date.setUTCDate(Math.min(d,date.getUTCDate()))
  return date.getTime()
}

export function watchLabel(t:Title,finished:ReadonlySet<string>,now:number,l:Language='ru'):WatchLabel|null{
  const ru=l==='ru'
  if(t.completed===true||(t.completed===null&&finished.has(t.id)))
    return {status:'completed',text:ru?'ДОСМОТРЕЛ':'COMPLETED',nextAt:Infinity}
  const start=t.lastViewedAt,age=now-start
  if(!Number.isFinite(start)||start<=0||age<0)return null
  const detail=t.lastEpisode?{episode:episodeText(t.lastEpisode,l)}:{}
  if(age<freshWindow)
    return {status:'recent',text:ru?'СОВСЕМ НЕДАВНО':'JUST WATCHED',nextAt:start+freshWindow,...detail}
  const end=monthAfter(start)
  if(now>end)return {status:'old',text:ru?'Давно':'A long time ago',nextAt:Infinity,...detail}
  const step=age<hour?minute:age<day?hour:day
  const unit=step===minute?'minute':step===hour?'hour':'day'
  const n=Math.floor(age/step)
  return {status:'elapsed',text:relative[l].format(-n,unit),nextAt:Math.min(start+(n+1)*step,end+1),...detail}
}

const completed=BookmarkType.Completed
const cache=new WeakMap<Profile,ReadonlySet<string>>()
const yearOf=(t:Title)=>/^\d{4}$/.test(t.year)?Number(t.year):null

// In anonymous history, profile_list_status is often null. Match the owner's
// public lists by release ID, never by title, episode number or air date.
export async function resolveCompletions(p:Profile,signal:AbortSignal,update:(ids:ReadonlySet<string>)=>void){
  if(p.private||p.hideStats||p.counts[completed-1]===0)return
  const saved=cache.get(p)
  if(saved){update(saved);return}
  const pending=new Map(p.history.slice(0,6).filter(t=>t.completed===null).map(t=>[t.id,yearOf(t)]))
  if(!pending.size)return
  const matches=new Set<string>()
  async function read(section:BookmarkType,page=0,sort=BookmarkSortType.NewToOldAddTime){
    signal.throwIfAborted()
    const result=await listing(p,section,page,signal,sort)
    signal.throwIfAborted()
    const before=matches.size
    for(const t of result.titles){
      if(pending.delete(t.id)&&section===completed)matches.add(t.id)
    }
    if(before!==matches.size)update(new Set(matches))
    return result
  }

  // Most new completions are already on the first page, so show them immediately.
  const first=await read(completed)
  if(first.pages<=3){
    for(let i=1;i<first.pages&&pending.size;i++)await read(completed,i)
  }else{
    // Rule out titles in other lists before looking for older rewatches.
    for(const section of [BookmarkType.Watching,BookmarkType.HoldOn,BookmarkType.Dropped,BookmarkType.InPlans]){
      if(!pending.size)break
      if(p.counts[section-1])await read(section)
    }
    // Search only year ranges that could contain a remaining release. Equal
    // years can span several pages, so include both edges of a matching range.
    const ranges=[[0,first.pages-1]]
    while(pending.size&&ranges.length){
      const [lo,hi]=ranges.pop()!
      const mid=lo===0?0:Math.floor((lo+hi)/2)
      const {titles}=await read(completed,mid,BookmarkSortType.NewToOldYear)
      const newest=titles.length?yearOf(titles[0]):null
      const oldest=titles.length?yearOf(titles[titles.length-1]):null
      const years=Array.from(pending.values())
      if(mid<hi&&years.some(y=>y===null||oldest===null||y<=oldest))ranges.push([mid+1,hi])
      if(lo<mid&&years.some(y=>y===null||newest===null||y>=newest))ranges.push([lo,mid-1])
    }
  }
  if(!signal.aborted)cache.set(p,matches)
}
