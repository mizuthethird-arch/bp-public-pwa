import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { agendaJson } from './document'
import { FIXTURE } from './fixtures'
import { PageBody, pathOf } from './pages'
import type { AgendaEvent, SiteData } from './types'

const html = (route: 'agenda' | 'historia', data: SiteData, lang: 'es' | 'gl' = 'es') =>
  renderToStaticMarkup(<PageBody route={route} lang={lang} data={data} />)

describe('paths', () => {
  it('serves both pages in each language', () => {
    expect(pathOf('agenda', 'es')).toBe('/agenda')
    expect(pathOf('historia', 'gl')).toBe('/gl/historia')
  })
})

describe('the agenda page', () => {
  it('lists the events soonest first with their Madrid date and time', () => {
    const page = html('agenda', FIXTURE)
    expect(page.indexOf('Celta - Depor')).toBeLessThan(page.indexOf('Música en directo'))
    expect(page).toContain('20:00')
    expect(page).toContain('Terraza')
  })

  it('shows the event image only when it is served from the same site', () => {
    const page = html('agenda', FIXTURE)
    expect(page).toContain('src="/media/uploads/e-2.webp"')
    expect(page).not.toContain('evil.example')
  })

  it('shows the empty state when there are no events', () => {
    expect(html('agenda', { ...FIXTURE, agenda: [] })).toContain('No hay eventos próximos')
    expect(html('agenda', { ...FIXTURE, agenda: [] }, 'gl')).toContain('Non hai eventos')
  })

  it('shows a neutral error when the content service did not answer', () => {
    const page = html('agenda', { ...FIXTURE, agenda: null })
    expect(page).toContain('no está disponible')
    expect(page).not.toContain('Celta')
  })
})

describe('the Historia page', () => {
  it('draws the published text and never runs raw HTML', () => {
    const page = html('historia', FIXTURE)
    expect(page).toContain('<strong>Praza</strong>')
    expect(page).not.toContain('<script>')
    expect(page).toContain('&lt;script&gt;')
  })

  it('falls back to the Spanish text when the Galician one is missing', () => {
    expect(html('historia', FIXTURE, 'gl')).toContain('Desde 1962')
  })

  it('shows a neutral message when no language has a text', () => {
    const empty = { ...FIXTURE, historia: { es: null, gl: null } }
    expect(html('historia', empty)).toContain('Todavía no hay texto')
    expect(html('historia', empty, 'gl')).toContain('Aínda non hai texto')
    expect(html('historia', empty)).toContain('<h1 class="h1p">Historia</h1>')
  })

  it('has one main heading, also when the text brings none', () => {
    const plain = { ...FIXTURE, historia: { es: 'Desde 1962.', gl: null } }
    expect(html('historia', plain)).toContain('<h1 class="h1p">Historia</h1>')
    expect(html('historia', FIXTURE).match(/<h1/g)).toHaveLength(1)
  })
})

describe('the agenda structured data', () => {
  it('describes the bar and each event for search engines', () => {
    const json = JSON.parse(agendaJson(FIXTURE, 'es')) as Record<string, unknown>[]
    expect(json[0]).toMatchObject({ '@type': 'Restaurant' })
    expect(json[1]).toMatchObject({ '@type': 'Event', name: 'Celta - Depor' })
    expect(json[1]).toHaveProperty('startDate', '2026-12-18T19:00:00.000Z')
    expect(json[1]).toHaveProperty('endDate')
    expect(json[1]).toHaveProperty('location.name', 'Terraza')
    expect(json[2]).not.toHaveProperty('endDate')
  })

  it('keeps the bar alone when the content service is down, and cannot close its script tag', () => {
    const first = (FIXTURE.agenda ?? [])[0] as AgendaEvent
    const hostile = { ...FIXTURE, agenda: [{ ...first, title: '</script>' }] }
    expect(agendaJson(hostile, 'es')).not.toContain('</script>')
    expect(JSON.parse(agendaJson({ ...FIXTURE, agenda: null }, 'es'))).toHaveLength(1)
  })
})
