import {readFileSync} from 'node:fs'
import type {Plugin} from 'vite'
import {brand,copy,indexPolicy} from '../lib/brand'
import {preview,width,height} from './preview'

export function publicAddress(raw:string){
  const url=new URL(raw)
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)
    throw Error('SITE_URL must be a public HTTP(S) address without query parameters or credentials')
  if(!url.pathname.endsWith('/'))url.pathname+='/'
  return url.href
}

const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')

export function siteMetadata(address:string){
  const url=publicAddress(address)
  const {title,description,tagline}=copy.ru
  const image=url+'og.png'
  const alt=brand+' — '+tagline
  const graph={
    '@context':'https://schema.org',
    '@graph':[
      {'@type':'WebSite','@id':url+'#site',name:brand,url,description,inLanguage:['ru','en']},
      {'@type':'WebApplication','@id':url+'#app',name:brand,url,description,
        isPartOf:{'@id':url+'#site'},image,applicationCategory:'EntertainmentApplication',
        operatingSystem:'Any',isAccessibleForFree:true,inLanguage:['ru','en']}
    ]
  }
  const values={
    title,description,brand,url,image,alt,width:String(width),height:String(height),policy:indexPolicy,
    disclaimer:copy.ru.disclaimer
  }
  const html=(template:string)=>template.replace(/\{\{(\w+)\}\}/g,(_,key:string)=>{
    if(key==='graph')return JSON.stringify(graph).replaceAll('<','\\u003c')
    if(!Object.hasOwn(values,key))throw Error('Unknown template key '+key)
    return escape(values[key as keyof typeof values])
  })
  const robots=['User-agent: *','Allow: /','','Clean-param: theme&accent&branding&transparent&animated '+new URL(url).pathname,
    '','Sitemap: '+url+'sitemap.xml',''].join('\n')
  const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>'+escape(url)+'</loc></url>\n</urlset>\n'
  return {html,robots,sitemap}
}

export function seo():Plugin{
  const {homepage}=JSON.parse(readFileSync('package.json','utf8'))
  const meta=siteMetadata(process.env.SITE_URL||homepage)
  let image:Buffer|undefined
  const files=[
    {name:'robots.txt',type:'text/plain; charset=utf-8',read:()=>meta.robots},
    {name:'sitemap.xml',type:'application/xml; charset=utf-8',read:()=>meta.sitemap},
    {name:'og.png',type:'image/png',read:()=>image??=preview()}
  ]
  return {
    name:'anifuda-seo',
    transformIndexHtml:{order:'pre',handler:meta.html},
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const file=files.find(f=>req.url?.split('?')[0]==='/'+f.name)
        if(!file)return next()
        res.setHeader('Content-Type',file.type)
        res.end(file.read())
      })
    },
    generateBundle(){
      for(const file of files)this.emitFile({type:'asset',fileName:file.name,source:file.read()})
    }
  }
}
