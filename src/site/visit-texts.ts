import en from '../i18n/en.json'
import es from '../i18n/es.json'
import gl from '../i18n/gl.json'
import pt from '../i18n/pt.json'
import type { Lang } from './types'

type Errors = { errors: Record<string, string> }

export const RESERVATION_TEXTS: Record<Lang, typeof es.reservation & Errors> = {
  es: es.reservation,
  gl: gl.reservation,
  en: en.reservation,
  pt: pt.reservation,
}

export const GIFT_CARD_TEXTS: Record<Lang, typeof es.giftCard & Errors> = {
  es: es.giftCard,
  gl: gl.giftCard,
  en: en.giftCard,
  pt: pt.giftCard,
}

export const WAITLIST_TEXTS: Record<Lang, typeof es.waitlist & Errors> = {
  es: es.waitlist,
  gl: gl.waitlist,
  en: en.waitlist,
  pt: pt.waitlist,
}
