import {brand} from './brand'
import {address} from './profile'
import type {Options} from './profile'

export function iframeCode(origin:string,id:string,options:Options){
  const url=address(origin,id,options,'compact').replaceAll('&','&amp;').replaceAll('"','&quot;')
  return '<iframe title="'+brand+'" src="'+url+'" width="100%" height="224" style="border:0;max-width:760px" loading="lazy"></iframe>'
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
