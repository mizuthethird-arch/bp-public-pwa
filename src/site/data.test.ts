import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSiteData } from './data'
import { FIXTURE } from './fixtures'
import type { Dish } from './types'

afterEach(() => vi.unstubAllGlobals())

const dish = FIXTURE.menu.categories[0]?.items[0] as Dish
/** What GET /menu/today answers: each dish comes inside a feature with its note. */
const TODAY = {
  date: '2026-12-14',
  plato_del_dia: { note: 'Con pan', dish },
  temporada: [{ note: null, dish }],
  de_la_casa: [],
}

describe('loadSiteData', () => {
  it('reads the menu, today and the venue from the gateway', async () => {
    const fetcher = vi.fn((url: string) =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve(
            url.endsWith('/menu')
              ? FIXTURE.menu
              : url.endsWith('/menu/today')
                ? TODAY
                : url.endsWith('/announcements')
                  ? { items: FIXTURE.announcements }
                  : url.endsWith('/faqs')
                    ? { faqs: FIXTURE.faqs }
                    : url.endsWith('/events')
                      ? { items: FIXTURE.agenda }
                      : url.includes('locale=es')
                        ? { body_md: FIXTURE.historia.es }
                        : url.includes('locale=gl')
                          ? { body_md: 'Historia en galego' }
                          : FIXTURE.venue,
          ),
      }),
    )
    vi.stubGlobal('fetch', fetcher)
    expect(await loadSiteData('http://gateway/api/v1')).toEqual({
      ...FIXTURE,
      today: { date: '2026-12-14', plato_del_dia: dish, temporada: [dish], de_la_casa: [] },
      historia: { es: FIXTURE.historia.es, gl: 'Historia en galego' },
    })
    expect(fetcher.mock.calls.map((call) => call[0]).sort()).toEqual([
      'http://gateway/api/v1/announcements',
      'http://gateway/api/v1/events',
      'http://gateway/api/v1/menu',
      'http://gateway/api/v1/menu/today',
      'http://gateway/api/v1/pages/historia?locale=es',
      'http://gateway/api/v1/pages/historia?locale=gl',
      'http://gateway/api/v1/venue',
      'http://gateway/api/v1/venue/faqs',
    ])
  })

  it('still builds the site when the content service does not answer', async () => {
    vi.stubGlobal('fetch', (url: string) =>
      /\/(events|pages|announcements|faqs)/.test(url)
        ? Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) })
        : Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve(
                url.endsWith('/menu')
                  ? FIXTURE.menu
                  : url.endsWith('/menu/today')
                    ? TODAY
                    : FIXTURE.venue,
              ),
          }),
    )
    const data = await loadSiteData('http://gateway/api/v1')
    expect(data.faqs).toEqual([])
    expect(data.agenda).toBeNull()
    expect(data.announcements).toEqual([])
    expect(data.historia).toEqual({ es: null, gl: null })
  })

  it('fails when one of them does not answer', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) }),
    )
    await expect(loadSiteData('http://gateway/api/v1')).rejects.toThrow('503')
  })
})
