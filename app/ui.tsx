'use client'
import {useEffect,useState,useRef} from 'react'
import type {CSSProperties,FormEvent,ReactNode} from 'react'
import {
  DrawingPinIcon,DrawingPinFilledIcon,ColumnsIcon,ArrowLeftIcon,CalendarIcon, PersonIcon, GitHubLogoIcon, CheckIcon, ChevronDownIcon, Cross2Icon,
  GlobeIcon, LockClosedIcon, MagnifyingGlassIcon, MixerHorizontalIcon, ReloadIcon, Share1Icon
} from '@radix-ui/react-icons'
import {address,browse,defaultProfileId,idOf,metrics,profileParam,quantity,settings,shortDate,value} from '@/lib/profile'
import type {Options,Profile,Title,Language} from '@/lib/profile'
import {brand,copy,profileTitle,sourceUrl,indexPolicy} from '@/lib/brand'
import { messages } from '@/lib/i18n'
import {getCover,lookup,Problem} from '@/lib/api'
import {Picture,BadgeIcon} from './media'
import {readPin,resolveId,savePin} from '@/lib/home'
import {Ratings} from './ratings'
import {Comparison} from './compare'
import {Charts} from './charts'
import {Library,Recent,Taste,TitleView} from './library'
import {Mark,Embed,Share,StylePanel} from './share'

function Dialog({name,close,children,l}:{name:string,close:()=>void,children:ReactNode,l:Language}){
  const el=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const node=el.current!
    node.showModal()
    return ()=>node.close()
  },[])
  return <dialog aria-label={name} ref={el} onCancel={close} onClick={e=>{if(e.target===el.current)close()}}>
    <div className="modal"><div className="row"><h2>{name}</h2><button className="iconbtn" aria-label={messages(l).app.close} onClick={close}><Cross2Icon/></button></div>
    {children}</div>
  </dialog>
}
function ProfileHeader({p,o,children}:{p:Profile,o:Options,children:ReactNode}){
  const l=o.lang,t=messages(l),friends=p.friends
  const [cover,setCover]=useState<string|null>(p.private?'':null)
  useEffect(()=>{
    const controller=new AbortController()
    getCover(p,controller.signal).then(src=>{if(!controller.signal.aborted)setCover(src)})
    return ()=>controller.abort()
  },[p])
  const scoreLabel=t.app.score
  return <section className="masthead">
    {cover!==''&&<div className="coverStrip">{cover===null?<span className="skeleton fill" aria-hidden/>:
      <Picture priority src={cover} alt={t.app.channelBanner} failed={()=>setCover(cover===p.cover?'':p.cover)} fallback={null}/>}</div>}
    <div className="face portrait"><Picture priority src={p.avatar} alt={p.login} fallback={Array.from(p.login)[0]} />{p.is_online&&<span className="onlineIndicator" aria-label={t.activity.online} title={t.activity.online} />}</div>
    <div className="identity">
      <div className="profileName">
        {p.score!==null&&<span className="score" data-sign={Math.sign(p.score)} title={scoreLabel} aria-label={scoreLabel+' '+value(p.score,l)}>{value(p.score,l)}</span>}
        <h1><a href={browse(p.id)} target="_blank" rel="noreferrer" title={t.app.viewOnAnixart}>{p.login}</a></h1>
        {p.badge&&<BadgeIcon badge={p.badge}/>}
      </div>
      {p.description&&<p dir="auto" className={/[─-╿]/.test(p.description)?'boxArt':''}>{p.description}</p>}
      {!!p.social.length&&<div className="social">{p.social.map(s=><a rel="noreferrer" target="_blank" key={s.name} href={s.url}>{s.name}</a>)}</div>}
      {(!!p.since||friends!==null)&&<div className="meta">
        {!!p.since&&<span><CalendarIcon/>{t.app.since}{shortDate(p.since,l,true)}</span>}
        {friends!==null&&<span><PersonIcon/>{value(friends,l)} {quantity(friends,l,t.app.friendForms,t.app.friendForms[0])}</span>}
      </div>}
    </div>
    {children}
  </section>
}
function HeaderSkeleton({l,embed}:{l:Language,embed:boolean}){
  return <div className={embed?'loader miniLoad':'loader masthead'} role="status" aria-busy="true" aria-label={messages(l).app.loadingProfile}>
    {!embed&&<div className="coverStrip skeleton"/>}
    <div className="face portrait"><span className="skeleton fill"/></div>
    <div className="skeleton lineName"/>
    <div className="skeleton lineText"/>
    {!embed&&<div className="skeleton lineMeta"/>}
  </div>
}
function AnixartMark(){
  return <img className="anixartMark" src={import.meta.env.BASE_URL+'anixart-logo.svg'} alt="" aria-hidden="true"/>
}
function Stats({p,l}:{p:Profile,l:Language}){
  return <dl className="metrics">
    {metrics(p,l).map(({label,val})=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}
  </dl>
}
type ViewProps={p:Profile,o:Options,select:(t:Title)=>void,pinned:string,togglePin:()=>void,pinFailed:boolean}
function ProfileView({p,o,select,pinned,togglePin,pinFailed}:ViewProps){
  const [comparing,compare]=useState(false),fixed=pinned===p.id
  const l=o.lang,t=messages(l),[tab,change]=useState(0),[section,set]=useState(2)
  const open=(s:number)=>{change(1);set(s)}
  const labels=t.app.tabs
  return <>
    <ProfileHeader p={p} o={o}>
      <div className="profileActions">
        <button className="subtle" onClick={togglePin} aria-pressed={fixed}
          title={fixed?t.app.unpinFromHome:t.app.openProfileOnHome}>
          {fixed?<DrawingPinFilledIcon/>:<DrawingPinIcon/>}
          {fixed?t.app.unpin:t.app.pin}
        </button>
        {!p.private&&!p.hideStats&&<button className="subtle" aria-expanded={comparing} onClick={()=>compare(!comparing)}>
          {comparing?<ArrowLeftIcon/>:<ColumnsIcon/>}{comparing?t.app.backToProfile:t.app.compare}
        </button>}
        <a className="subtle" href={`https://anixart-app.com/profile/${p.id}`} target="_blank" rel="noreferrer">
          <AnixartMark/>{t.app.openAnixart}
        </a>
      </div>
      {pinFailed&&<small role="alert">{t.app.storageUnavailable}</small>}
    </ProfileHeader>
    {p.private||p.hideStats?<div className="empty"><LockClosedIcon/>{p.private?t.app.privateOwner:t.app.statsPrivate}</div>:comparing?
      <Comparison p={p} o={o} pinned={pinned} close={()=>compare(false)}/>:<>
      <nav aria-label={t.app.profile} className="tabs">{labels.map((label,i)=>
        <button key={i} aria-pressed={tab===i} onClick={()=>change(i)}>{label}</button>)}</nav>
      {tab===0?<div className="overview">
        <Stats p={p} l={l}/><Charts p={p} l={l} open={open}/>
        <Recent p={p} l={l} select={select}/><Taste p={p} l={l}/>
      </div>:tab===2?<Ratings p={p} l={l} select={select}/>:<Library key={section} section={section} p={p} l={l} open={open} select={select}/>}
    </>}
  </>
}
function explain(status:number,l:Language){
  const errors=messages(l).app.errors
  switch(status){
    case 400:return errors.invalidId
    case 404:return errors.notFound
    case 410:return errors.deleted
    case 403:return errors.denied
    case 429:return errors.tooManyRequests
    default:return errors.unreachable
  }
}
type Popup='style'|'share'|Title|null
export default function App(){
  const params=new URLSearchParams(location.search),origin=location.href
  const [o,set]=useState(()=>settings(params,navigator.language)),[current,choose]=useState(()=>profileParam(params))
  const [input,setInput]=useState(current??''),[trial,retry]=useState(0)
  const [p,show]=useState<Profile|null>(null),[error,fail]=useState(0)
  const [popup,dialog]=useState<Popup>(null),[menu,langs]=useState(false)
  const search=useRef<HTMLInputElement>(null),picker=useRef<HTMLDivElement>(null)
  const text=messages(o.lang),embed=o.view!=='full'
  const [pinned,pin]=useState(()=>embed?'':readPin()),[pinFailed,pinError]=useState(false)
  const target=resolveId(current,pinned,embed)
  function togglePin(){
    const next=p&&p.id!==pinned?p.id:''
    const saved=savePin(next)
    pinError(!saved)
    if(!saved)return
    if(!next&&current===null&&p&&p.id!==defaultProfileId){
      choose(p.id);write(p.id)
      history.replaceState(null,'',address(location.href,p.id,o))
    }
    pin(next)
  }
  function write(value:string){
    search.current?.setCustomValidity('')
    setInput(value)
  }
  useEffect(()=>{
    function read(){
      const q=new URLSearchParams(location.search),id=profileParam(q)
      set(settings(q,navigator.language))
      choose(id);write(id??'');dialog(null);langs(false)
    }
    function key(e:KeyboardEvent){
      if(document.querySelector('dialog[open]'))return
      if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!(e.target instanceof HTMLInputElement)){
        e.preventDefault();requestAnimationFrame(()=>{search.current?.focus();search.current?.select()})
      }
      if(e.key==='Escape'){langs(false);search.current?.blur()}
    }
    function outside(e:PointerEvent){if(!picker.current?.contains(e.target as Node))langs(false)}
    window.addEventListener('popstate',read)
    document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside)
    return ()=>{window.removeEventListener('popstate',read);document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside)}
  },[])
  useEffect(()=>{
    document.documentElement.lang=o.lang
    const text=copy[o.lang]
    const direct=!!current&&p&&!p.private
    document.title=direct?profileTitle(p.login):text.title
    const description=document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if(description)description.content=text.description
    const robots=document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    const skip=embed||current!==null&&(!!error||p?.private||p?.hideStats)
    if(robots)robots.content=skip?'noindex, follow':indexPolicy
  },[o.lang,p,current,embed,error])
  useEffect(()=>{
    fail(0);show(null);pinError(false)
    const controller=new AbortController()
    lookup(target,controller.signal).then(data=>{
      if(!controller.signal.aborted)show(data)
    }).catch(e=>{if(!controller.signal.aborted)fail(e instanceof Problem?e.status:502)})
    return ()=>controller.abort()
  },[target,trial])
  function go(id:string|null){
    langs(false);dialog(null)
    if(resolveId(id,pinned,embed)===target)retry(t=>t+1)
    choose(id);write(id??'');show(null);fail(0);search.current?.blur()
    history.pushState(null,'',address(location.href,id,o))
  }
  function update(v:Options){
    set(v);langs(false)
    history.replaceState(null,'',address(location.href,current,v))
  }
  function onSubmit(e:FormEvent){
    e.preventDefault()
    const id=idOf(input.trim())
    if(!id){
      search.current?.setCustomValidity(explain(400,o.lang))
      search.current?.reportValidity()
      return
    }
    go(id)
  }
  const find=text.app.openById,label=text.app.profileId,share=text.app.share
  const dialogName=popup==='style'?text.app.appearance:popup==='share'?share:text.app.animeDetails
  const css={'--accent':'#'+o.accent} as CSSProperties
  const loading=<HeaderSkeleton l={o.lang} embed={embed}/>
  const message=error?<div className="error" role="alert"><h2>{explain(error,o.lang)}</h2><div>{![400,404,410].includes(error)&&<button className="primary" onClick={()=>retry(trial+1)}><ReloadIcon/>{text.app.retry}</button>}
    {!embed&&current===null&&pinned&&<button className="subtle" onClick={togglePin}>{text.app.unpin}</button>}
    {!embed&&current!==null&&<button className="subtle" onClick={()=>go(null)}>{text.app.home}</button>}</div></div>:loading
  return <div className={'app '+(embed?'embed ':'')+(o.animated?'animated':'')} style={css} data-theme={o.theme}>
    {embed?p?<Embed origin={origin} o={o} p={p} variant={o.view}/>:message:<>
    <a className="skip" href="#content">{text.app.skipToProfile}</a>
    <header><div className="wrap top">
      <a className="brand" href={address(origin,null,o)} onClick={e=>{if(!e.metaKey&&!e.ctrlKey){e.preventDefault();go(null)}}}><Mark/></a>
      <form role="search" noValidate onSubmit={onSubmit}>
        <button type="submit" aria-label={find}><MagnifyingGlassIcon/></button>
        <input ref={search} type="text" inputMode="numeric" autoComplete="off" spellCheck={false} required placeholder={label} aria-label={label} enterKeyHint="go" value={input} onChange={e=>write(e.target.value)}/>
        {input?<button type="button" aria-label={text.app.clear} onClick={()=>{write('');search.current?.focus()}}><Cross2Icon/></button>:<kbd>/</kbd>}
      </form>
      <div className="actions">
        <div className="picker" ref={picker}><button className="language" onClick={()=>langs(!menu)} aria-expanded={menu}><GlobeIcon/>{o.lang.toUpperCase()}<ChevronDownIcon/></button>
          {menu&&<div className="langmenu">{(['ru','en'] as const).map((k,i)=><button key={k} onClick={()=>update({...o,lang:k})}>{text.app.languageNames[i]}{o.lang===k&&<CheckIcon/>}</button>)}</div>}
        </div>
        <button className="iconbtn appearance" title={text.app.appearance} aria-label={text.app.appearance} onClick={()=>dialog('style')}><MixerHorizontalIcon/></button>
        <div className="separator"/>
        <button className="primary share" disabled={!p} aria-label={share} onClick={()=>dialog('share')}><Share1Icon/><span>{share}</span></button>
      </div>
    </div></header>
    <main id="content" className="wrap"><i className="corner left" aria-hidden/><i className="corner right" aria-hidden/>{p?<ProfileView key={p.id} p={p} o={o} select={dialog} pinned={pinned} togglePin={togglePin} pinFailed={pinFailed}/>:message}</main>
    <footer className="wrap">
      <p><strong>{brand}</strong>{copy[o.lang].footer}</p>
      <p>{copy[o.lang].disclaimer}</p>
      <div className="footerLinks">
        <a href="https://github.com/Maks1mio/anixapi" target="_blank" rel="noreferrer"><GitHubLogoIcon/>anixapi</a>
        <a href={sourceUrl} target="_blank" rel="noreferrer"><GitHubLogoIcon/>Source Code</a>
      </div>
    </footer>
    {popup&&p&&<Dialog name={dialogName} close={()=>dialog(null)} l={o.lang}>{popup==='style'?<StylePanel o={o} update={update}/>:popup==='share'?<Share o={o} p={p}/>:<TitleView item={popup} l={o.lang}/>}</Dialog>}
    </>}
  </div>
}
