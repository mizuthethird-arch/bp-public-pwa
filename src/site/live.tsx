import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { fetchAgenda, fetchAnnouncements, fetchHours, fetchIsOpen, fetchPage } from '../content/api'
import { AgendaBoard } from './AgendaBoard'
import { Announcements, HistoriaText, NextEvents } from './content'
import { FooterHours, HoursCard } from './Hours'
import { langOf } from './lang'
import type { Lang } from './types'

const REFRESH_MS = 30_000

/** Runs a refresh now, when the page gets the focus back and every 30 seconds. Answers a function that stops it. */
export function keepFresh(doc: Document, refresh: () => void): () => void {
  const timer = setInterval(refresh, REFRESH_MS)
  const onFocus = (): void => {
    if (doc.visibilityState !== 'hidden') refresh()
  }
  doc.defaultView?.addEventListener('focus', onFocus)
  doc.addEventListener('visibilitychange', onFocus)
  refresh()
  return () => {
    clearInterval(timer)
    doc.defaultView?.removeEventListener('focus', onFocus)
    doc.removeEventListener('visibilitychange', onFocus)
  }
}

async function readHistoria(lang: Lang): Promise<ReactNode> {
  const [es, gl] = await Promise.all([fetchPage('historia', 'es'), fetchPage('historia', 'gl')])
  const historia = { es: es?.body_md ?? null, gl: gl?.body_md ?? null }
  return <HistoriaText historia={historia} lang={lang} />
}

async function readHours(lang: Lang): Promise<ReactNode> {
  const [hours, isOpen] = await Promise.all([fetchHours(), fetchIsOpen()])
  return <HoursCard hours={hours} lang={lang} now={new Date()} isOpen={isOpen} />
}

/** What each live part of the pages draws from the services. */
const PARTS: Record<string, (lang: Lang) => Promise<ReactNode>> = {
  agenda: async (lang) => <AgendaBoard events={await fetchAgenda()} lang={lang} now={new Date()} />,
  'next-events': async (lang) => (
    <NextEvents events={await fetchAgenda()} lang={lang} now={new Date()} />
  ),
  announcements: async (lang) => <Announcements items={await fetchAnnouncements()} lang={lang} />,
  historia: readHistoria,
  hours: readHours,
  'footer-hours': async (lang) => <FooterHours hours={await fetchHours()} lang={lang} />,
}

function hidePast(element: HTMLElement): void {
  for (const event of element.querySelectorAll<HTMLElement>('[data-ends]'))
    event.hidden = Number(event.dataset['ends']) <= Date.now()
}

/** Keeps a prerendered content part up to date. The prerendered text stays while the content service does not answer. */
export function watchContent(element: HTMLElement): (() => void) | null {
  const read = PARTS[element.dataset['island'] ?? '']
  if (read === undefined) return null
  const lang = langOf(element.dataset['lang'])
  let root: Root | null = null
  return keepFresh(element.ownerDocument, () => {
    read(lang)
      .then((content) => {
        root ??= createRoot(element)
        root.render(content)
      })
      .catch(() => hidePast(element))
  })
}
