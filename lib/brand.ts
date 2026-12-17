export const brand='AniFuda'
export const slug=brand.toLowerCase()
export const sourceUrl='https://github.com/arkfarin/'+slug
export const profileTitle=(login:string)=>login+' · '+brand

export const copy={
  ru:{
    title:brand+' — визитная карточка и статистика профиля Anixart',
    tagline:'Визитка профиля Anixart',
    description:'Найдите профиль Anixart по нику, ID или ссылке. Поделитесь библиотекой, оценками и статистикой просмотров аниме в одной визитке или скачайте карточку в PNG и SVG.',
    footer:' — визитная карточка вашего профиля Anixart. Делитесь библиотекой, оценками и статистикой просмотров по одной ссылке.',
    disclaimer:'Проект не связан с Anixart и его разработчиками из SwiftSoft Team.'
  },
  en:{
    title:brand+' — Anixart profile card and anime stats',
    tagline:'Anixart profile card',
    description:'Find an Anixart profile by name, ID or link. Share your anime library, ratings and watch stats with one link or download your card as a PNG or SVG.',
    footer:' is a shareable card for your Anixart profile. Share your anime library, ratings and watch stats with one link.',
    disclaimer:'AniFuda is an independent project. It is not affiliated with Anixart or its developers at SwiftSoft Team.'
  }
}

export const indexPolicy='index, follow, max-image-preview:large, max-snippet:-1'
