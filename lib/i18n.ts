import en from '../locales/en'
import ru from '../locales/ru'
import type { Language } from './profile'

export const messages=(language: Language) => language==='ru'? ru:en
