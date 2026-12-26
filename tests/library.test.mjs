import assert from 'node:assert/strict'
import test from 'node:test'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Shelves} from '../app/library.tsx'

test('completed recent titles show the user rating beside the completion status',()=>{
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
