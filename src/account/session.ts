import type { Lang } from '../site/types'

const prefix = (lang: Lang) => (lang === 'gl' ? '/gl' : '')

/** A return path that stays on this site; anything else goes to the account page. */
export function safeReturn(value: string | null, lang: Lang): string {
  if (value === null || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return `${prefix(lang)}/cuenta`
  }
  return value
}

/** The sign-in page that sends the customer back to where they were. */
export function signInUrl(lang: Lang, returnTo: string): string {
  return `${prefix(lang)}/entrar?next=${encodeURIComponent(returnTo)}`
}

export function accountUrl(lang: Lang): string {
  return `${prefix(lang)}/cuenta`
}

/** Removes every value this site keeps in the browser: the cart, the last order and anything else. */
export function clearCustomerData(...stores: Pick<Storage, 'clear'>[]): void {
  for (const store of stores) store.clear()
}
