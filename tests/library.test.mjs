import assert from 'node:assert/strict'
import test from 'node:test'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Recent,Shelves} from '../app/library.tsx'
import {normalize} from '../lib/api.ts'

test('rated library titles show the user rating beside the completion status',()=>{
  const items=[
    {id:'1',ru:'Оценённое',en:'Rated',image:'',year:'2025',episodes:null,score:4},
    {id:'2',ru:'Без оценки',en:'Unrated',image:'',year:'2025',episodes:null,score:null}
  ]
  const labels=[
    {status:'completed',text:'COMPLETED',nextAt:Infinity},
    {status:'completed',text:'COMPLETED',nextAt:Infinity}
  ]
  const html=renderToStaticMarkup(createElement(Shelves,{items,l:'en',labels,select:()=>{}}))
  assert.match(html,/COMPLETED<\/span><span class="rating" role="img" aria-label="4\/5"><svg/)
  assert.equal((html.match(/class="rating"/g)||[]).length,1)
})
test('recent titles hide ratings included in the profile history',()=>{
  const p=normalize({
    id:31,login:'Foobar',
    history:[{id:94,title_ru:'Rated',your_vote:4,last_view_timestamp:Math.floor(Date.now()/1000)}]
  })
  const html=renderToStaticMarkup(createElement(Recent,{p,l:'en',select:()=>{}}))
  assert.doesNotMatch(html,/class="rating"/)
  assert.match(html,/VERY RECENTLY/)
})
