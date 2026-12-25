import en from '../i18n/en.json'
import es from '../i18n/es.json'
import gl from '../i18n/gl.json'
import pt from '../i18n/pt.json'
import type { Lang } from '../site/types'

export interface AccountTexts {
  signInTitle: string
  registerTitle: string
  forgotTitle: string
  resetTitle: string
  askAgain: string
  registerHelp: string
  name: string
  email: string
  password: string
  newPassword: string
  acceptPrivacy: string
  privacyLink: string
  marketing: string
  signIn: string
  register: string
  forgotLink: string
  toRegister: string
  toSignIn: string
  sendLink: string
  linkSent: string
  saveNewPassword: string
  passwordSaved: string
  account: string
  orders: string
  profile: string
  privacy: string
  signOut: string
  back: string
  loading: string
  noOrders: string
  repeat: string
  repeated: string
  dropped: string
  goToCart: string
  phone: string
  language: string
  notifyReady: string
  allergens: string
  save: string
  saved: string
  emailPending: string
  consents: string
  consentMarketing: string
  consentPush: string
  myData: string
  exportHelp: string
  exportData: string
  exportRequested: string
  deleteTitle: string
  deleteHelp: string
  deleteConfirm: string
  deleteWord: string
  deleteButton: string
  deleted: string
  cards: string
  giftCards: string
  noCards: string
  addCard: string
  removeCard: string
  removeCardLabel: string
  cardRemoved: string
  cardsHelp: string
  status: Record<string, string>
  allergenNames: Record<string, string>
  errors: Record<string, string> & { error: string }
}

export const ACCOUNT_TEXTS: Record<Lang, AccountTexts> = {
  es: es.account,
  gl: gl.account,
  en: en.account,
  pt: pt.account,
}

/** The message for an error code, or the general one for a code we do not know. */
export function errorText(texts: AccountTexts, code: string): string {
  return texts.errors[code] ?? texts.errors.error
}
