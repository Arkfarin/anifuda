import {dayTime} from './activity'
import {Anixart, AnixApiError, HttpError, BookmarkType, BookmarkSortType, DefaultResult, ReleaseCategory} from 'anixapi'
import type {Endpoints} from '../build/endpoints';
import {idOf,number} from './profile';
import type {Profile,Title,ListResult,Badge} from './profile';

type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==='object'&&!Array.isArray(v)?v as Obj:{};
const arr=(v:unknown):Obj[]=>Array.isArray(v)?v.slice(0,500).map(obj):[];
const str=(x:unknown,n=100)=>typeof x==='string'?x.trim().slice(0,n):'';
const flag=(x:unknown)=>x===true||x===1||x==='true';
export function asset(x:unknown){
  try{
    const u=new URL(str(x,2048));
    if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}$/i.test(u.hostname))return u.href;
  }catch{}
  return ''
}
function stamp(x:unknown){
  if(typeof x!=='number'&&!(typeof x==='string'&&/^\d+$/.test(x)))return 0
  const n=number(Number(x))||0;
  return n>0&&n<1e13?(n>1e11?n:n*1000):0;
}
function completedStatus(value:unknown){
  // A release's broadcast status and is_viewed do not describe the profile's list.
  if(!/^[1-5]$/.test(String(value)))return null
  return Number(value)===BookmarkType.Completed
}
function lastEpisode(t:Obj){
  const episode=obj(t.last_view_episode)
  const category=obj(t.category)
  const name=str(episode.name).replace(/\s+/g,' ')
  if(Number(category.id??t.category_id)===ReleaseCategory.Movie||/^(фильм|movie)$/i.test(str(category.name)))return ''
  if(/^(смотреть онлайн|watch online)$/i.test(name))return ''
  // A special or fractional episode can have a different name and playlist position.
  return name||idOf(episode.position)
}
function watchType(t: Obj): Profile['history'][number]['watchType'] {
  const name=str(obj(t.last_view_episode).name).replace(/\s+/g,' ')
  if(/^(смотреть онлайн|watch online)$/i.test(name)) return 'online'
  if(/^(?:\d+(?:[.,]\d+)?\s*(?:серия|episode)|(?:серия|episode)\s*\d+(?:[.,]\d+)?)$/i.test(name)) return 'episode'
  return 'other'
}
function titles(data:unknown):Title[]{
  return arr(data).map(t=>{
    const release=obj(t.release)
    const source=release.id?{...release,...t,id:release.id}:t
    return {
      id:idOf(source.id),ru:str(source.title_ru,200)||str(source.title_original,200),en:str(source.title_original,200)||str(source.title_ru,200),
      image:asset(source.image)||asset(source.poster),year:str(String(source.year||''),8),genres:str(source.genres,300),
      episodes:number(source.episodes_total),score:number(t.my_vote??t.your_vote??release.my_vote??release.your_vote),
      lastViewedAt:stamp(source.last_view_timestamp),lastEpisode:lastEpisode(source),watchType:watchType(source),completed:completedStatus(source.profile_list_status)
    }
  }).filter(t=>t.id&&t.ru)
}
function social(p:Obj){
  const list=[];
  for (const [field,name,domain] of [['vk_page','VK','vk.com'],['tg_page','Telegram','t.me'],['inst_page','Instagram','instagram.com'],['tt_page','TikTok','tiktok.com']]){
    const handle=str(p[field],300).replace(/^https?:\/\/(?:www\.)?/,'').replace(new RegExp('^'+domain.replace('.','\\.')+'/'),'').replace(/^@/,'').replace(/\/$/,'');
    if(/^[a-zA-Z0-9_.-]{2,64}$/.test(handle)&&handle!=='..')list.push({name,url:'https://'+domain+'/'+(domain==='tiktok.com'?'@':'')+handle})
  }
  return list
}
export class Problem extends Error {
  constructor(public status:number,public reason=''){super('Anixart '+status)}
}
function activeBadge(p:Obj):Badge|null{
  const b=p.badge?obj(p.badge):arr(p.badges_preview).find(b=>flag(b.is_selected))??{}
  const preview=asset(b.image_preview_url)||asset(p.badge_preview_url)
  // Older profile responses may only include an image size or a flat badge URL.
  const image=preview||[b.image_medium_url,b.image_small_url,b.image_url,b.badge_url,p.badge_url]
    .map(asset).find(url=>/\.(?:png|webp|avif|jpe?g)$/i.test(url.split(/[?#]/,1)[0]))
  return image?{name:str(b.name)||str(p.badge_name),description:str(b.description,500),image}:null
}
export function normalize(raw:unknown):Profile{
  const p=obj(raw),id=idOf(p.id),login=str(p.login,64);
  if(flag(p.is_deleted))throw new Problem(410);
  if(!id||!login)throw new Problem(502);
  const closed=[p.is_private,p.is_blocked,p.is_me_blocked].some(flag);
  const hideStats=closed||flag(p.is_stats_hidden),hideCounts=closed||flag(p.is_counts_hidden);
  const count=(key:string)=>hideStats?null:number(p[key]);
  const days=hideStats?[]:arr(p.watch_dynamics).map(d=>({time:dayTime(stamp(d.timestamp),d.day), count:number(d.count)??-1})).filter(d=>d.time>0&&d.count>=0).sort((a,b)=>a.time-b.time);
  return {
    id,login,avatar: asset(p.avatar),is_online: p.is_online===true,private: closed,hideStats,
    description:closed?'':str(p.status,1000),since:closed?0:stamp(p.register_date),
    cover:!closed&&flag(p.theme_enabled)?asset(p.theme_background_url):'',
    badge:closed?null:activeBadge(p),friends:hideCounts?null:number(p.friend_count),
    score:!closed&&typeof p.rating_score==='number'&&Number.isFinite(p.rating_score)?p.rating_score:null,
    counts:['watching','plan','completed','hold_on','dropped'].map(k=>count(k+'_count')),
    episodes:count('watched_episode_count'),time:count('watched_time'),favorites:count('favorite_count'),days,
    taste:['preferred_genres','preferred_themes','preferred_audiences'].map(k=>hideStats?[]:arr(p[k]).map(t=>({name:str(t.name),percentage:number(t.percentage)??0})).filter(t=>t.name)),
    history:hideStats?[]:titles(p.history),
    social:closed||flag(p.is_social_hidden)?[]:social(p)
  }
}
// Public endpoints only. No session, API key or intermediate server.
const api:Endpoints=new Anixart().endpoints
const options=(signal?:AbortSignal)=>({signal,timeoutMs:15000,throwOnApiError:true})

async function request<T extends {code:number}>(run:()=>Promise<T>):Promise<T>{
  try{
    const data=await run()
    if(data?.code!==DefaultResult.Ok)throw new Problem(502)
    return data
  }catch(e){
    const status=e instanceof HttpError?e.status:e instanceof AnixApiError?e.code??e.httpStatus:undefined
    if(status===2||status===404)throw new Problem(404)
    if(status===429||status===410)throw new Problem(status)
    if(status===401||status===402||status===403)throw new Problem(403)
    throw new Problem(502)
  }
}

export async function getCover(p:Profile,signal?:AbortSignal){
  if(p.private)return ''
  const available=(c:Obj)=>![c.is_deleted,c.is_blocked,c.is_perm_blocked].some(flag)
    && (!c.blog_profile_id||idOf(c.blog_profile_id)===p.id)
  try{
    const result=await request(()=>api.channel.blog(Number(p.id),options(signal)))
    const blog=obj(result.channel)
    if(!available(blog))return p.cover
    const url=asset(blog.cover)
    if(url)return url
    const id=idOf(blog.id)||idOf(obj(result).channel_id)
    if(!id||signal?.aborted)return p.cover
    const details=await request(()=>api.channel.channel(Number(id),options(signal)))
    const channel=obj(details.channel)
    if(available(channel)&&idOf(channel.id)===id)return asset(channel.cover)||p.cover
  }catch{ /* A channel is optional. Keep the public theme if present. */ }
  return p.cover
}

export async function lookup(raw:string,signal?:AbortSignal):Promise<Profile>{
  const id=idOf(raw.trim())
  if(!id)throw new Problem(400)
  signal?.throwIfAborted()
  const res=await request(()=>api.profile.byId(Number(id),options(signal)))
  if(!res.profile)throw new Problem(404)
  const profile=normalize(res.profile)
  if(profile.id!==id)throw new Problem(502)
  return profile
}
// Share first pages across tabs for the lifetime of this profile snapshot.
const firstPages=new WeakMap<Profile,Map<number,ListResult>>()
export async function listing(p:Profile,section:number,page:number,signal?:AbortSignal,sort=BookmarkSortType.NewToOldAddTime):Promise<ListResult>{
  const id=idOf(p.id)
  if(!id||!Number.isInteger(section)||section<1||section>6||!Number.isInteger(page)||page<0||page>9999)throw new Problem(400)
  if(p.private||p.hideStats)throw new Problem(403)
  signal?.throwIfAborted()
  const cacheable=page===0&&sort===BookmarkSortType.NewToOldAddTime
  const cached=cacheable&&firstPages.get(p)?.get(section)
  if(cached)return cached
  const res=section===6
    ?await request(()=>api.profileReleaseVote.allReleaseVoted(Number(id),page,{sort:1},options(signal)))
    :await request(()=>api.profileList.profileListByProfile(Number(id),section,page,{sort},options(signal)))
  // Votes use 0 for total_page_count and a running count, even on full pages.
  const reported=number(res.total_page_count)
  const total=number(res.total_count)
  const hasMore=!reported&&(section===6||total==null)&&res.content?.length===25
  // profile/list returns the last zero-based index on some versions.
  const pages=section!==6&&total!=null?Math.max(1,reported??0,Math.ceil(total/25)):reported||page+(hasMore?2:1)
  const result={titles:titles(res.content),pages,total:hasMore?null:total}
  if(cacheable&&!signal?.aborted){
    const cache=firstPages.get(p)??new Map<number,ListResult>()
    cache.set(section,result)
    firstPages.set(p,cache)
  }
  return result
}
