import en from '../i18n/en.json'
import es from '../i18n/es.json'
import gl from '../i18n/gl.json'
import pt from '../i18n/pt.json'
import { LEGAL, type LegalPage } from './legal'
import type { Lang, Route } from './types'

export interface SiteTexts {
  siteName: string
  nav: Record<Route, string>
  navLabel: string
  legalLabel: string
  languageLabel: string
  cart: string
  orderCta: string
  house: string
  prices: string
  title: Record<Route, string>
  description: Record<Route, string>
  inicio: {
    tagline: string
    todayTitle: string
    cartaButton: string
    hoyButton: string
    eventsTitle: string
    allEvents: string
    open: string
    closed: string
    ordersOn: string
    ordersOff: string
    visit: string
  }
  carta: {
    heading: string
    allergens: string
    noAllergens: string
    soldOut: string
    add: string
    empty: string
    categories: string
    search: string
    searchPlaceholder: string
    noResults: string
    sheet: string
    pairs: string
    sizes: string
    traces: string
    tracesNote: string
    noInfo: string
    filter: {
      open: string
      title: string
      help: string
      group: string
      close: string
      clear: string
      show: string
      count: string
      without: string
      remove: string
      none: string
      warning: string
      saveError: string
    }
    choices: {
      required: string
      optional: string
      free: string
      tooFew: string
      tooMany: string
    }
    bundles: {
      heading: string
      everyDay: string
      /** From one day to another, only the first day and only the last day. */
      dates: { both: string; from: string; to: string }
      workdays: string
      weekend: string
      days: string[]
    }
    banners: {
      demo: string
      paused: string
      pausedOpen: string
      closed: string
      closedNoTime: string
      closedToday: string
    }
  }
  hoy: { heading: string; dish: string; season: string; house: string; empty: string }
  visitanos: {
    heading: string
    address: string
    phone: string
    map: string
    amenities: string
    noAddress: string
    faqs: string
  }
  agenda: {
    heading: string
    empty: string
    unavailable: string
    capacity: string
    addToCalendar: string
    categories: Record<string, string>
    filter: string
    filters: Record<string, string>
    noneInFilter: string
    rsvp: {
      ask: string
      name: string
      people: string
      less: string
      more: string
      send: string
      help: string
      going: string
      placesLeft: string
      cancel: string
      errors: Record<string, string>
    }
  }
  historia: {
    empty: string
    quote: string
    quoteNote: string
    valuesTitle: string
    values: { title: string; detail: string }[]
    visit: string
  }
  dish: {
    quantity: string
    less: string
    more: string
    added: string
    seeOrder: string
    allergensNote: string
  }
  hours: { heading: string; closed: string; today: string; closures: string }
  amenity: Record<string, string>
  footer: string
}

const forLegalPages = (read: (page: LegalPage) => string): Record<LegalPage, string> => ({
  privacidad: read('privacidad'),
  'aviso-legal': read('aviso-legal'),
  cookies: read('cookies'),
})

function withLegal(lang: Lang, texts: typeof es.site): SiteTexts {
  const legal = LEGAL[lang]
  return {
    ...texts,
    nav: { ...texts.nav, ...forLegalPages((page) => legal[page].title) },
    title: { ...texts.title, ...forLegalPages((page) => `${legal[page].title} · Bar Praza`) },
    description: { ...texts.description, ...forLegalPages((page) => legal[page].description) },
  }
}

export const TEXTS: Record<Lang, SiteTexts> = {
  es: withLegal('es', es.site),
  gl: withLegal('gl', gl.site),
  en: withLegal('en', en.site),
  pt: withLegal('pt', pt.site),
}
