import { renderToStaticMarkup } from 'react-dom/server'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPage } from './document'
import { FIXTURE } from './fixtures'
import { FooterHours, HoursCard, hoursRows } from './Hours'
import { watchContent } from './live'
import type { Hours, Lang } from './types'

const HOURS = FIXTURE.hours as Hours
const MONDAY = new Date('2026-12-14T10:00:00.000Z')

function card(now = MONDAY, lang: Lang = 'es', isOpen?: boolean): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = renderToStaticMarkup(
    <HoursCard hours={HOURS} lang={lang} now={now} isOpen={isOpen} />,
  )
  return root
}
const rows = (root: HTMLElement) =>
  [...root.querySelectorAll('.hrs li')].map((row) => [
    row.querySelector('span')?.textContent,
    row.querySelector('b')?.textContent,
  ])

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('hoursRows', () => {
  it('joins the days in a row with the same hours', () => {
    expect(hoursRows(HOURS.weekly, 'Cerrado').map((row) => row.days)).toEqual([
      [1],
      [2, 3, 4],
      [5, 6],
      [7],
    ])
  })

  it('keeps one day apart from its neighbours', () => {
    expect(hoursRows(HOURS.weekly, 'Cerrado', 3).map((row) => row.days)).toEqual([
      [1],
      [2],
      [3],
      [4],
      [5, 6],
      [7],
    ])
  })

  it('is empty without days', () => {
    expect(hoursRows([], 'Cerrado')).toEqual([])
  })
})

describe('the opening hours', () => {
  it('writes the week with today marked', () => {
    const root = card()
    expect(rows(root)).toEqual([
      ['Lunes (hoy)', 'Cerrado'],
      ['Mar–Jue', '12:00–16:00'],
      ['Vie–Sáb', '12:00–16:00 · 20:00–01:00'],
      ['Domingo', '12:00–16:00'],
    ])
    expect(root.querySelector('.today')?.textContent).toContain('Lunes')
    expect(root.querySelector('.tag')).toBeNull()
  })

  it.each([
    ['2026-12-20T22:59:59.000Z', 'Domingo (hoy)'],
    ['2026-12-20T23:00:00.000Z', 'Lunes (hoy)'],
  ])('takes today from the clock of the bar at %s', (at, label) => {
    expect(card(new Date(at)).querySelector('.today span')?.textContent).toBe(label)
  })

  it('lists the special days from today on, and none when they are over', () => {
    expect(card().querySelector('.banner')?.textContent).toBe(
      'Cierres especiales: vie 25 dic cerrado · jue 31 dic 12:00–18:00',
    )
    expect(card(new Date('2026-12-31T22:00:00.000Z')).querySelector('.banner')?.textContent).toBe(
      'Cierres especiales: jue 31 dic 12:00–18:00',
    )
    expect(card(new Date('2027-01-01T10:00:00.000Z')).querySelector('.banner')).toBeNull()
  })

  it('says if the bar is open when it knows', () => {
    expect(card(MONDAY, 'es', true).querySelector('.st-ok')?.textContent).toBe('Abierto')
    expect(card(MONDAY, 'es', false).querySelector('.st-paused')?.textContent).toBe('Cerrado')
  })

  it('speaks the language of the page', () => {
    expect(rows(card(MONDAY, 'en'))[0]).toEqual(['Monday (today)', 'Closed'])
    expect(rows(card(MONDAY, 'gl'))[0]).toEqual(['Luns (hoxe)', 'Pechado'])
  })

  it('shows nothing when the hours cannot be read', () => {
    const page = renderPage(
      'visitanos',
      'es',
      { ...FIXTURE, hours: null },
      { script: '', style: '' },
      MONDAY,
    ).html
    expect(page).not.toContain('Horario')
  })

  it('are in the footer of every page', () => {
    const html = renderToStaticMarkup(<FooterHours hours={HOURS} lang="es" />)
    expect(html).toContain('<b>Horario</b><span>Lunes Cerrado</span><span>Mar–Jue 12:00–16:00')
    expect(renderPage('cookies', 'es', FIXTURE, { script: '', style: '' }, MONDAY).html).toContain(
      html,
    )
  })
})

describe('the live opening hours', () => {
  async function open(island: string, answers: Record<string, unknown>): Promise<string> {
    vi.useFakeTimers({ now: MONDAY })
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url in answers
            ? { ok: true, status: 200, json: () => Promise.resolve(answers[url]) }
            : { ok: false, status: 503 },
        ),
      ),
    )
    document.body.innerHTML = `<div data-island="${island}" data-lang="es">De antes</div>`
    const element = document.body.firstElementChild as HTMLElement
    const stop = watchContent(element)
    await act(() => vi.advanceTimersByTimeAsync(0))
    stop?.()
    return element.textContent
  }
  const CHANGED = { ...HOURS, weekly: HOURS.weekly.map((day) => ({ ...day, opens_at: '11:00' })) }

  it('shows a change made after the page was built, and if the bar is open', async () => {
    const text = await open('hours', {
      '/api/v1/venue/public-hours': CHANGED,
      '/api/v1/venue/public-status': { open_now: true },
    })
    expect(text).toContain('11:00–16:00')
    expect(text).toContain('Abierto')
  })

  it('shows the hours without the state when nobody knows it', async () => {
    const text = await open('hours', { '/api/v1/venue/public-hours': CHANGED })
    expect(text).toContain('11:00–16:00')
    expect(text).not.toContain('Abierto')
  })

  it('keeps the built hours while the service is down', async () => {
    expect(await open('hours', {})).toBe('De antes')
    expect(await open('footer-hours', {})).toBe('De antes')
  })

  it('changes the footer too', async () => {
    expect(await open('footer-hours', { '/api/v1/venue/public-hours': CHANGED })).toContain(
      '11:00–16:00',
    )
  })
})
