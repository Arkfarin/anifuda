import {encode,QrCodeDataType} from 'uqr'
import {brand} from './brand'
import {defaultAccent} from './profile'

type Signature={login:string,id:string,accent:string,light:boolean,oled?:boolean,logo?:string}
const unit=16
const escapeText=(s:string)=>s.replace(/[\u0000-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

// Cap brightness on white and lift near-black colours on dark backgrounds.
function tint(hex:string,min:number,max:number){
  const [r,g,b]=[0,2,4].map(n=>parseInt(hex.slice(n,n+2),16))
  const luma=.299*r+.587*g+.114*b
  const scale=luma>max?max/luma:1
  const lift=luma<min?(min-luma)/(255-luma):0
  return '#'+[r,g,b].map(v=>Math.round(v*scale+(255-v)*lift).toString(16).padStart(2,'0')).join('')
}

function caption(p:Signature,side:number,accent:string,mark:string){
  const fg=p.light?'#141414':'#fafafa',muted=p.light?'#606060':'#ababab'
  const bg=p.light?'#fff':p.oled?'#000':'#0a0a0a',rule=p.light?'#dedede':'#303030'
  const chars=Array.from(p.login)
  const limit=p.logo?16:22
  const name=chars.length>limit?chars.slice(0,limit-1).join('')+'…':p.login
  const width=Array.from(name).reduce((w,c)=>w+(/[MWmwЖШЩЮ]|[^\u0000-\u04ff]/.test(c)?1.1:.73),0)
  const size=Math.min(21,(p.logo?184:270)/Math.max(1,width))
  const wordmark=mark?'<svg x="258" y="19" width="40" height="36" viewBox="0 0 42 38">'+mark+'</svg>':
    p.logo?'<text x="298" y="43" text-anchor="end" font-weight="bold" font-size="16" letter-spacing="-0.65">'+
      brand.slice(0,3)+'<tspan fill="'+muted+'" font-weight="400">'+brand.slice(3)+'</tspan></text>':''
  return '<g transform="translate(0 '+side+') scale('+side/320+')" font-family="Arial,DejaVu Sans,sans-serif" fill="'+fg+'">'+
    '<rect width="320" height="75" fill="'+bg+'"/><path d="M0 .5H320" stroke="'+rule+'"/>'+
    '<rect width="4" height="75" fill="'+accent+'"/>'+
    '<text x="22" y="33" font-weight="bold" font-size="'+size+'" letter-spacing="-.55">'+escapeText(name)+'</text>'+
    '<text x="22" y="54" font-family="monospace" font-size="12.5" fill="'+muted+'">ID '+escapeText(p.id)+'</text>'+
    wordmark+'</g>'
}

export function profileQR(url:string,p?:Signature){
  const color=p&&/^[\da-f]{6}$/i.test(p.accent)?p.accent:defaultAccent
  const accent=p?.light?tint(color,0,164):tint(color,96,255)
  // The logo is taken from the site's existing SVG, without embedding remote assets.
  const path=p?.logo?.match(/\sd="([MmLlHhVvZz0-9., -]+)"/)?.[1]
  const qr=encode(url,{ecc:path?'H':'M',border:4,boostEcc:true})
  const mid=(qr.size-1)/2,radius=qr.size>=45?4:3
  // Never cover alignment, timing, version or format modules. Dense codes
  // with a central alignment pattern move the mark to the signature instead.
  const centre=!!path&&qr.size>=37&&qr.types.slice(mid-radius,mid+radius+1)
    .every(row=>row.slice(mid-radius,mid+radius+1).every(type=>type===QrCodeDataType.Data))
  const mark=path?'<path fill="'+(centre?tint(color,0,164):accent)+'" d="'+path+'"/>':''
  // Without an overlay, favour larger modules at small display sizes.
  const {size,data,types}=path&&!centre?encode(url,{ecc:'M',border:4,boostEcc:true}):qr
  const side=size*unit
  let modules='',eyes=''
  for(let y=4;y<size-4;y++){
    for(let x=4;x<size-4;x++){
      if(!data[y][x]||centre&&Math.max(Math.abs(x-mid),Math.abs(y-mid))<=radius)continue
      if(types[y][x]===QrCodeDataType.Position&&[7,size-8].some(cx=>Math.abs(cx-x)<=1)&&[7,size-8].some(cy=>Math.abs(cy-y)<=1)){
        eyes+='M'+x*unit+','+y*unit+'h16v16h-16z'
        continue
      }
      // Inset exposed module edges only. Adjacent squares share a solid edge.
      const inset=types[y][x]===QrCodeDataType.Data?1.25:0
      const dx=data[y][x-1]?0:inset,dy=data[y-1][x]?0:inset
      const width=unit-dx-(data[y][x+1]?0:inset)
      const height=unit-dy-(data[y+1][x]?0:inset)
      modules+='M'+(x*unit+dx)+','+(y*unit+dy)+'h'+width+'v'+height+'h-'+width+'z'
    }
  }
  const markSize=unit*radius*1.8,origin=(side-markSize)/2
  const height=p?Math.round(side*394/320):side
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+side+'" height="'+height+'" viewBox="0 0 '+side+' '+height+'">'+
    '<rect width="100%" height="100%" fill="#fff"/>'+
    '<g shape-rendering="crispEdges"><path fill="#0a0a0a" d="'+modules+'"/><path fill="'+tint(color,0,95)+'" d="'+eyes+'"/></g>'+
    (centre?'<svg x="'+origin+'" y="'+origin+'" width="'+markSize+'" height="'+markSize+'" viewBox="0 0 42 38">'+mark+'</svg>':'')+
    (p?caption(p,side,accent,centre?'':mark):'')+'</svg>'
  return {svg,side,height}
}
