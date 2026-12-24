import {brand,profileTitle} from './brand'
import type {Options,Profile} from './profile'
import {metrics,shortDate} from './profile'
import { messages } from './i18n'

const esc=(s:string)=>s.replace(/[\x00-\x08\x0B-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const cut=(s:string,n:number)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s
export function render(p:Profile,o:Options,photo=''){
  const l=o.lang,ru=l==='ru',light=o.theme==='light'
  const bg=light?'#fff':o.theme==='oled'?'#000':'#0a0a0a'
  const fg=light?'#171717':'#fafafa',muted=light?'#606060':'#a6a6a6'
  const stroke=light?'#dedede':'#303030',accent='#'+o.accent
  const avatar=/^data:image\/(png|webp|jpeg|gif);base64,[a-z0-9+/=]+$/i.test(photo)?photo:''
  const subtitle=['ID '+p.id,p.since?(ru?'С ':'Since ')+shortDate(p.since,l,true):''].filter(Boolean).join(' · ')
  const hidden=p.private||p.hideStats
  const days=hidden?[]:p.days.slice(-30)
  const max=Math.max(1,...days.map(d=>d.count))
  const bars=days.map(({count},i)=>{
    const h=36*count/max
    return `<rect x="${732-6*(days.length-i)}" y="${108-h}" width="4" height="${h}" fill="${accent}"/>`
  }).join('')
  const numbers=metrics(p,l).map(({label,val},i)=>`
    <g transform="translate(${i*190} 0)">
      ${i?`<path stroke="${stroke}" d="M.5 140v120"/>`:''}
      <text x="20" y="179" font-size="15" fill="${muted}">${esc(label)}</text>
      <text x="20" y="227" font-size="${val.length>9?21:29}" font-weight="600">${esc(val)}</text>
    </g>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="760" height="260" viewBox="0 0 760 260" font-family="Arial,DejaVu Sans,sans-serif" fill="${fg}">
    <title>${esc(profileTitle(p.login))}</title>
    <rect x=".5" y=".5" width="759" height="259" fill="${o.transparent?'none':bg}" stroke="${stroke}"/>
    ${avatar?`<svg x="26" y="26" width="88" height="88" overflow="hidden" viewBox="0 0 88 88"><image width="88" height="88" preserveAspectRatio="xMidYMid slice" xlink:href="${avatar}"/></svg>`:
    `<rect x="26" y="26" width="88" height="88" fill="${stroke}"/><text x="70" y="82" font-size="36" text-anchor="middle">${esc(Array.from(p.login)[0]||'')}</text>`}
    ${p.is_online? `<rect x="100" y="100" width="14" height="14" fill="#24ac62" stroke="${bg}" stroke-width="3"><title>${messages(o.lang).activity.online}</title></rect>`:''}
    ${p.score===null?'':`<text x="138" y="64" font-size="17" fill="${muted}">${p.score}</text>`}
    <text x="${p.score===null?138:148+String(p.score).length*10}" y="66"  font-size="${p.login.length>15?22:32}" font-weight="bold">${esc(cut(p.login,18))}</text>
    <text x="138" y="94" font-size="16" fill="${muted}">${esc(subtitle)}</text>
    ${o.branding?'<text x="732" y="44" text-anchor="end" font-weight="bold" font-size="19">'+brand+'</text>':''}
    ${bars}<path d="M0 140.5H760" stroke="${stroke}"/>
    ${hidden?`<text x="380" y="208" text-anchor="middle" font-size="22" fill="${muted}">${ru?'Статистика скрыта':'Private stats'}</text>`:numbers}
  </svg>`
}
