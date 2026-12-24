'use client'
import {useState,useRef,useEffect} from 'react'
import {CheckIcon,CopyIcon,DotsHorizontalIcon,EnvelopeClosedIcon,DownloadIcon,ReloadIcon,ColorWheelIcon} from '@radix-ui/react-icons'
import type {Profile,Options,View} from '@/lib/profile'
import {address,metrics,defaultAccent} from '@/lib/profile'
import {Picture,BadgeIcon} from './media'
import {render} from '@/lib/card'
import {imageSource} from '@/lib/media'

import {iframeCode,shareTargets,type WidgetSize} from '@/lib/share'
import {brand,profileTitle,slug} from '@/lib/brand'
import { messages } from '@/lib/i18n'
import {siWhatsapp,siTelegram,siVk,siFacebook,siX} from 'simple-icons'

const marks={whatsapp:siWhatsapp,telegram:siTelegram,vk:siVk,facebook:siFacebook,x:siX}

type Props={p:Profile,o:Options}
type Edit={o:Options,update:(opts:Options)=>void}
export function Mark(){
  return <span className="mark"><i aria-hidden="true"/><span>{brand.slice(0,3)}<b>{brand.slice(3)}</b></span></span>
}
export function Embed({p,o,variant,origin}:{variant:View,origin:string}&Props){
  const ru=o.lang==='ru',text=messages(o.lang)
  return <a className={'widget '+variant} href={address(origin,p.id,o,'full')} target="_blank" rel="noopener noreferrer">
    <div className="minihero">
      <span className="face"><Picture src={p.avatar} fallback={p.login[0]} />{p.is_online&&<span className="onlineIndicator" aria-label={text.activity.online} title={text.activity.online} />}</span>
      <div className="miniIdentity"><strong>{p.score!==null&&<span className="miniScore">{p.score}</span>}{p.login}</strong>{variant==='compact'&&<small>{'ID '+p.id}</small>}</div>
      {p.badge&&<BadgeIcon badge={p.badge}/>}
      {o.branding&&<Mark/>}
    </div>
    {p.private||p.hideStats?<div className="miniHidden">{ru?'Статистика скрыта':'Private stats'}</div>:<div className="miniMetrics">{metrics(p,o.lang).map(m=><div key={m.label}><b>{m.val}</b><span>{m.label}</span></div>)}</div>}
  </a>
}
export function StylePanel({o,update}:Edit){
  const ru=o.lang==='ru'
  return <div className="form">
    <div><h3>{ru?'Тема':'Theme'}</h3><div className="switch wide">{(['dark','oled','light','auto'] as const).map((a,i)=><button key={a} aria-pressed={o.theme===a} onClick={()=>update({...o,theme:a})}>{(ru?['Тёмная','OLED','Светлая','Авто']:['Dark','OLED','Light','Auto'])[i]}</button>)}</div></div>
    <div><h3>{ru?'Цвет акцента':'Accent color'}</h3><div className="swatches">{[defaultAccent,'dba53b','d35b82','999999','3688ef','1aab81'].map(a=><button key={a} aria-label={'#'+a} style={{background:'#'+a}} aria-pressed={o.accent===a} onClick={()=>update({...o,accent:a})}>{o.accent===a&&<CheckIcon/>}</button>)}
    <label><ColorWheelIcon/><input aria-label={ru?'Свой цвет':'Custom color'} type="color" value={'#'+o.accent} onChange={e=>update({...o,accent:e.currentTarget.value.slice(1)})}/></label></div></div>
    {(['animated','branding','transparent'] as const).map((k,i)=><label className="check" key={k}>{(ru?['Анимации','Логотип на визитке','Прозрачный фон виджета']:['Animations','Card logo','Transparent widget background'])[i]}<input type="checkbox" checked={o[k]} onChange={()=>update({...o,[k]:!o[k]})}/></label>)}
  </div>
}
function useCard(p:Profile,o:Options){
  const [photo,change]=useState('')
  useEffect(()=>{
    if(!p.avatar)return
    // Canvas only allows same-origin images or files with CORS permission.
    const image=new Image()
    image.crossOrigin='anonymous'
    image.referrerPolicy='no-referrer'
    image.onload=()=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=176
      const ctx=canvas.getContext('2d')
      const side=Math.min(image.naturalWidth,image.naturalHeight)
      if(!ctx||!side)return
      ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,176,176)
      change(canvas.toDataURL('image/png'))
    }
    image.src=imageSource(p.avatar)
    return ()=>{image.onload=null}
  },[p.avatar])
  return render(p,o,photo)
}
async function download(svg:string,format:'png'|'svg',name:string,width=1520,height=520){
  const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'})
  let src=URL.createObjectURL(blob)
  try{
    if(format==='png'){
      const img=new Image()
      img.src=src
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=width;canvas.height=height
      const ctx=canvas.getContext('2d')
      if(!ctx)throw new Error()
      ctx.drawImage(img,0,0,width,height)
      const png=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'))
      if(!png)throw new Error()
      URL.revokeObjectURL(src);src=URL.createObjectURL(png)
    }
    const a=document.createElement('a')
    a.href=src;a.download=slug+'-'+name+'.'+format
    document.body.appendChild(a);a.click();a.remove()
  }finally{setTimeout(()=>URL.revokeObjectURL(src),30000)}
}
type PanelProps=Props & {origin:string}

function CopyField({value,ru,widget=false}:{value:string,ru:boolean,widget?:boolean}){
  const [state,setState]=useState<'ready'|'copied'|'manual'>('ready')
  const field=useRef<HTMLTextAreaElement>(null)
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  async function copy(){
    let ok=false
    try{
      await navigator.clipboard.writeText(value)
      ok=true
    }catch{
      if(!field.current)return
      field.current.focus()
      field.current.select()
      try{ok=document.execCommand('copy')}catch{/* selection stays available for manual copying */}
    }
    if(!field.current)return
    clearTimeout(timer.current)
    setState(ok?'copied':'manual')
    timer.current=setTimeout(()=>setState('ready'),2500)
  }
  const label=widget?(ru?'Код для вставки':'Embed code'):(ru?'Ссылка на профиль':'Profile link')
  const action=widget?(ru?'Скопировать iframe':'Copy iframe'):(ru?'Скопировать ссылку':'Copy link')
  return <div className="copyField">
    <label className="codeLabel">{label}
      <textarea dir="ltr" ref={field} rows={widget?4:2} spellCheck={false} value={value} readOnly onClick={e=>e.currentTarget.select()}/>
    </label>
    <button className="primary" onClick={copy} aria-live="polite">
      {state==='copied'?<CheckIcon/>:<CopyIcon/>}
      {state==='copied'?(ru?'Скопировано':'Copied'):action}
    </button>
    {state==='manual'&&<small role="status">{ru?'Скопируйте выделенный текст':'Copy the selected text'}</small>}
  </div>
}

function LinkPanel({p,o,origin}:PanelProps){
  const ru=o.lang==='ru'
  const url=address(origin,p.id,o,'full')
  const title=profileTitle(p.login)
  const [failed,fail]=useState(false)
  const native=typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare({title,url}))
  async function more(){
    try{
      fail(false)
      await navigator.share({title,url})
    }catch(e){
      if(!(e instanceof DOMException&&e.name==='AbortError'))fail(true)
    }
  }
  return <>
    <div className="destinations" role="group" aria-label={ru?'Поделиться в соцсетях':'Share to social media'}>
      {shareTargets(url,title).map(({name,icon,href})=>
        <a href={href} target="_blank" rel="noopener noreferrer" key={icon}>
          <svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={marks[icon].path}/></svg>
          {name}
        </a>
      )}
      {native?<button onClick={more}><DotsHorizontalIcon aria-hidden/>{ru?'Ещё':'More'}</button>:
        <a href={'mailto:?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(url)}>
          <EnvelopeClosedIcon aria-hidden/>{ru?'Почта':'Email'}
        </a>}
    </div>
    {failed&&<small role="status">{ru?'Не удалось открыть меню отправки. Скопируйте ссылку ниже.':'Could not open the share menu. Copy the link below.'}</small>}
    <CopyField ru={ru} value={url}/>
  </>
}

function WidgetPanel({p,o,origin}:PanelProps){
  const ru=o.lang==='ru'
  const [variant,set]=useState<WidgetSize>('compact')
  const code=iframeCode(origin,p.id,o,variant)
  return <>
    <div className="switch wide" role="group" aria-label={ru?'Размер виджета':'Widget size'}>
      {(['compact','minimal'] as const).map((v,i)=><button key={v} aria-pressed={v===variant} onClick={()=>set(v)}>
        {(ru?['Компактный','Минимальный']:['Compact','Minimal'])[i]}
      </button>)}
    </div>
    <Embed o={o} p={p} origin={origin} variant={variant}/>
    <CopyField key={code} ru={ru} value={code} widget/>
  </>
}

function CardPanel({p,o}:Props){
  const ru=o.lang==='ru'
  const svg=useCard(p,o)
  const [busy,wait]=useState(''),[failed,fail]=useState(false)
  async function save(format:'svg'|'png'){
    wait(format)
    fail(false)
    try{await download(svg,format,p.id)}
    catch{fail(true)}
    finally{wait('')}
  }
  return <>
    <div className="cardPreview">
      <Picture src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)} alt={profileTitle(p.login)}
        fallback={<small>{ru?'Не удалось загрузить изображение':'Image unavailable'}</small>}/>
    </div>
    <div className="shareActions">
      {(['svg','png'] as const).map(ext=><button key={ext} className="primary" disabled={!!busy} onClick={()=>save(ext)}>
        {busy===ext?<ReloadIcon className="spin"/>:<DownloadIcon/>}
        {(ru?'Скачать ':'Download ')+ext.toUpperCase()}
      </button>)}
    </div>
    {failed&&<small role="alert">{ru?'Не удалось сохранить карточку':'Download failed'}</small>}
  </>
}

function QRPanel({p,o,origin}:PanelProps){
  const ru=o.lang==='ru',url=address(origin,p.id,o,'full')
  const label=(ru?'QR-код профиля ':'Profile QR code for ')+p.login+' · ID '+p.id
  const [code,setCode]=useState<{svg:string,side:number,height:number}|null>(null)
  const [failed,fail]=useState(false),[busy,wait]=useState(false)
  useEffect(()=>{
    let active=true
    const system=o.theme==='auto'?window.matchMedia?.('(prefers-color-scheme: light)'):undefined
    setCode(null)
    fail(false)
    let cleanup: (()=>void)|undefined
    import('@/lib/qr').then(({profileQR})=>{
      if(!active)return
      const refresh=()=>setCode(profileQR(url,{
        login:p.login,id:p.id,accent:o.accent,light:o.theme==='light'||!!system?.matches,
        oled:o.theme==='oled',logo:o.branding?import.meta.env.ANIFUDA_LOGO:undefined
      }))
      refresh()
      system?.addEventListener('change',refresh)
      cleanup=()=>system?.removeEventListener('change',refresh)
    }).catch(()=>{if(active)fail(true)})
    return ()=>{active=false;cleanup?.()}
  },[url,p.login,p.id,o.accent,o.branding,o.theme])
  async function save(){
    if(!code)return
    fail(false);wait(true)
    try{await download(code.svg,'png','qr-'+p.id,code.side,code.height)}
    catch{fail(true)}
    finally{wait(false)}
  }
  return <div className="qrPanel">
    {(code||!failed)&&<a href={url} className="qrPrint" aria-label={label} aria-busy={!code}>
      <i className="corner left" aria-hidden="true"/><i className="corner right" aria-hidden="true"/>
      {code?<img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(code.svg)} alt={label}
        width={code.side} height={code.height}/>:<span className="skeleton"/>}
    </a>}
    {failed&&<small role="alert">{ru?'Не удалось подготовить QR-код':'Could not prepare the QR code'}</small>}
    <button className="primary" disabled={!code||busy} onClick={save}>
      {busy?<ReloadIcon className="spin"/>:<DownloadIcon/>}{ru?'Скачать PNG':'Download PNG'}
    </button>
  </div>
}

export function Share({o,p}:Props){
  const [tab,change]=useState(0)
  const labels=o.lang==='ru'?['Ссылка','Виджет','Карточка','QR-код']:['Link','Widget','Card','QR code']
  return <div className="form shareForm">
    <div className="switch wide" role="group" aria-label={o.lang==='ru'?'Способ отправки':'Share format'}>
      {labels.map((label,i)=><button key={i} onClick={()=>change(i)} aria-pressed={tab===i}>{label}</button>)}
    </div>
    {tab===0?<LinkPanel p={p} o={o} origin={location.href}/>:
      tab===1?<WidgetPanel p={p} o={o} origin={location.href}/>:tab===2?<CardPanel p={p} o={o}/>:<QRPanel p={p} o={o} origin={location.href}/>}
  </div>
}
