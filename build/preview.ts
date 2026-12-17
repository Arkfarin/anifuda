import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {openSync,type Font} from 'fontkit'
import {Resvg} from '@resvg/resvg-js'
import {brand,copy} from '../lib/brand'

const fromPackage=createRequire(import.meta.url)
export const width=1200,height=630

// Use the same font subsets and logo as the application. The finished PNG
// contains no profile media, account identifiers or external font references.
export function preview(){
  const fonts=['latin','cyrillic'].map(subset=>openSync(fromPackage.resolve(
    '@fontsource-variable/geist/files/geist-'+subset+'-wght-normal.woff2'
  )) as Font)
  const logo=readFileSync('public/favicon.svg','utf8')
  function line(text:string,x:number,y:number,size:number,fill:string,weight=0,tracking=0){
    let output=''
    for(const run of text.match(/[А-Яа-яЁё]+|[^А-Яа-яЁё]+/g)||[]){
      const font=fonts[/[А-Яа-яЁё]/.test(run)?1:0]
      const scale=size/font.unitsPerEm
      const {glyphs,positions}=font.layout(run)
      for(const [i,glyph] of glyphs.entries()){
        const {xOffset,yOffset,xAdvance}=positions[i]
        const path=glyph.path.toSVG()
        if(path)output+='<path d="'+path+'" transform="translate('+(x+xOffset*scale)+' '+(y-yOffset*scale)+') scale('+scale+' '+(-scale)+')"/>'
        x+=xAdvance*scale+tracking
      }
    }
    return '<g fill="'+fill+'" stroke="'+fill+'" stroke-width="'+weight+'">'+output+'</g>'
  }
  const artwork=logo.replace('<svg ','<svg x="778" y="167" width="315" height="285" ')
  const grid=[60,1140].flatMap(x=>[60,570].map(y=>'<path d="M'+(x-11)+' '+y+'h22m-11 -11v22" stroke="#878787" stroke-width="2"/>')).join('')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'">'+
    '<rect width="100%" height="100%" fill="#0a0a0a"/>'+
    '<path d="M0 60h1200M0 570h1200M60 0v630M1140 0v630" stroke="#353535" stroke-width="2"/>'+
    grid+artwork+line(brand,119,314,142,'#fafafa',26,-6)+line(copy.ru.tagline,126,394,43,'#bdbdbd',3,-1.1)+'</svg>'
  return new Resvg(svg).render().asPng()
}
