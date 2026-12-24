import en from '../i18n/en.json'
import es from '../i18n/es.json'
import gl from '../i18n/gl.json'
import pt from '../i18n/pt.json'
import type { Lang } from './types'

export interface CheckoutTexts {
  heading: string
  summary: string
  empty: string
  backToCarta: string
  more: string
  less: string
  pickup: string
  asap: string
  left: string
  closed: string
  details: string
  name: string
  phone: string
  email: string
  notes: string
  payment: string
  payAtPickup: string
  payHelp: string
  payNow: string
  payNowHelp: string
  opening: string
  total: string
  place: string
  sending: string
  done: string
  number: string
  pickupAt: string
  doneHelp: string
  follow: string
  privacyNote: string
  privacyLink: string
  promo: { label: string; apply: string; remove: string; applied: string; discount: string }
  giftCard: {
    label: string
    use: string
    remove: string
    balance: string
    rest: string
    covered: string
    failed: string
  }
  errors: Record<string, string>
}

export const CHECKOUT_TEXTS: Record<Lang, CheckoutTexts> = {
  es: es.checkout,
  gl: gl.checkout,
  en: en.checkout,
  pt: pt.checkout,
}

export const TABLE_TEXTS: Record<Lang, typeof es.table> = {
  es: es.table,
  gl: gl.table,
  en: en.table,
  pt: pt.table,
}
