import test from 'node:test'
import assert from 'node:assert/strict'
import {address,settings} from '../lib/profile.ts'
import {iframeCode,shareTargets} from '../lib/share.ts'

const origin='https://arkfarin.github.io/anifuda/?profile=31&old=1#content'
const opts=settings(new URLSearchParams('lang=en&theme=light&accent=123abc'))
const profile=address(origin,'1096819',opts,'full')
test('sharing destinations keep the profile link intact and encode the complete title',()=>{
  const title='Мой ник + ? & # · AniFuda'
  const links=shareTargets(profile,title)
  const destinations={
    WhatsApp:['wa.me','text'],Telegram:['t.me','url'],VK:['vk.com','url'],
    Facebook:['www.facebook.com','u'],X:['twitter.com','url']
  }
  assert.deepEqual(links.map(l=>l.name),Object.keys(destinations))
  for(const {name,href} of links){
    const url=new URL(href),[host,key]=destinations[name]
    assert.equal(url.protocol,'https:')
    assert.equal(url.hostname,host)
    assert.equal(url.hash,'')
    assert.equal(url.searchParams.get(key),name==='WhatsApp'?title+'\n'+profile:profile)
    if(name==='VK')assert.equal(url.searchParams.get('title'),title)
    if(name==='Telegram'||name==='X')assert.equal(url.searchParams.get('text'),title)
  }
  assert.equal(profile,'https://arkfarin.github.io/anifuda/?profile=1096819&lang=en&theme=light&accent=123abc')
})
test('embed code always uses the compact preview and the Pages path',()=>{
  const iframe=iframeCode(origin,'1932711',opts)
  assert.match(iframe,/^<iframe [^>]+><\/iframe>$/)
  assert.match(iframe,/height="224"/)
  const src=iframe.match(/src="([^"]+)"/)[1]
  assert.ok(!src.match(/&(?!amp;)/))
  const url=new URL(src.replaceAll('&amp;','&'))
  assert.equal(url.pathname,'/anifuda/')
  assert.equal(url.searchParams.get('profile'),'1932711')
  assert.equal(url.searchParams.get('view'),'compact')
  assert.equal(url.searchParams.has('old'),false)
  assert.equal(url.searchParams.has('transparent'),false)
  assert.equal(url.searchParams.has('branding'),false)
  assert.equal(settings(new URLSearchParams('view=minimal')).view,'compact')
})
test('the project, embeds, source link and saved card use the same name',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {render}=await import('../lib/card.ts')
  const {normalize}=await import('../lib/api.ts')
  const {brand,slug,sourceUrl}=await import('../lib/brand.ts')
  const fromRoot=name=>readFile(new URL('../'+name,import.meta.url),'utf8')
  assert.equal(brand,'AniFuda')
  assert.equal(JSON.parse(await fromRoot('package.json')).name,slug)
  assert.equal(JSON.parse(await fromRoot('package-lock.json')).packages[''].name,slug)
  const {siteMetadata}=await import('../build/seo.ts')
  assert.ok(siteMetadata('https://example.org').html(await fromRoot('index.html')).includes('<title>'+brand+' — '))
  assert.equal(sourceUrl,'https://github.com/arkfarin/'+slug)
  assert.ok(iframeCode(origin,'1932711',opts).includes('title="'+brand+'"'))
  const card=render(normalize({login:'Arkfarin',id:1932711}),opts)
  assert.ok(card.includes('<title>Arkfarin · '+brand+'</title>'))
  assert.ok(card.includes('>'+brand+'</text>'))
})
