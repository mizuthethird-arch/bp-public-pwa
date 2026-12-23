import type { AgendaEvent, Faq, Lang, SiteData } from './types'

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
  const [menu, today, venue, agenda, es, gl, faqs] = await Promise.all([
    read<SiteData['menu']>(base, '/menu'),
    read<SiteData['today']>(base, '/menu/today'),
    read<SiteData['venue']>(base, '/venue'),
    loadAgenda(base),
    loadHistoria(base, 'es'),
    loadHistoria(base, 'gl'),
    loadFaqs(base),
  ])
  return { menu, today, venue, agenda, historia: { es, gl }, faqs }
}
