import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { agendaJson } from './document'
import { FIXTURE } from './fixtures'
import { PageBody, pathOf } from './pages'
import type { AgendaEvent, Lang, SiteData } from './types'

const NOW = new Date('2026-12-14T10:00:00.000Z')
const AGENDA = FIXTURE.agenda as AgendaEvent[]
const withEvents = (changes: Partial<AgendaEvent>[]): SiteData => ({
  ...FIXTURE,
  agenda: changes.map((change, index) => ({
    ...(AGENDA[1] as AgendaEvent),
    id: `x-${String(index)}`,
    ...change,
  })),
})

const html = (route: 'inicio' | 'agenda' | 'historia', data: SiteData, lang: Lang = 'es') =>
  renderToStaticMarkup(<PageBody route={route} lang={lang} data={data} now={NOW} />)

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

  it('groups the events by their day in Madrid, with the day in words in each language', () => {
    const data = withEvents([
      { title: 'Uno', starts_at: '2026-12-18T12:00:00.000Z', ends_at: null },
      { title: 'Dos', starts_at: '2026-12-18T22:30:00.000Z', ends_at: null },
      { title: 'Tres', starts_at: '2026-12-18T23:30:00.000Z', ends_at: null },
    ])
    const page = html('agenda', data)
    expect(page.match(/<h2/g)).toHaveLength(2)
    expect(page).toContain('<time dateTime="2026-12-18">viernes, 18 de diciembre</time>')
    expect(page).toContain('<time dateTime="2026-12-19">sábado, 19 de diciembre</time>')
    expect(html('agenda', data, 'gl')).toContain('decembro')
  })

  it('hides an event once it ends, or a day after its start when it has no end', () => {
    const page = html(
      'agenda',
      withEvents([
        {
          title: 'Acabado',
          starts_at: '2026-12-14T08:00:00.000Z',
          ends_at: '2026-12-14T10:00:00.000Z',
        },
        {
          title: 'En marcha',
          starts_at: '2026-12-14T08:00:00.000Z',
          ends_at: '2026-12-14T10:01:00.000Z',
        },
        { title: 'De ayer', starts_at: '2026-12-13T10:00:00.000Z', ends_at: null },
        { title: 'De anoche', starts_at: '2026-12-13T21:00:00.000Z', ends_at: null },
      ]),
    )
    expect(page).toContain('En marcha')
    expect(page).toContain('De anoche')
    expect(page).not.toContain('Acabado')
    expect(page).not.toContain('De ayer')
  })

  it('gives each event its detail and its calendar file', () => {
    const page = html('agenda', FIXTURE)
    expect(page).toContain('id="evento-e-1"')
    expect(page).toContain('href="/api/v1/events/e-1.ics" download=""')
    expect(page).toContain('Aforo: 40')
    expect(page).toContain('20:00 – 22:00')
    expect(html('agenda', FIXTURE, 'gl')).toContain('Engadir ao calendario')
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

describe('the home page', () => {
  it('shows the announcements and the next four events, each linking to its place in the agenda', () => {
    const page = html('inicio', FIXTURE)
    expect(page).toContain('Hoy cerramos a las 23:00')
    expect(page).toContain('Próximo en la praza')
    expect(page).toContain('href="/agenda#evento-e-1"')
    const many = html('inicio', withEvents([{}, {}, {}, {}, {}]), 'gl')
    expect(many.match(/#evento-/g)).toHaveLength(4)
    expect(many).toContain('href="/gl/agenda#evento-x-0"')
    expect(many).toContain('Hoxe pechamos ás 23:00')
  })

  it('leaves the next events out when there are none or the content service did not answer', () => {
    expect(html('inicio', { ...FIXTURE, agenda: [] })).not.toContain('Próximo en la')
    expect(html('inicio', { ...FIXTURE, agenda: null })).not.toContain('Próximo en la')
  })
})

describe('the Historia page', () => {
  it('draws the published text and never runs raw HTML', () => {
    const page = html('historia', FIXTURE)
    expect(page).toContain('<strong>Praza</strong>')
    expect(page).not.toContain('<script>')
    expect(page).toContain('&lt;script&gt;')
  })

  it('falls back to the Spanish text, marked as Spanish, when the language has none', () => {
    for (const lang of ['gl', 'en', 'pt'] as const) {
      expect(html('historia', FIXTURE, lang)).toContain('<div class="story" lang="es">')
      expect(html('historia', FIXTURE, lang)).toContain('Desde 1962')
    }
    expect(html('historia', FIXTURE)).not.toContain('<div class="story" lang="es">')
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
    const json = JSON.parse(agendaJson(FIXTURE, 'es', NOW)) as Record<string, unknown>[]
    expect(json[0]).toMatchObject({ '@type': 'Restaurant' })
    expect(json[1]).toMatchObject({ '@type': 'Event', name: 'Celta - Depor' })
    expect(json[1]).toHaveProperty('startDate', '2026-12-18T19:00:00.000Z')
    expect(json[1]).toHaveProperty('endDate')
    expect(json[1]).toHaveProperty('location.name', 'Terraza')
    expect(json[1]).toHaveProperty('location.address.addressLocality', 'Lugo')
    expect(json[1]).toHaveProperty('url', 'https://public.bp.localhost/agenda#evento-e-1')
    expect(json[1]).not.toHaveProperty('image')
    expect(json[2]).toHaveProperty('image', 'https://public.bp.localhost/media/uploads/e-2.webp')
    expect(json[2]).not.toHaveProperty('endDate')
  })

  it('leaves out the events that ended', () => {
    const later = new Date('2026-12-19T10:00:00.000Z')
    expect(JSON.parse(agendaJson(FIXTURE, 'es', later))).toHaveLength(2)
  })

  it('keeps the bar alone when the content service is down, and cannot close its script tag', () => {
    const first = (FIXTURE.agenda ?? [])[0] as AgendaEvent
    const hostile = { ...FIXTURE, agenda: [{ ...first, title: '</script>' }] }
    expect(agendaJson(hostile, 'es', NOW)).not.toContain('</script>')
    expect(JSON.parse(agendaJson({ ...FIXTURE, agenda: null }, 'es', NOW))).toHaveLength(1)
  })
})
