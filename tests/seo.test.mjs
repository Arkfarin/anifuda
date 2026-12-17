import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {publicAddress,siteMetadata} from '../build/seo.ts'
import {preview} from '../build/preview.ts'
import {copy} from '../lib/brand.ts'

const template=await readFile(new URL('../index.html',import.meta.url),'utf8')
for(const url of ['https://example.org/','https://example.org/anifuda/']){
  test('static metadata and search files for '+url,()=>{
    const {html,robots,sitemap}=siteMetadata(url.slice(0,-1))
    const page=html(template)
    assert.ok(!page.includes('{{'))
    assert.ok(page.includes('<title>'+copy.ru.title+'</title>'))
    assert.ok(page.includes('<link rel="canonical" href="'+url+'"'))
    assert.ok(page.includes('property="og:url" content="'+url+'"'))
    assert.ok(page.includes('property="og:image" content="'+url+'og.png"'))
    assert.ok(page.includes('name="twitter:image" content="'+url+'og.png"'))
    assert.ok(page.includes('name="twitter:card" content="summary_large_image"'))
    assert.ok(page.includes('name="robots" content="index, follow,'))
    const graph=JSON.parse(page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])['@graph']
    assert.deepEqual(graph.map(n=>n['@type']),['WebSite','WebApplication'])
    assert.ok(graph.every(n=>n.url===url))
    assert.equal(graph[1].isPartOf['@id'],graph[0]['@id'])
    assert.ok(robots.includes('Sitemap: '+url+'sitemap.xml'))
    assert.ok(!robots.includes('profile'))
    assert.ok(sitemap.includes('<loc>'+url+'</loc>'))
    assert.doesNotMatch(sitemap,/<loc>[^<]*\?/)
    assert.ok(!page.includes('1096819'))
  })
}
test('reject invalid, credentialed and parameterized publication addresses',()=>{
  for(const s of ['not a URL','file:///tmp','https://user:pass@example.com','https://example.org/?profile=4'])assert.throws(()=>publicAddress(s))
})
test('automatic social preview is a 1200x630 PNG',()=>{
  const data=preview()
  assert.equal(data.toString('ascii',1,4),'PNG')
  assert.equal(data.readUInt32BE(16),1200)
  assert.equal(data.readUInt32BE(20),630)
})
