import {brand} from './brand'
import {address} from './profile'
import type {Options, View} from './profile'

export type WidgetSize=Exclude<View,'full'>

export function iframeCode(origin:string,id:string,options:Options,variant:WidgetSize){
  const url=address(origin,id,options,variant).replaceAll('&','&amp;').replaceAll('"','&quot;')
  const height=variant==='compact'?224:146
  return '<iframe title="'+brand+'" src="'+url+'" width="100%" height="'+height+'" style="border:0;max-width:760px" loading="lazy"></iframe>'
}

export function shareTargets(url:string,title:string){
  const link=encodeURIComponent(url),text=encodeURIComponent(title)
  return [
    {icon:'whatsapp',name:'WhatsApp',href:'https://wa.me/?text='+text+'%0A'+link},
    {icon:'telegram',name:'Telegram',href:'https://t.me/share/url?url='+link+'&text='+text},
    {icon:'vk',name:'VK',href:'https://vk.com/share.php?url='+link+'&title='+text},
    {icon:'facebook',name:'Facebook',href:'https://www.facebook.com/sharer/sharer.php?u='+link},
    {icon:'x',name:'X',href:'https://twitter.com/intent/tweet?text='+text+'&url='+link},
  ] as const
}
