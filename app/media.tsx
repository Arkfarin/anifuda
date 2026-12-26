import {useEffect,useRef,useState} from 'react'
import type {Badge} from '@/lib/profile'
import {imageSource} from '@/lib/media'

type PictureProps={src:string,alt?:string,fallback:React.ReactNode,priority?:boolean,failed?:()=>void}

export function Picture({src,...props}:PictureProps){
  return src?<Media key={src} src={src} {...props}/>:<>{props.fallback}</>
}
function Media({src,alt='',fallback,priority,failed}:PictureProps){
  const [path,setPath]=useState(imageSource(src))
  const [ready,loaded]=useState(false)
  const [placeholder,setPlaceholder]=useState(true)
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  useEffect(()=>{
    if(!path||ready||!priority)return
    const timer=setTimeout(()=>{
      if(path!==src)setPath(src)
      else{setPath('');failed?.()}
    },path===src?25000:12000)
    return ()=>clearTimeout(timer)
  },[path,ready,priority,src,failed])
  if(!path)return <>{fallback}</>
  return <>
    {placeholder&&<span className={'skeleton fill mediaPlaceholder'+(ready?' isLoaded':'')} aria-hidden style={ready?{animation:'none'}:undefined}/>}
    <img className={'mediaImage'+(ready?' isLoaded':'')} key={path} src={path} alt={alt} referrerPolicy="no-referrer" decoding="async" loading={priority?'eager':'lazy'}
      fetchPriority={priority?'high':'auto'}
      onLoad={()=>{loaded(true);timer.current=setTimeout(()=>setPlaceholder(false),320)}} onError={()=>{
        if(path!==src)setPath(src)
        else{setPath('');failed?.()}
      }}/>
  </>
}
export function BadgeIcon({badge}:{badge:Badge}){
  return <span className="profileBadge" role="img" aria-label={badge.name||'Anixart'} title={[badge.name,badge.description].filter(Boolean).join(' — ')}>
    <Picture src={badge.image} priority fallback={null}/>
  </span>
}
