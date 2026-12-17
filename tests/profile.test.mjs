import assert from 'node:assert/strict'
import test from 'node:test'
import {address,settings,parseQuery,shortDate,duration,allCount} from '../lib/profile.ts'
import {normalize,lookup,listing} from '../lib/api.ts'
import {render} from '../lib/card.ts'
import {defaultProfileId} from '../lib/profile.ts'
import {getCover,asset} from '../lib/api.ts'
const defaults=settings(new URLSearchParams())
const raw={id:31,login:'Foobar',register_date:1635843210,watched_time:1600,watched_episode_count:42,friend_count:33,history:[{id:94,title_ru:'Sample'}],plan_count:5,watch_dynamics:[{timestamp:1642114200,count:5}],tg_page:'@anime'}
test('ID, username and link',()=>{
  assert.equal(parseQuery('00023'),'23')
  assert.equal(parseQuery('https://anixart-app.com/profile/31?foo=x'),'31')
  assert.equal(parseQuery('@name'),'name')
  assert.equal(parseQuery('https://example.org/profile/31'),'')
  assert.equal(parseQuery('0'),'')
})
test('language and options',()=>{
  assert.equal(defaults.lang,'ru')
  assert.equal(settings(new URLSearchParams('lang=auto'),'en-US').lang,'en')
  assert.equal(settings(new URLSearchParams('accent=bad&theme=blue')).accent,'ff5833')
  assert.equal(address('https://example.org/anifuda/?x=1#top','31',{...defaults,lang:'en'},'compact'),'https://example.org/anifuda/?profile=31&lang=en&view=compact')
  assert.equal(shortDate(Date.UTC(2021,4,1),'ru',true),'мая 2021')
  assert.equal(duration(123408,'ru'),'85 д 16 ч')
  assert.equal(defaultProfileId,'1096819')
  assert.equal(allCount(normalize({...raw,watching_count:388,plan_count:3318,completed_count:1271,hold_on_count:268,dropped_count:0,is_counts_hidden:true})),5245)
})
test('hidden fields never included in API result',()=>{
  const closed=normalize({...raw,is_private:true,token:'secret'})
  assert.equal(closed.time,null)
  assert.equal(closed.history.length,0)
  assert.equal(closed.social.length,0)
  assert.equal(closed.friends,null)
  assert.equal(closed.counts[1],null)
  assert.ok(!JSON.stringify(closed).includes('secret'))
  const hidden=normalize({...raw,is_stats_hidden:true,is_social_hidden:true})
  assert.equal(hidden.days.length,0)
  assert.equal(hidden.episodes,null)
  assert.equal(hidden.social.length,0)
  const partial=normalize({...raw,is_counts_hidden:true})
  assert.equal(partial.friends,null)
  assert.equal(partial.counts[1],5)
  assert.equal(partial.history.length,1)
  assert.equal(hidden.counts[1],null)
  assert.throws(()=>normalize({...raw,is_deleted:true}),{status:410})
})
test('public count and dates',()=>{
 const p=normalize(raw)
 assert.equal(p.history[0].ru,'Sample')
 assert.equal(p.days[0].time,1642114200000)
 assert.equal(p.friends,33)
 assert.equal(p.social[0].url,'https://t.me/anime')
})
test('SVG escapes input and uses no external images',()=>{
 const svg=render({...normalize(raw),login:'<svg>&'},defaults)
 assert.ok(svg.includes('&lt;svg&gt;&amp;'))
 assert.ok(!svg.includes('href="http'))
 assert.ok(!render(normalize({...raw,is_private:true}),defaults).includes('Foobar · 42'))
})
test('nickname and list lookup, using fixture responses',async t=>{
 const calls=[]
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   calls.push([url,options])
   if(url.includes('/search/'))return Response.json({code:0,content:[{id:31,login:'Foobar'}]})
   if(url.includes('/list/'))return Response.json({code:0,content:raw.history,total_page_count:3,total_count:61})
   return Response.json({code:0,profile:raw})
 })
 assert.equal((await lookup('foobar')).profile.id,'31')
 assert.deepEqual(JSON.parse(calls[0][1].body),{query:'foobar',page:0,searchBy:0})
 assert.equal(calls[0][1].method,'POST')
 assert.ok(calls[0][1].signal)
 assert.match(calls[1][0],/\/profile\/31$/)
 assert.equal((await lookup('foo')).choices.length,1)
 const list=await listing(normalize(raw),3,1)
 assert.equal(list.pages,3)
 assert.ok(calls.at(-1)[0].endsWith('/profile/list/all/31/3/1?sort=1'))
 assert.equal(list.titles[0].id,'94')
})
test('private lists stop at privacy check',async t=>{
 const request=t.mock.method(globalThis,'fetch',async()=>Response.json({code:0,profile:{...raw,is_private:true}}))
 await assert.rejects(listing(normalize({...raw,is_private:true}),2,0),{status:403})
 assert.equal(request.mock.callCount(),0)
 await assert.rejects(listing(normalize(raw),0,0),{status:400})
 assert.equal(request.mock.callCount(),0)
})
test('votes use the SDK, keep the profile vote and load the right page',async t=>{
 const calls=[]
 t.mock.method(globalThis,'fetch',async url=>{
   calls.push(url)
   if(url.includes('/vote/'))return Response.json({code:0,total_count:1,total_page_count:2,content:[{...raw.history[0],my_vote:4,your_vote:0,poster:'https://s.anixmirai.com/posters/1.jpg'}]})
   return Response.json({code:0,profile:raw})
 })
 const list=await listing(normalize({...raw,is_counts_hidden:true}),6,1)
 assert.deepEqual(calls.map(v=>new URL(v).pathname),['/profile/vote/release/voted/31/1'])
 assert.equal(new URL(calls[0]).searchParams.get('sort'),'1')
 assert.equal(list.titles[0].score,4)
 assert.ok(list.titles[0].image.endsWith('1.jpg'))
})
test('SDK errors respect privacy and rate limits without retries',async t=>{
 for(const [code,http,status] of [[2,200,404],[401,200,403],[403,200,403],[0,429,429],[0,404,404],[0,403,403]]) {
   const fn=t.mock.method(globalThis,'fetch',async()=>Response.json({code},{status:http}))
   await assert.rejects(lookup('31'),{status})
   assert.equal(fn.mock.callCount(),1)
   fn.mock.restore()
 }
})
test('flat SVG and explicit display options',()=>{
 const svg=render(normalize(raw),{...defaults,transparent:true,branding:false,accent:'126fed'})
 assert.ok(!/\s(?:rx|ry)=|<circle|Gradient|<filter/.test(svg))
 assert.ok(svg.includes('fill="none"'))
 assert.ok(svg.includes('#126fed'))
 assert.ok(!svg.includes('>AniFuda</text>'))

})
test('hidden profiles provide no graph values in embeds',()=>{
 const hidden=render({...normalize(raw),hideStats:true},defaults)
 assert.ok(hidden.includes('Статистика скрыта'))
 assert.ok(!hidden.includes('#'+defaults.accent))
})
test('public profile fields, selected badge takes precedence over showcase',()=>{
  const img='https://s3.anixmirai.com/badges/a.png'
  const p=normalize({...raw,badge:{name:'abc',image_medium_url:img},rating_score:0,is_online:true,status:'about me',badges_preview:[{name:'other',image_url:img}]})
  assert.equal(p.score,0)
  assert.equal(p.description,'about me')
  assert.equal(p.badge.image,img)
  assert.equal(p.badge.name,'abc')
  assert.equal('online' in p,false)
  assert.equal('community' in p,false)
  assert.equal(normalize({...raw,rating_score:-2}).score,-2)
  assert.equal(normalize({...raw,badges_preview:[{image_url:img}]}).badge,null)
  assert.equal(normalize({...raw,badges_preview:[{image_url:img,is_selected:true}]}).badge.image,img)
})
test('profile media rejects unsafe or invalid URLs',()=>{
  for(const u of ['javascript:alert(0)','data:text/html,1','https://user@host.org','http://test.org'])assert.equal(asset(u),'')
})
test('cover from the public blog or its linked channel',async t=>{
  const avatar='https://s.anixmirai.com/avatar.jpg',cover='https://s3.anixmirai.com/channels/covers/1.jpg'
  const profile=normalize({...raw,avatar})
  const calls=[]
  const replies=[{channel:{id:604,cover}},{channel:{id:604}},{channel:{id:604,blog_profile_id:31,cover}},{channel_id:604},{channel:{id:604,cover}}]
  t.mock.method(globalThis,'fetch',async url=>{calls.push(new URL(url).pathname);return Response.json({code:0,...replies.shift()})})
  for(let i=0;i<3;i++)assert.equal(await getCover(profile),cover)
  assert.deepEqual(calls,['/channel/blog/31','/channel/blog/31','/channel/604','/channel/blog/31','/channel/604'])
})
test('no leak across profiles or private channels, missing media uses theme',async t=>{
  const theme='https://s.anixmirai.com/themes/bg.jpg'
  const replies=[{blog_profile_id:52},{is_blocked:true},{is_deleted:true}]
  const f=t.mock.method(globalThis,'fetch',async()=>Response.json({code:0,channel:{id:1,cover:theme,...replies.shift()}}))
  assert.equal(await getCover(normalize({...raw,is_private:true})), '')
  assert.equal(f.mock.callCount(),0)
  for(let i=0;i<3;i++)assert.equal(await getCover(normalize(raw)),'')
  f.mock.restore()
  t.mock.method(globalThis,'fetch',async()=>Response.json({code:2}))
  assert.equal(await getCover(normalize({...raw,theme_enabled:true,theme_background_url:theme})),theme)
})
test('votes allow loading page 2 when API reports zero pages and only a running total',async t=>{
  t.mock.method(globalThis,'fetch',async url=>{
    const pg=Number(new URL(url).pathname.split('/').pop())
    return Response.json({code:0,total_page_count:0,total_count:pg===0?25:26,content:Array.from({length:pg===0?25:1},(_,i)=>({id:i+1+pg*25,title_ru:'Title '+i,my_vote:5}))})
  })
  const first=await listing(normalize(raw),6,0)
  assert.equal(first.pages,2)
  assert.equal(first.total,null)
  const next=await listing(normalize(raw),6,1)
  assert.equal(next.pages,2)
  assert.equal(next.titles[0].id,'26')
  assert.equal(next.total,26)
})
test('CDN image routing preserves the original file path',async()=>{
  const {imageSource}=await import('../lib/media.ts')
  assert.equal(imageSource('https://s.anixmirai.com/posters/a.jpg'),'https://mirror-s.anixmirai.com/posters/a.jpg')
  assert.equal(imageSource('https://s3.anixmirai.com/channels/a.jpg'),'https://mirror-s3.anixmirai.com/channels/a.jpg')
  assert.equal(imageSource('https://example.com/avatar.jpg'),'https://example.com/avatar.jpg')
})
