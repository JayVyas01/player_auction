import en from './locales/en.json'
import hi from './locales/hi.json'
import gu from './locales/gu.json'

export type Lang = 'en' | 'hi' | 'gu'
export const languages: Record<Lang, string> = { en: 'English', hi: 'हिन्दी', gu: 'ગુજરાતી' }

const dictionaries: Record<Lang, Record<string, string>> = { en, hi, gu }

function savedLang(): Lang {
  try {
    const l = localStorage.getItem('lang')
    if (l && l in dictionaries) return l as Lang
  } catch {}
  return 'en'
}

export const i18n = $state({ lang: savedLang() })

export function setLang(lang: Lang) {
  i18n.lang = lang
  try { localStorage.setItem('lang', lang) } catch {}
  document.documentElement.lang = lang
}

export function t(key: string, params: Record<string, string | number> = {}): string {
  const text = dictionaries[i18n.lang][key] ?? en[key as keyof typeof en] ?? key
  return text.replace(/\{(\w+)\}/g, (_, p) => String(params[p] ?? `{${p}}`))
}
