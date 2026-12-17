import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Resvg} from '@resvg/resvg-js'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {normalize} from '../lib/api.ts'
import {daily,dayTime,dayMs,period,calendar,heat} from '../lib/activity.ts'
import {collect,summarize,compareVotes,compare} from '../lib/insights.ts'
import {address,defaultProfileId,settings} from '../lib/profile.ts'
import {resolveId,readPin,savePin,pinKey} from '../lib/home.ts'
import {profileQR} from '../lib/qr.ts'
import {Heatmap} from '../app/calendar.tsx'

const make=(id,fields={})=>normalize({id,login:'User'+id,...fields})
const title=(id,score)=>({id:String(id),score})
const release=(id,my_vote=4)=>({id,title_ru:'Title '+id,my_vote})
const page=n=>Array.from({length:25},(_,i)=>release(n*25+i+1,1+i%5))
const response=content=>Response.json({code:0,total_page_count:0,total_count:content.length,content})
const noop=()=>{}
const signal=new AbortController().signal

test('ratings ignore invalid scores and count every star',()=>{
  const ratings=summarize([5,5,3,1,4,2,0,-1,6,1.5,null].map((v,i)=>title(i,v)))
  assert.equal(ratings.average,20/6)
  assert.deepEqual(ratings.bins,[1,1,1,1,2])
  assert.equal(ratings.votes.length,6)
  assert.equal(summarize([]).average,null)
})
test('exact multiples of 25 need a last probe, but no duplicate or empty results in the UI',async t=>{
  const p=make(10),calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    const n=Number(new URL(url).pathname.split('/').pop())
    calls.push(n)
    return response(n<2?page(n):[])
  })
  const rows=await collect(p,6,signal)
  assert.deepEqual(calls,[0,1,2])
  assert.equal(rows.length,50)
  assert.deepEqual(summarize(rows).bins,[10,10,10,10,10])
  assert.deepEqual(await collect(p,6,signal),rows)
  assert.deepEqual(calls,[0,1,2])
})
test('resuming a cancelled collection keeps completed pages and removes duplicate release IDs',async t=>{
  const p=make(10),controller=new AbortController(),calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    const n=Number(new URL(url).pathname.split('/').pop())
    calls.push(n)
    return response(n===0?page(0):[release(25,2),release(26,5)])
  })
  await assert.rejects(collect(p,6,controller.signal,()=>controller.abort()),{name:'AbortError'})
  const titles=await collect(p,6,signal)
  assert.deepEqual(calls,[0,1])
  assert.equal(titles.length,26)
  assert.equal(titles[24].score,2)
})
test('failed pages retry without marking partial ratings as complete',async t=>{
  const p=make(10)
  let attempt=0
  t.mock.method(globalThis,'fetch',async url=>{
    if(new URL(url).pathname.endsWith('/0'))return response(page(0))
    if(!attempt++)return Response.json({code:429},{status:429})
    return response([release(26)])
  })
  await assert.rejects(collect(p,6,signal),{status:429})
  assert.equal((await collect(p,6,signal)).length,26)
})
test('an API repeating a full page cannot cause an infinite loop',async t=>{
  const request=t.mock.method(globalThis,'fetch',async()=>response(page(0)))
  await assert.rejects(collect(make(11),6,signal),{status:502})
  assert.equal(request.mock.callCount(),2)
})
test('comparison distinguishes exact agreement, average distance and missing data',()=>{
  const a=[title(1,5),title(2,3),title(3,2),title(7,0)]
  const b=[title(3,4),title(1,5),title(4,2),title(7,1)]
  const stats=compareVotes(a,b)
  assert.deepEqual(stats.rows.map(r=>r.title.id),['1','3'])
  assert.equal(stats.similarity,75)
  assert.equal(stats.exact,1)
  assert.equal(compareVotes(b,a).similarity,75)
  assert.equal(compareVotes(a,[]).similarity,null)
  assert.equal(compareVotes([title(1,1)],[title(1,5)]).similarity,0)
  assert.equal(compareVotes(a,a).similarity,100)
})
test('all five lists intersect by release ID, including other statuses and later pages',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    const [id,section,n]=new URL(url).pathname.split('/').slice(-3).map(Number)
    calls.push([id,section,n])
    const many=section===3&&id===1
    const content=many?(n===0?page(0):[release(51)]):
      [release(section===3?51:section===2&&id===2?101:100*id+section)]
    return Response.json({code:0,content,total_count:many?26:1,total_page_count:many?1:0})
  })
  const a=make(1),b=make(2)
  const data=await compare(a,b,'lists',signal,noop)
  assert.deepEqual(data.rows.map(r=>[r.title.id,r.left,r.right]),[['51',2,2],['101',0,1]])
  assert.equal(calls.length,11)
  await compare(a,b,'lists',signal,noop)
  assert.equal(calls.length,11)
})
test('same, private and hidden profiles do not trigger comparison requests',async t=>{
  const request=t.mock.method(globalThis,'fetch',async()=>response([]))
  const a=make(1)
  for(const mode of ['votes','lists']){
    await assert.rejects(compare(a,make(1),mode,signal,noop),{status:400})
    for(const prop of ['is_private','is_stats_hidden','is_blocked'])
      await assert.rejects(compare(a,make(2,{[prop]:true}),mode,signal,noop),{status:403})
  }
  assert.equal(request.mock.callCount(),0)
})
test('watch buckets honor the API day across UTC, month and leap-year boundaries',()=>{
  const time=Date.UTC(2025,11,31,21,5)
  assert.equal(dayTime(time,1),Date.UTC(2026,0,1))
  assert.equal(dayTime(Date.UTC(2024,2,1,1),29),Date.UTC(2024,1,29))
  assert.equal(dayTime(time,undefined),time)
  const d=make(1,{watch_dynamics:[{timestamp:time/1000,day:1,count:2},{timestamp:time+2*dayMs,day:3,count:0}]})
  const points=daily(d.days)
  assert.deepEqual(period(points,3).map(x=>x.count),[2,null,0])
  const {cells}=calendar(points)
  assert.equal(cells.length,7)
  assert.equal(new Date(cells[0].time).getUTCDay(),1)
  assert.equal(cells[3].count,2)
  assert.deepEqual([null,0,1,2,3,5,6,9,10].map(heat),['unknown',0,1,1,2,2,3,3,4])
  for(const l of ['ru','en']){
    const html=renderToStaticMarkup(createElement(Heatmap,{points,l}))
    assert.ok(html.includes(l==='ru'?'0 эпизодов':'0 episodes'))
    assert.ok(html.includes(l==='ru'?'нет данных':'no data'))
  }
})
test('calendar pages cover sparse long time ranges without overlapping weeks',()=>{
  const start=Date.UTC(2026,0,5)
  const points=new Map([[start,1],[start+13*7*dayMs,2]])
  const latest=calendar(points),first=calendar(points,1)
  assert.equal(latest.pages,2)
  assert.equal(latest.cells.length,91)
  assert.equal(first.cells.length,7)
  assert.equal(first.cells.at(-1).time+dayMs,latest.cells[0].time)
  assert.equal(calendar(new Map()).pages,0)
})
test('pinned ID is local, explicit IDs take priority and embeds ignore it',t=>{
  const db=new Map()
  t.after(()=>{delete globalThis.window})
  globalThis.window={localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}}
  assert.equal(savePin('00031'),true)
  assert.deepEqual([...db],[[pinKey,'31']])
  assert.equal(resolveId(null,readPin(),false),'31')
  assert.equal(resolveId('42',readPin(),false),'42')
  assert.equal(resolveId('',readPin(),false),'')
  assert.equal(resolveId(null,readPin(),true),defaultProfileId)
  assert.equal(savePin('foo31'),false)
  assert.equal(savePin('42'),true)
  assert.equal(readPin(),'42')
  assert.equal(savePin(''),true)
  assert.equal(db.size,0)
  assert.equal(resolveId(null,readPin(),false),defaultProfileId)
  Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})
  assert.equal(readPin(),'')
  assert.equal(savePin('31'),false)
})
test('profile QR is a self-contained square with a four-module white margin',()=>{
  const url=address('https://example.org/sub/?view=compact#old','1932711',settings(new URLSearchParams('lang=en&theme=light')),'full')
  const {svg,side}=profileQR(url)
  const png=new Resvg(svg).render()
  assert.equal(png.width,side)
  assert.equal(png.height,side)
  assert.ok(!svg.includes('href='))
  assert.match(svg,/M64,64h16/)
  assert.notEqual(svg,profileQR(url.replace('1932711','1096819')).svg)
})
const logo=readFileSync(new URL('../public/favicon.svg',import.meta.url),'utf8')
const signature={login:'A<&>B',id:'1234567',light:false,accent:'ff5833',logo}
const shareURL='https://example.org/profile-card/?profile='+signature.id
test('QR export includes the signature, protects the quiet zone and escapes profile text',()=>{
  const {svg,side,height}=profileQR(shareURL,signature)
  const image=new Resvg(svg).render()
  assert.equal(image.width,side)
  assert.equal(image.height,height)
  assert.equal(height,Math.round(side*394/320))
  assert.match(svg,/A&lt;&amp;&gt;B/)
  assert.match(svg,/ID 1234567/)
  assert.doesNotMatch(svg,/href=|<image/)
  const pixels=image.pixels
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    if(Math.min(x,y,side-1-x,side-1-y)<64&&pixels[(y*side+x)*4]!==255)
      assert.fail('Non-white pixel in the quiet zone at '+x+','+y)
  }
})
test('QR logo moves out of dense codes, honours branding and stays visible on white',()=>{
  const short=profileQR(shareURL,{...signature,accent:'ffffff'}).svg
  const dense=profileQR(shareURL+'&theme=light&lang=en&accent=000000&animated=false',signature).svg
  const plain=profileQR(shareURL,{...signature,logo:undefined,login:'Я'.repeat(45)}).svg
  assert.match(short,/<svg x="[^"]+" y="[^"]+"[^>]*><path fill="(?!#fff)/)
  assert.ok(short.indexOf('<svg x=')<short.indexOf('<g transform='))
  assert.ok(dense.indexOf('<svg x=')>dense.indexOf('<g transform='))
  assert.doesNotMatch(plain,/<svg x=|<tspan/)
  assert.match(plain,/Я…/)
})
