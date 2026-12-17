import {idOf,defaultProfileId} from './profile'

export const pinKey='anifuda.pinnedProfile'
export function readPin(){
  try{return idOf(window.localStorage.getItem(pinKey))}
  catch{return ''}
}
export function savePin(id:string){
  try{
    if(id==='')window.localStorage.removeItem(pinKey)
    else if(idOf(id))window.localStorage.setItem(pinKey,idOf(id))
    else return false
    return true
  }catch{return false}
}
export function resolveId(current:string|null,pinned:string,embed:boolean){
  return current??((!embed&&idOf(pinned))||defaultProfileId)
}
