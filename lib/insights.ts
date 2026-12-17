import {listing,Problem} from './api'
import {order} from './profile'
import type {Profile,Title} from './profile'

export type Rated=Title & {score:number}
export type Entry={title:Title,section:number}
export type Pair={title:Title,left:number,right:number}
export type Mode='votes'|'lists'
type Progress=(items:ReadonlyMap<string,Title>)=>void
type Section={items:Map<string,Title>,next:number,done:boolean}

// Results live only as long as the open profile. Resume from the last
// successful page when a tab was closed or a request failed.
const sections=new WeakMap<Profile,Map<number,Section>>()
export async function collect(p:Profile,section:number,signal:AbortSignal,report?:Progress){
  if(p.private||p.hideStats)throw new Problem(403)
  signal.throwIfAborted()
  const lists=sections.get(p)??new Map<number,Section>()
  sections.set(p,lists)
  const state=lists.get(section)??{items:new Map<string,Title>(),next:0,done:false}
  lists.set(section,state)
  if(state.next)report?.(state.items)
  while(!state.done){
    signal.throwIfAborted()
    const index=state.next
    const {titles,pages}=await listing(p,section,index,signal)
    signal.throwIfAborted()
    if(index!==state.next)continue
    const previous=state.items.size
    for(const title of titles)state.items.set(title.id,title)
    // Some endpoints return the same page for every out-of-range index.
    // Do not present a truncated result as a complete comparison.
    if(index+1<pages&&previous===state.items.size)throw new Problem(502)
    state.next=index+1
    state.done=state.next>=pages
    report?.(state.items)
  }
  return Array.from(state.items.values())
}

export function rated(t:Title):t is Rated {
  return t.score!==null&&Number.isInteger(t.score)&&t.score>=1&&t.score<=5
}
export function summarize(titles:Title[]){
  const votes=titles.filter(rated)
  const bins=[0,0,0,0,0]
  let total=0
  for(const {score} of votes){bins[score-1]++;total+=score}
  return {votes,bins,average:votes.length?total/votes.length:null}
}
async function library(p:Profile,signal:AbortSignal,progress:(n:number)=>void){
  const byId=new Map<string,Entry>()
  for(const index of order){
    if(p.counts[index]===0)continue
    const titles=await collect(p,index+1,signal,items=>progress(byId.size+items.size))
    for(const title of titles)if(!byId.has(title.id))byId.set(title.id,{title,section:index})
  }
  return byId
}
export function compareVotes(left:Title[],right:Title[]){
  const scores=new Map(right.filter(rated).map(t=>[t.id,t.score]))
  const rows:Pair[]=[]
  let difference=0,exact=0
  for(const title of left.filter(rated)){
    const other=scores.get(title.id)
    if(other===undefined)continue
    rows.push({title,left:title.score,right:other})
    if(title.score===other)exact++
    difference+=Math.abs(title.score-other)
  }
  const similarity=rows.length?Math.round(100*(1-difference/(4*rows.length))):null
  return {rows,similarity,exact}
}
export async function compare(a:Profile,b:Profile,mode:Mode,signal:AbortSignal,progress:(n:number)=>void){
  if(a.id===b.id)throw new Problem(400)
  if(a.private||b.private||a.hideStats||b.hideStats)throw new Problem(403)
  const counts=[0,0]
  function track(i:number,n:number){
    counts[i]=n
    progress(counts[0]+counts[1])
  }
  // At most one outstanding page per profile.
  if(mode==='votes'){
    const [left,right]=await Promise.all([a,b].map((p,i)=>collect(p,6,signal,items=>track(i,items.size))))
    return compareVotes(left,right)
  }
  const [left,right]=await Promise.all([a,b].map((p,i)=>library(p,signal,n=>track(i,n))))
  const rows:Pair[]=[]
  for(const [id,item] of left){
    const other=right.get(id)
    if(other)rows.push({title:item.title,left:item.section,right:other.section})
  }
  return {rows,similarity:null,exact:0}
}
