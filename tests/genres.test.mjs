import assert from 'node:assert/strict'
import test from 'node:test'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Taste,TitleView} from '../app/library.tsx'
import {translateGenre,translateGenres} from '../lib/genres.ts'

test('Anixart genres, themes and audiences keep their order and distinct meanings',()=>{
  assert.equal(translateGenres('сёнен, комедия, гэг-юмор, супер сила'),'Shonen, Comedy, Gag Humor, Super Power')
  assert.equal(translateGenres('тайна,детектив, взрослые персонажи, хулиганы'),'Mystery, Detective, Adult Cast, Delinquents')
  assert.equal(translateGenres('идолы (жен.), идолы (муж.), cgdct'),'Female Idols, Male Idols, CGDCT')
  assert.equal(translateGenres('дзёсей, сэйнэн, сёдзё, детское'),'Josei, Seinen, Shojo, Kids')
})

test('common spelling, separator and whitespace variants use the same translation',()=>{
  for(const s of ['исэкай','ИСЕКАЙ',' Исэкай '])assert.equal(translateGenre(s),'Isekai')
  for(const s of ['сёнен','Сёнэн','СЕНЕН'])assert.equal(translateGenre(s),'Shonen')
  assert.equal(translateGenres('  ГЭГ‑ЮМОР,  супер-сила ,путешествие  во времени, Махо-седзе '),
    'Gag Humor, Super Power, Time Travel, Magical Girl')
  assert.equal(translateGenre('магия'),'Magic')
})

test('unknown and already translated labels remain readable',()=>{
  assert.equal(translateGenres('экшен, Нестандартная метка, Fantasy'),'Action, Нестандартная метка, Fantasy')
  assert.equal(translateGenres(' , '),'')
})

test('the same labels render in English for preferences and release details, with Russian preserved',()=>{
  const tags=['экшен','исэкай','сёнен']
  const p={taste:tags.map(name=>[{name,percentage:15}])}
  const item={id:'4',ru:'Название',en:'Title',image:'',genres:tags.join(', ')}
  const render=(Component,props,l)=>renderToStaticMarkup(createElement(Component,{...props,l}))
  const en=render(Taste,{p},'en')
  assert.match(en,/Action<small>Genre/)
  assert.match(en,/Isekai<small>Theme/)
  assert.match(en,/Shonen<small>Audience/)
  assert.ok(render(TitleView,{item},'en').includes('<p>Action, Isekai, Shonen</p>'))
  assert.ok(render(TitleView,{item},'ru').includes('<p>'+item.genres+'</p>'))
  assert.match(render(Taste,{p},'ru'),/Исэкай<small>Тема/)
})
