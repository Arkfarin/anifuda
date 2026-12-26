import assert from 'node:assert/strict'
import test from 'node:test'
import {normalize,listing} from '../lib/api.ts'
import {resolveCompletions,watchLabel} from '../lib/recent.ts'
import {BookmarkType} from 'anixapi'

const time=1797446034000, none=new Set()
const release=(id,fields={})=>({id,title_ru:'Тайтл '+id,year:2025,...fields})
const profile=(history,fields={})=>normalize({id:1932711,login:'Arkfarin',history,...fields})
const resolve=async p=>{
  let result=none
  await resolveCompletions(p,new AbortController().signal,found=>{result=found})
  return result
}
const page=(items,total=items.length)=>Response.json({code:0,content:items,total_count:total,total_page_count:Math.max(0,Math.ceil(total/25)-1)})

test('history accepts seconds and milliseconds and uses one five-minute recent label',() => {
  for(const stamp of [time/1000,time,String(time/1000)]){
    const t=profile([release(1,{last_view_timestamp:stamp})]).history[0]
    assert.equal(t.lastViewedAt,time)
    assert.equal(watchLabel(t,none,time-1),null)
    assert.deepEqual(watchLabel(t,none,time),{ status: 'recent',text: 'СОВСЕМ НЕДАВНО',nextAt: time+5*60000 })
    assert.equal(watchLabel(t,none,time+5*60000).text,'5 минут назад')
    assert.equal(watchLabel(t,none,time+4*60000,'en').text,'VERY RECENTLY')
  }
})
test('history preserves your_vote from both flat and nested release records',()=>{
  const p=profile([
    release(1,{your_vote:4}),
    {release:release(2,{your_vote:5}),your_vote:null}
  ])
  assert.deepEqual(p.history.map(t=>t.score),[4,5])
})
test('only the last view counts, not votes, broadcast status or episode numbers',()=>{
  for(const stamp of [null,undefined,0,-2,{},'bad']){
    const t=profile([release(1,{last_view_timestamp:stamp,voted_at:time,last_update_date:time,status_id:3,status:{name:'Вышел'},is_viewed:true,episodes_released:12,episodes_total:12,last_view_episode:{position:12}})]).history[0]
    assert.equal(watchLabel(t,none,time),null)
  }
})
test('explicit personal list takes priority, including completed and fresh at once',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected request')})
  const p=profile([3,'3',1,2,4,5].map((s,i)=>release(i+1,{profile_list_status:s,last_view_timestamp:time})))
  assert.deepEqual(p.history.map(t => watchLabel(t,none,time).status),['completed','completed','recent','recent','recent','recent'])
  assert.equal(watchLabel(p.history[0],none,time+25*60000).status,'completed')
  assert.equal(watchLabel(p.history[2],new Set(['3']),time+25*60000).text,'25 минут назад')
  await resolve(p)
  assert.equal(fetch.mock.callCount(),0)
})
test('missing history status is resolved by ID, not name, across all pages and reused within one profile',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    const u=new URL(url)
    calls.push(u.pathname)
    assert.equal(u.searchParams.get('sort'),'1')
    return u.pathname.endsWith('/0')?page([release(2,{title_ru:'Тайтл 1'})],26):page([release(1,{title_ru:'A different spelling'})],26)
  })
  const p=profile([release(1,{profile_list_status:null,last_view_timestamp:time}),release(3)],{completed_count:26})
  const finished=await resolve(p)
  assert.deepEqual([...finished],['1'])
  assert.equal(watchLabel(p.history[0],finished,time).status,'completed')
  assert.equal(watchLabel(p.history[1],finished,time),null)
  assert.deepEqual(await resolve(p),finished)
  assert.equal((await listing(p,BookmarkType.Completed,0)).pages,2)
  assert.deepEqual(calls,['/profile/list/all/1932711/3/0','/profile/list/all/1932711/3/1'])
})
test('completed rewatches can be found deep in a long list without fetching the whole library',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    const u=new URL(url),index=Number(u.pathname.split('/').pop())
    calls.push(index)
    if(u.searchParams.get('sort')==='1')return page([release(19)],2500)
    assert.equal(u.searchParams.get('sort'),'3')
    return page([release(index===62?1:1000+index,{year:2026-index})],2500)
  })
  const found=await resolve(profile([release(1,{year:1964})],{completed_count:2500}))
  assert.equal(found.has('1'),true)
  assert.ok(calls.length<12)
})
test('stop as soon as all remaining IDs are confirmed in another list',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async url=>url.includes('/1932711/3/')?page([release(1)],500):page([release(2)]))
  const found=await resolve(profile([release(1),release(2)],{completed_count:500,watching_count:55}))
  assert.deepEqual([...found],['1'])
  assert.equal(fetch.mock.callCount(),2)
})
test('no secondary requests for hidden, empty or already aborted histories',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>page([]))
  for(const flags of [{is_private:true},{is_stats_hidden:true},{completed_count:0}]){
    await resolve(profile([release(1)],flags))
  }
  await resolve(profile([]))
  await assert.rejects(resolveCompletions(profile([release(1)]),AbortSignal.abort(),()=>{}),{name:'AbortError'})
  assert.equal(fetch.mock.callCount(),0)
})
test('a failed check never invents completion or erases the time label',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('',{status:403}))
  const p=profile([release(1,{last_view_timestamp:time})])
  await assert.rejects(resolve(p),{status:403})
  assert.equal(watchLabel(p.history[0],none,time).status,'recent')
})

test('elapsed labels use the correct Russian case, full units and English equivalents',()=>{
  const t=profile([release(1,{last_view_timestamp:time})]).history[0]
  const label=(minutes,l)=>watchLabel(t,none,time+minutes*60000,l)
  for(const [minutes,text] of [
    [11,'11 минут'],[21,'21 минуту'],[22,'22 минуты'],[59,'59 минут'],
    [60,'1 час'],[119,'1 час'],[120,'2 часа'],[660,'11 часов'],[1260,'21 час'],[1439,'23 часа'],
    [1440,'1 день'],[4320,'3 дня'],[7200,'5 дней'],[15840,'11 дней'],[30240,'21 день'],[31680,'22 дня']
  ])assert.equal(label(minutes).text,text+' назад')
  assert.equal(label(60,'en').text,'1 hour ago')
  assert.equal(label(1440*3,'en').text,'3 days ago')
  assert.equal(label(59).nextAt,time+3600000)
  assert.equal(label(1439).nextAt,time+86400000)
  assert.equal(label(1440*2+37).nextAt,time+3*86400000)
  assert.equal(watchLabel(t,new Set(['1']),time+40*86400000).status,'completed')
})
test('long-inactive watches keep a relative timestamp instead of switching to an old label',() => {
  const t={ lastViewedAt: time,completed: false }
  assert.deepEqual(watchLabel(t,none,time+40*86400000),{
    status: 'elapsed',text: '40 дней назад',nextAt: time+41*86400000
  })
  assert.equal(watchLabel(t,none,time+40*86400000,'en').text,'40 days ago')
})

test('recent and elapsed labels show the last viewed episode, independent of episode totals',() => {
  const t=profile([release(1,{last_view_timestamp:time,last_view_episode:{name:'6 серия',position:6},episodes_released:11,episodes_total:12})]).history[0]
  for(const age of [0,5*60000,3600000,3*86400000,40*86400000]) {
    assert.equal(watchLabel(t,none,time+age).episode,'Серия 6')
    assert.equal(watchLabel(t,none,time+age,'en').episode,'Episode 6')
  }
  assert.equal(watchLabel(t,none,time).text,'СОВСЕМ НЕДАВНО')
  assert.equal(watchLabel(t,none,time,'en').text,'VERY RECENTLY')
  assert.equal(watchLabel(t,none,time+40*86400000).text,'40 дней назад')
})
test('explicit and resolved completions both remove the episode line',()=>{
  const t=profile([release(1,{last_view_timestamp:time,last_view_episode:{name:'9 серия',position:9}})]).history[0]
  assert.equal(watchLabel(t,none,time).episode,'Серия 9')
  for(const label of [watchLabel(t,new Set(['1']),time),watchLabel({ ...t,completed: true },none,time+5*60000)]) {
    assert.equal(label.text,'ДОСМОТРЕЛ')
    assert.equal(label.episode,undefined)
  }
})
test('online and episode views use the same five-minute threshold',() => {
  for(const fields of [
    {category:{id:2},last_view_episode:{name:'1 серия',position:1}},
    {category:{name:'Фильм'},last_view_episode:{position:1}},
    {last_view_episode:{name:'Смотреть онлайн',position:0}},
    {last_view_episode:{name:' СМОТРЕТЬ  онлайн ',position:1}},
    {last_view_episode:{name:'Watch online',position:1}},
    {last_view_episode:{position:0}}, {last_view_episode:null}, {episodes_total:12,episodes_released:7}
  ]){
    const t=profile([release(1,{last_view_timestamp:time,...fields})]).history[0]
    assert.equal(watchLabel(t,none,time+5*60000).status,'elapsed')
    assert.equal(watchLabel(t,none,time,'en').episode,undefined)
  }
  const online=profile([release(1,{ last_view_timestamp: time,last_view_episode: { name: 'Смотреть онлайн' } })],{is_online:false}).history[0]
  assert.equal(watchLabel(online,none,time+4*60000).text,'СОВСЕМ НЕДАВНО')
  assert.equal(watchLabel(online,none,time+5*60000).text,'5 минут назад')
})
test('episode names take precedence, including specials, with a one-based position as fallback',()=>{
  for(const [episode,expected] of [
    [{position:11},'Серия 11'],[{name:'12.5 серия',position:13},'Серия 12.5'],
    [{name:'Спецвыпуск',position:4},'Спецвыпуск'],[{name:'Серия 0',position:1},'Серия 0']
  ]){
    const t=profile([{release:release(1),last_view_timestamp:time,last_view_episode:episode}]).history[0]
    assert.equal(watchLabel(t,none,time).episode,expected)
  }
})
