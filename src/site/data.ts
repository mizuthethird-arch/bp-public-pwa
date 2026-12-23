import { LANGS, type ApiLang } from './lang'
import type { AgendaEvent, Announcement, Dish, Faq, Hours, Lang, SiteData } from './types'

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
async function loadToday(base: string, lang: Lang): Promise<SiteData['today']> {
  const today = await read<{
    date: string
    plato_del_dia: TodayFeature | null
    temporada: TodayFeature[]
    de_la_casa: TodayFeature[]
  }>(base, `/menu/today?locale=${lang}`)
  return {
    date: today.date,
    plato_del_dia: today.plato_del_dia?.dish ?? null,
    temporada: today.temporada.map((feature) => feature.dish),
    de_la_casa: today.de_la_casa.map((feature) => feature.dish),
  }
}

/** The published Historia text of one language, or null when there is none or the service does not answer. */
async function loadHistoria(base: string, lang: ApiLang): Promise<string | null> {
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

/** The opening hours, or null when they cannot be read. */
async function loadHours(base: string): Promise<Hours | null> {
  try {
    return await read<Hours>(base, '/venue/public-hours')
  } catch {
    return null
  }
}

/** The public data the pages are built from, read through the gateway: the menu and today in each language, the rest once. */
export async function loadSiteData(base: string): Promise<Record<Lang, SiteData>> {
  const [venue, agenda, announcements, es, gl, faqs, hours] = await Promise.all([
    read<SiteData['venue']>(base, '/venue'),
    loadAgenda(base),
    loadAnnouncements(base),
    loadHistoria(base, 'es'),
    loadHistoria(base, 'gl'),
    loadFaqs(base),
    loadHours(base),
  ])
  const shared = { venue, agenda, announcements, historia: { es, gl }, faqs, hours }
  const pages = await Promise.all(
    LANGS.map(async (lang) => {
      const [menu, today] = await Promise.all([
        read<SiteData['menu']>(base, `/menu?locale=${lang}`),
        loadToday(base, lang),
      ])
      return [lang, { ...shared, menu, today }]
    }),
  )
  return Object.fromEntries(pages) as Record<Lang, SiteData>
}
