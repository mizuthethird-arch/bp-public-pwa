import type { Lang } from '../i18n'
import type { Hours } from '../site/types'
import { apiLang } from '../site/lang'

export type Category = 'football' | 'music' | 'special_menu' | 'party'

export interface AgendaEvent {
  id: string
  title: string
  category: Category
  description: string
  starts_at: string
  ends_at: string | null
  location: string | null
  capacity: number | null
  image_url: string | null
  featured: boolean
  rsvp_enabled?: boolean
}

export interface Page {
  slug: string
  locale: Lang
  body_md: string
}

async function read<T>(path: string): Promise<T | null> {
  const response = await fetch(`/api/v1${path}`, { cache: 'no-store' })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`request failed: ${String(response.status)}`)
  return (await response.json()) as T
}

/** The public agenda: published events that have not ended, soonest first. */
export async function fetchAgenda(category?: Category): Promise<AgendaEvent[]> {
  const body = await read<{ items: AgendaEvent[] }>(
    category ? `/events?category=${category}` : '/events',
  )
  return body?.items ?? []
}

/** One published event, or null when there is none with this id. */
export const fetchEvent = (id: string) => read<AgendaEvent>(`/events/${encodeURIComponent(id)}`)

/** The published text of a page in one language, or null when it has none yet. */
export const fetchPage = (slug: string, lang: Lang) =>
  read<Page>(`/pages/${slug}?locale=${apiLang(lang)}`)

/** The opening hours of the week and the special days that come. */
export const fetchHours = () => read<Hours>('/venue/public-hours')

/** If the bar is open now, or undefined when nobody can say. */
export async function fetchIsOpen(): Promise<boolean | undefined> {
  const status = await read<{ open_now: boolean }>('/venue/public-status').catch(() => null)
  return status?.open_now
}

/** Where the calendar file of an event is served. */
export const icsUrl = (id: string) => `/api/v1/events/${encodeURIComponent(id)}.ics`

export interface Announcement {
  id: string
  text_es: string
  text_gl: string
}

/** The announcements switched on that have not ended, newest first. */
export async function fetchAnnouncements(): Promise<Announcement[]> {
  const body = await read<{ items: Announcement[] }>('/announcements')
  return body?.items ?? []
}
