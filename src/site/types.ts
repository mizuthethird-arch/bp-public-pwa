export type Lang = 'es' | 'gl' | 'en' | 'pt'

export interface Allergen {
  code: string
  name: string
  may_contain: boolean
}

export interface Modifier {
  id: string
  name: string
  price_delta_cents: number
  allergens?: Allergen[]
  allergens_confirmed?: boolean
}

export interface ModifierGroup {
  id: string
  name: string
  min_choices: number
  max_choices: number
  modifiers: Modifier[]
}

export interface BundleOption extends Modifier {
  variant_id: string
  is_available: boolean
}

export interface Bundle {
  id: string
  name: string
  description: string | null
  price_cents: number
  /** ISO weekdays: 1 is Monday. */
  days: number[]
  starts_at: string
  ends_at: string
  /** The first and the last day on sale, YYYY-MM-DD. */
  starts_on?: string | null
  ends_on?: string | null
  courses: { name: string; options: BundleOption[] }[]
}

/** A lower price in Madrid time: the start is included and the end is not. */
export interface PriceOffer {
  price_cents: number
  /** ISO weekdays: 1 is Monday. */
  days: number[]
  starts_at: string
  ends_at: string
  channels: string[]
}

export interface Size {
  id: string
  name: string
  price_cents: number
  offers?: PriceOffer[]
}

export interface Dish {
  id: string
  name: string
  description: string | null
  badge: string | null
  photo_url: string | null
  photo_thumb_url: string | null
  variants: Size[]
  prices_cents: number[]
  is_available: boolean
  sold_out_reason: string | null
  allergens: Allergen[]
  allergens_confirmed?: boolean
  pairs_with: string[]
  modifier_groups?: ModifierGroup[]
}

export interface Menu {
  categories: { slug: string; name: string; items: Dish[] }[]
  bundles?: Bundle[]
}

export interface Today {
  date: string
  plato_del_dia: Dish | null
  temporada: Dish[]
  de_la_casa: Dish[]
}

export interface Venue {
  name: string
  address_line: string | null
  postal_code: string | null
  city: string | null
  country: string
  lat: number | null
  lng: number | null
  phone_e164: string | null
  maps_url: string | null
  instagram_url: string | null
  facebook_url: string | null
  default_locale: string
  timezone: string
  amenities: { key: string; value_text: string | null }[]
}

export type AgendaCategory = 'football' | 'music' | 'special_menu' | 'party'

export interface AgendaEvent {
  id: string
  title: string
  category: AgendaCategory
  description: string
  starts_at: string
  ends_at: string | null
  location: string | null
  capacity: number | null
  image_url: string | null
  /** True when the guests can sign up. */
  rsvp_enabled?: boolean
}

export interface Announcement {
  id: string
  text_es: string
  text_gl: string
}

export interface Faq {
  locale: string
  question: string
  answer: string
}

export interface DayHours {
  weekday: number
  is_open: boolean
  opens_at: string | null
  closes_at: string | null
  second_opens_at: string | null
  second_closes_at: string | null
}

export interface Hours {
  weekly: DayHours[]
  closures: {
    date: string
    closed_all_day: boolean
    opens_at: string | null
    closes_at: string | null
  }[]
}

export interface SiteData {
  menu: Menu
  today: Today
  venue: Venue
  hours: Hours | null
  agenda: AgendaEvent[] | null
  announcements: Announcement[]
  historia: Record<'es' | 'gl', string | null>
  faqs: Faq[]
}

export type Route =
  | 'inicio'
  | 'carta'
  | 'hoy'
  | 'visitanos'
  | 'agenda'
  | 'historia'
  | 'reservar'
  | 'tarjeta-regalo'
  | 'pedir'
  | 'pedido'
  | 'cuenta'
  | 'entrar'
  | 'restablecer'
  | 'privacidad'
  | 'aviso-legal'
  | 'cookies'
