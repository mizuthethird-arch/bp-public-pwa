import { act } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIXTURE } from './fixtures'
import { mountIslands } from './islands'
import { watchContent } from './live'
import { PageBody } from './pages'
import type { AgendaEvent, Lang, Route } from './types'

const NOW = new Date('2026-12-14T10:00:00.000Z')
const EVENT = (FIXTURE.agenda as AgendaEvent[])[1] as AgendaEvent
let answers: Record<string, unknown>
const stops: (() => void)[] = []

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  answers = {}
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const answer = answers[url]
      if (answer === 'down') return Promise.resolve({ ok: false, status: 503 })
      return Promise.resolve(
        answer === undefined
          ? { ok: false, status: 404 }
          : { ok: true, status: 200, json: () => Promise.resolve(answer) },
      )
    }),
  )
})
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(route: Route, lang: Lang = 'es'): Promise<void> {
  document.body.innerHTML = renderToStaticMarkup(
    <PageBody route={route} lang={lang} data={FIXTURE} now={NOW} />,
  )
  for (const element of document.querySelectorAll<HTMLElement>('[data-island]')) {
    const stop = watchContent(element)
    if (stop !== null) stops.push(stop)
  }
  await tick()
}
const text = () => document.body.textContent

describe('watchContent', () => {
  it('shows an event published after the page was built, and drops one taken off', async () => {
    answers['/api/v1/events'] = { items: [{ ...EVENT, id: 'n', title: 'Noche de quiz' }] }
    await open('agenda')
    expect(text()).toContain('Noche de quiz')
    expect(text()).not.toContain('Celta - Depor')
    answers['/api/v1/events'] = { items: [] }
    await tick(30_000)
    expect(text()).toContain('No hay eventos próximos')
  })

  it('keeps the built page while the content service is down, without the events that ended', async () => {
    answers['/api/v1/events'] = 'down'
    await open('agenda')
    const event = document.getElementById('evento-e-1') as HTMLElement
    expect(event.hidden).toBe(false)
    vi.setSystemTime(new Date('2026-12-18T21:00:00.000Z'))
    await tick(30_000)
    expect(event.hidden).toBe(true)
    expect((document.getElementById('evento-e-2') as HTMLElement).hidden).toBe(false)
  })

  it('refreshes the announcements and the next events of the home page', async () => {
    answers['/api/v1/events'] = { items: [{ ...EVENT, title: 'Noche de quiz' }] }
    answers['/api/v1/announcements'] = {
      items: [{ id: 'a', text_es: 'Cerrado', text_gl: '<img src=x>' }],
    }
    await open('inicio', 'gl')
    expect(text()).toContain('Noche de quiz')
    expect(text()).toContain('<img src=x>')
    expect(document.querySelector('img')).toBeNull()
  })

  it('refreshes the Historia text, with the Spanish one while there is no Galician one', async () => {
    answers['/api/v1/pages/historia?locale=es'] = { body_md: '# Historia nueva' }
    await open('historia', 'gl')
    expect(document.querySelector('[lang="es"] h1')?.textContent).toBe('Historia nueva')
    answers['/api/v1/pages/historia?locale=gl'] = { body_md: '# Historia en galego' }
    await tick(30_000)
    expect(document.querySelector('h1')?.textContent).toBe('Historia en galego')
    expect(document.querySelector('[lang="es"]')).toBeNull()
  })

  it.each(['en', 'pt'] as const)('refreshes the Spanish texts on the %s pages', async (lang) => {
    answers['/api/v1/pages/historia?locale=es'] = { body_md: '# Historia nueva' }
    await open('historia', lang)
    expect(document.querySelector('[lang="es"] h1')?.textContent).toBe('Historia nueva')
    answers['/api/v1/announcements'] = {
      items: [{ id: 'a', text_es: 'Cerrado', text_gl: 'Pechado' }],
    }
    await open('inicio', lang)
    expect(document.querySelector('.banner[lang="es"]')?.textContent).toBe('Cerrado')
  })

  it('says it when no language has a text any more', async () => {
    await open('historia')
    expect(text()).toContain('Todavía no hay texto')
  })

  it('leaves an island it does not know alone', () => {
    const element = document.createElement('div')
    expect(watchContent(element)).toBeNull()
    element.dataset['island'] = 'other'
    expect(watchContent(element)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('starts with the other islands of the page', async () => {
    answers['/api/v1/events'] = { items: [{ ...EVENT, title: 'Noche de quiz' }] }
    document.body.innerHTML = '<div data-island="agenda" data-lang="es"></div>'
    mountIslands(document)
    await tick()
    expect(text()).toContain('Noche de quiz')
    vi.clearAllTimers()
  })
})
