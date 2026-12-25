import type {Profile} from './profile'

export const dayMs=86_400_000
export type Cell={time:number,count:number|null}

// Day buckets often arrive just after midnight in the API's time zone.
// Use the supplied day of month to resolve UTC rollovers, including New Year.
export function dayTime(time:number,day:unknown){
  if(!time||typeof day!=='number')return time
  const midnight=Math.floor(time/dayMs)*dayMs
  for(const candidate of [midnight,midnight+dayMs,midnight-dayMs]){
    if(new Date(candidate).getUTCDate()===day)return candidate
  }
  return time
}
export function daily(days:Profile['days']){
  const points=new Map<number,number>()
  for(const d of days)points.set(Math.floor(d.time/dayMs)*dayMs,d.count)
  return points
}
export function period(points:Map<number,number>,length:number):Cell[]{
  if(!points.size)return []
  const last=Math.max(...points.keys())
  const today=Math.floor(Date.now()/dayMs)*dayMs
  return Array.from({length},(_,i)=>{
    const time=last-(length-1-i)*dayMs
    return {time,count:time>today?null:(points.get(time)??0)}
  })
}
export function calendar(points:Map<number,number>,offset=0){
  if(!points.size)return {cells:[],pages:0}
  const week=7*dayMs,perPage=13
  const monday=(time:number)=>time-((new Date(time).getUTCDay()+6)%7)*dayMs
  const first=monday(Math.min(...points.keys())),last=monday(Math.max(...points.keys()))
  const today=Math.floor(Date.now()/dayMs)*dayMs
  const pages=Math.ceil(((last-first)/week+1)/perPage)
  const end=last-offset*week*perPage
  const start=Math.max(first,end-(perPage-1)*week)
  const cells:Cell[]=[]
  for(let time=start;time<end+week;time+=dayMs){
    cells.push({time,count:time>today?null:(points.get(time)??0)})
  }
  return {cells,pages}
}
export function heat(count:number|null){
  return count===null?'unknown':count===0?0:count<=2?1:count<=5?2:count<=9?3:4
}
