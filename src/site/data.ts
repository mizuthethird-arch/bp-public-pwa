import type { AgendaEvent, Announcement, Dish, Faq, Lang, SiteData } from './types'

async function read<T>(base: string, path: string): Promise<T> {
  const response = await fetch(`${base}${path}`)
  if (!response.ok) throw new Error(`${path} answered ${String(response.status)}`)
  return (await response.json()) as T
}

/** The published events, or null when the content service does not answer. */
async function loadAgenda(base: string): Promise<AgendaEvent[] | null> {
  try {
    return (await read<{ items: AgendaEvent[] }>(base, '/events')).items
  } catch {
    return null
  }
}

/** The announcements switched on, or none when the content service does not answer. */
async function loadAnnouncements(base: string): Promise<Announcement[]> {
  try {
    return (await read<{ items: Announcement[] }>(base, '/announcements')).items
  } catch {
    return []
  }
}

interface TodayFeature {
  dish: Dish
}

/** The dishes of today: the menu service answers each one with its note. */
async function loadToday(base: string): Promise<SiteData['today']> {
  const today = await read<{
    date: string
    plato_del_dia: TodayFeature | null
    temporada: TodayFeature[]
    de_la_casa: TodayFeature[]
  }>(base, '/menu/today')
  return {
    date: today.date,
    plato_del_dia: today.plato_del_dia?.dish ?? null,
    temporada: today.temporada.map((feature) => feature.dish),
    de_la_casa: today.de_la_casa.map((feature) => feature.dish),
  }
}

/** The published Historia text of one language, or null when there is none or the service does not answer. */
async function loadHistoria(base: string, lang: Lang): Promise<string | null> {
  try {
    return (await read<{ body_md: string }>(base, `/pages/historia?locale=${lang}`)).body_md
  } catch {
    return null
  }
}

/** The published questions of the bar in every language, or none when they cannot be read. */
async function loadFaqs(base: string): Promise<Faq[]> {
  try {
    return (await read<{ faqs: Faq[] }>(base, '/venue/faqs')).faqs
  } catch {
    return []
  }
}

/** The public data the pages are built from: the menu, today, the venue and the content, read through the gateway. */
export async function loadSiteData(base: string): Promise<SiteData> {
  const [menu, today, venue, agenda, announcements, es, gl, faqs] = await Promise.all([
    read<SiteData['menu']>(base, '/menu'),
    loadToday(base),
    read<SiteData['venue']>(base, '/venue'),
    loadAgenda(base),
    loadAnnouncements(base),
    loadHistoria(base, 'es'),
    loadHistoria(base, 'gl'),
    loadFaqs(base),
  ])
  return { menu, today, venue, agenda, announcements, historia: { es, gl }, faqs }
}
