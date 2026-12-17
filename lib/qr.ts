import {renderSVG} from 'uqr'

export function profileQR(url:string){
  const pixelSize=16
  let side=0
  const svg=renderSVG(url,{ecc:'M',border:4,pixelSize,onEncoded:qr=>{side=qr.size*pixelSize}})
  return {svg:svg.replace('<svg ','<svg width="'+side+'" height="'+side+'" '),side}
}
