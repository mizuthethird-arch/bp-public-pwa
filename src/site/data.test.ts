import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSiteData } from './data'
import { CHOICES_FIXTURE, FIXTURE } from './fixtures'
import { LANGS } from './lang'
import type { Dish } from './types'

const BASE = 'http://gateway/api/v1'
const raxo = CHOICES_FIXTURE.today.plato_del_dia as Dish

const menuIn = (lang: string) => ({
  categories: [{ slug: 'raciones', name: `Raciones ${lang}`, items: [] }],
})
const todayIn = (lang: string) => ({
  date: '2026-12-14',
  plato_del_dia: { note: 'Con pan', dish: { ...raxo, name: `Raxo ${lang}` } },
  temporada: [{ note: null, dish: raxo }],
  de_la_casa: [],
})

/** Answers like the gateway; a path that starts with one of `down` answers 503. */
function gateway(down: string[] = []) {
  const answers: Record<string, unknown> = {
    '/venue': FIXTURE.venue,
    '/events': { items: FIXTURE.agenda },
    '/announcements': { items: FIXTURE.announcements },
    '/venue/faqs': { faqs: FIXTURE.faqs },
    '/venue/public-hours': FIXTURE.hours,
    '/pages/historia?locale=es': { body_md: FIXTURE.historia.es },
    '/pages/historia?locale=gl': { body_md: 'Historia en galego' },
  }
  for (const lang of ['es', 'gl', 'en', 'pt']) {
    answers[`/menu?locale=${lang}`] = menuIn(lang)
    answers[`/menu/today?locale=${lang}`] = todayIn(lang)
  }
  const fetcher = vi.fn((url: string) => {
    const path = url.slice(BASE.length)
    const isDown = !(path in answers) || down.some((start) => path.startsWith(start))
    return Promise.resolve({
      ok: !isDown,
      status: isDown ? 503 : 200,
      json: () => Promise.resolve(answers[path]),
    })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => vi.unstubAllGlobals())

describe('loadSiteData', () => {
  it('reads the menu and today in each language, and the rest once', async () => {
    const fetcher = gateway()
    await loadSiteData(BASE)
    expect(fetcher.mock.calls.map(([url]) => url.slice(BASE.length)).sort()).toEqual([
      '/announcements',
      '/events',
      '/menu/today?locale=en',
      '/menu/today?locale=es',
      '/menu/today?locale=gl',
      '/menu/today?locale=pt',
      '/menu?locale=en',
      '/menu?locale=es',
      '/menu?locale=gl',
      '/menu?locale=pt',
      '/pages/historia?locale=es',
      '/pages/historia?locale=gl',
      '/venue',
      '/venue/faqs',
      '/venue/public-hours',
    ])
  })

  it('gives each language its menu and the dishes of today without their notes', async () => {
    gateway()
    const data = await loadSiteData(BASE)
    expect(Object.keys(data).sort()).toEqual([...LANGS].sort())
    for (const lang of LANGS) {
      expect(data[lang]).toEqual({
        menu: menuIn(lang),
        today: {
          date: '2026-12-14',
          plato_del_dia: { ...raxo, name: `Raxo ${lang}` },
          temporada: [raxo],
          de_la_casa: [],
        },
        venue: FIXTURE.venue,
        agenda: FIXTURE.agenda,
        announcements: FIXTURE.announcements,
        faqs: FIXTURE.faqs,
        hours: FIXTURE.hours,
        historia: { es: FIXTURE.historia.es, gl: 'Historia en galego' },
      })
    }
  })

  it('has no hours when they cannot be read', async () => {
    gateway(['/venue/public-hours'])
    expect((await loadSiteData(BASE)).es.hours).toBeNull()
  })

  it('keeps today without a dish of the day', async () => {
    const fetcher = gateway()
    const answer = fetcher.getMockImplementation() as (url: string) => Promise<object>
    fetcher.mockImplementation((async (url: string) =>
      url.includes('/menu/today')
        ? { ok: true, status: 200, json: () => Promise.resolve(FIXTURE.today) }
        : answer(url)) as never)
    expect((await loadSiteData(BASE)).en.today).toEqual(FIXTURE.today)
  })

  it('still builds the site when the content service does not answer', async () => {
    gateway(['/events', '/pages/', '/announcements', '/venue/faqs'])
    const data = await loadSiteData(BASE)
    expect(data.pt.agenda).toBeNull()
    expect(data.en.historia).toEqual({ es: null, gl: null })
    expect(data.gl.announcements).toEqual([])
    expect(data.en.faqs).toEqual([])
  })

  it.each(['/menu?locale=pt', '/menu/today?locale=en', '/venue'])(
    'fails when %s does not answer',
    async (path) => {
      gateway([path])
      await expect(loadSiteData(BASE)).rejects.toThrow('503')
    },
  )
})
