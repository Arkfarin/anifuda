import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalize} from '../lib/api.ts'
import {imageSource} from '../lib/media.ts'

const badge=fields=>normalize({id:7,login:'Fixture',...fields}).badge
const preview='https://example.org/preview.png?v=2'
const image='https://example.org/large.webp'
const data='https://example.org/current.JSON?file=icon.png'

test('every badge uses its current preview regardless of type and original format',()=>{
  for(const [type,image_url] of [[0,image],[1,data],[1,image],[0,data]]){
    const item=badge({badge:{id:7,type,image_url,image_preview_url:preview,image_medium_url:image,name:'Star',description:'Test'}})
    assert.deepEqual(item,{name:'Star',description:'Test',image:preview})
  }
})
test('a changed preview with the same ID appears in the next response without a catalog request',t=>{
  const request=t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected request')})
  for(const url of [preview,'https://example.org/changed.png?v=3',preview+'a']){
    assert.equal(badge({badge:{id:7,image_preview_url:url}}).image,url)
  }
  assert.equal(request.mock.callCount(),0)
})
test('selected and flat badges use preview images, unselected badges stay hidden',()=>{
  const selected={image_preview_url:preview,is_selected:true}
  assert.equal(badge({badges_preview:[{image_url:image},selected]}).image,preview)
  assert.equal(badge({badges_preview:[{image_url:image}]}),null)
  assert.equal(badge({badge_preview_url:preview,badge_url:data,badge_name:'Star'}).image,preview)
  assert.equal(badge({is_private:true,badge:selected}),null)
})
test('old responses without a preview only fall back to a real image',()=>{
  assert.equal(badge({badge:{image_url:data,image_small_url:image}}).image,image)
  assert.equal(badge({badge_url:image}).image,image)
  for(const ext of ['webp','PNG','AvIf','jpeg']){
    const url='https://example.org/file.'+ext+'?v=1#fragment'
    assert.equal(badge({badge:{image_url:url}}).image,url)
  }
  assert.equal(badge({badge:{image_url:data}}),null)
  assert.equal(badge({badge_url:data}),null)
  assert.equal(badge({badge:{image_preview_url:'javascript:alert(1)'}}),null)
  assert.equal(badge({badge:{name:'Name only'}}),null)
})
test('image delivery preserves signed paths and parameters on CDN mirrors',()=>{
  assert.equal(imageSource(preview),preview)
  const path='/badges/previews/file.png?size=48&v=2'
  assert.equal(imageSource('https://s3.anixmirai.com'+path),'https://mirror-s3.anixmirai.com'+path)
})
