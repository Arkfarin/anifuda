export type Language = 'ru' | 'en';
export type View = 'full'|'compact'|'minimal';
export type Theme = 'dark'|'oled'|'light'|'auto';
export type Options = { lang: Language; theme:Theme; accent:string; view:View; animated:boolean; transparent:boolean; branding:boolean };
export const defaultProfileId='1096819';
export const defaultAccent='ff5833';
export function settings(params: URLSearchParams, browser='ru'):Options {
  const l=(params.get('lang')||'ru').toLowerCase();
  const mode=params.get('view'), theme=params.get('theme'), hex=params.get('accent')?.replace(/^#/,'');
  return {
    lang: (l==='auto'?browser:l).toLowerCase().startsWith('en')?'en':'ru',
    view: mode==='compact'||mode==='minimal'?mode:'full',
    theme:theme==='oled'||theme==='light'||theme==='auto'?theme:'dark',
    accent:hex&&/^[0-9a-f]{6}$/i.test(hex)?hex.toLowerCase():defaultAccent,
    animated: params.get('animated')!=='false', transparent: params.get('transparent')==='true',
    branding: params.get('branding')!=='false',
  }
}
export function address(origin:string, profile:string, opts:Options, variant:View=opts.view){
  const u=new URL(origin);
  u.search='';u.hash='';
  if(profile) u.searchParams.set('profile',profile);
  if(opts.lang==='en')u.searchParams.set('lang','en');
  if(variant!=='full')u.searchParams.set('view',variant);
  if(opts.theme!=='dark')u.searchParams.set('theme',opts.theme);
  if(opts.accent!==defaultAccent)u.searchParams.set('accent',opts.accent);
  if(!opts.animated)u.searchParams.set('animated','false');
  if(opts.transparent&&variant!=='full')u.searchParams.set('transparent','true');
  if(!opts.branding)u.searchParams.set('branding','false');
  return u.href
}
export const number=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
export const idOf=(x:unknown)=>/^\d{1,16}$/.test(String(x))&&Number.isSafeInteger(Number(x))&&Number(x)>0?String(Number(x)):'';
export function parseQuery(raw:string){
  const s=raw.trim().normalize('NFC');
  if(!s||s.length>400)return '';
  if(/^\d+$/.test(s))return idOf(s);
  const link=s.match(/^(?:(?:https?:\/\/)?(?:[\w-]+\.)*anixart(?:-app)?\.(?:com|tv|me|ru|net)\/|\/?)(?:profile|user)\/(\d+)\/?(?:[?#].*)?$/i);
  if(link)return idOf(link[1]);
  const q=s.replace(/^@/,'').trim();
  return q&&q.length<=64&&!/[\u0000-\u001f<>\/?#:\\]/.test(q)?q:'';
}
export const browse=(id:string)=>'https://anixart-app.com/profile/'+id;
export const value=(n:number|null,l:Language)=>n==null?'—':new Intl.NumberFormat(l==='ru'?'ru-RU':'en-US',{useGrouping:'always',maximumFractionDigits:1}).format(n);
export function duration(n:number|null,l:Language){
  if(n===null)return '—';
  const m=Math.floor(n),h=Math.floor(m/60),d=Math.floor(h/24);
  const unit=l==='ru'?[' д',' ч',' мин']:['d','h','m'];
  return d?d+unit[0]+' '+h%24+unit[1]:h?h+unit[1]+' '+m%60+unit[2]:m+unit[2]
}
export function shortDate(n:number,l:Language,month=false){
  if(month&&l==='ru'){const d=new Date(n);return ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][d.getUTCMonth()]+' '+d.getUTCFullYear()}
  return new Date(n).toLocaleDateString(l,month?{month:'long',year:'numeric',timeZone:'UTC'}:{day:'numeric',month:'short',timeZone:'UTC'}).replace(/ г\.|\.$/g,'');
}
export type Title={id:string;ru:string;en:string;image:string;year:string;score:number|null;episodes:number|null;genres:string;lastViewedAt:number;lastEpisode:string;completed:boolean|null};
export type Badge={name:string;image:string;description:string};
export type Identity={id:string;login:string;avatar:string};
export type Taste={name:string;percentage:number};
export type Profile=Identity & {
  private:boolean;hideStats:boolean;description:string;since:number;cover:string;
  friends:number|null;badge:Badge|null;
  counts:(number|null)[];episodes:number|null;time:number|null;favorites:number|null;score:number|null;
  days:{time:number;count:number}[];taste:Taste[][];history:Title[];social:{name:string;url:string}[];
};
export type ProfileResult={profile:Profile}|{choices:Identity[]};
export type ListResult={titles:Title[];pages:number;total:number|null};
export const order=[2,0,1,3,4];
export function allCount(p:Profile){
  return p.counts.includes(null)?null:(p.counts as number[]).reduce((a,b)=>a+b,0)
}
export function metrics(p:Profile,l:Language){
  return [
    {label:l==='ru'?'Просмотрено':'Completed',val:value(p.counts[2],l)},
    {label:l==='ru'?'Эпизоды':'Episodes',val:value(p.episodes,l)},
    {label:l==='ru'?'Время просмотра':'Watch time',val:duration(p.time,l)},
    {label:l==='ru'?'В избранном':'Favorites',val:value(p.favorites,l)}
  ];
}
