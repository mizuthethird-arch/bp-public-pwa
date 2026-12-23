import type { Lang } from './types'

/** The languages of the content, orders and customers services. */
export type ApiLang = 'es' | 'gl'

export const LANGS: Lang[] = ['es', 'gl', 'en', 'pt']

/** The language a page names, or Spanish for anything else. */
export const langOf = (value: string | undefined): Lang =>
  LANGS.find((lang) => lang === value) ?? 'es'

/** Where the pages of a language start: nothing for Spanish, "/gl" for Galician. */
export const prefixOf = (lang: Lang): string => (lang === 'es' ? '' : `/${lang}`)

/** The language to ask the services for, which know only Spanish and Galician. */
export const apiLang = (lang: Lang): ApiLang => (lang === 'gl' ? 'gl' : 'es')
