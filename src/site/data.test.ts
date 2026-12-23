import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSiteData } from './data'
import { FIXTURE } from './fixtures'

afterEach(() => vi.unstubAllGlobals())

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
                ? FIXTURE.today
                : url.endsWith('/events')
                  ? { items: FIXTURE.agenda }
                  : url.endsWith('/faqs')
                    ? { faqs: FIXTURE.faqs }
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
      historia: { es: FIXTURE.historia.es, gl: 'Historia en galego' },
    })
    expect(fetcher.mock.calls.map((call) => call[0]).sort()).toEqual([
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
      url.includes('/events') || url.includes('/pages/') || url.includes('/faqs')
        ? Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) })
        : Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve(
                url.endsWith('/menu')
                  ? FIXTURE.menu
                  : url.endsWith('/menu/today')
                    ? FIXTURE.today
                    : FIXTURE.venue,
              ),
          }),
    )
    const data = await loadSiteData('http://gateway/api/v1')
    expect(data.faqs).toEqual([])
    expect(data.agenda).toBeNull()
    expect(data.historia).toEqual({ es: null, gl: null })
  })

  it('fails when one of them does not answer', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) }),
    )
    await expect(loadSiteData('http://gateway/api/v1')).rejects.toThrow('503')
  })
})
