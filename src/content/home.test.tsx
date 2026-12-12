import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const event = (n: number, title: string) => ({
  id: `7a2c0000-0000-4000-8000-00000000000${String(n)}`,
  title,
  category: 'party',
  description: `Descripción de ${title}`,
  starts_at: `2026-12-1${String(n)}T19:00:00.000Z`,
  ends_at: null,
  location: n === 1 ? 'Terraza' : null,
  capacity: null,
  image_url: null,
  featured: false,
})

const NOTICE = {
  id: '9b3d0000-0000-4000-8000-000000000001',
  text_es: 'Hoy cerramos a las 23:00',
  text_gl: 'Hoxe pechamos ás 23:00',
  active: true,
  ends_at: null,
  updated_by: 'Uxía',
  updated_at: '2026-12-11T09:00:00.000Z',
}

type Answer = { status?: number; body?: unknown } | 'offline'

function stub(answers: Record<string, Answer>) {
  const fetcher = vi.fn(async (url: string) => {
    const answer = answers[url] ?? { status: 404 }
    if (answer === 'offline') throw new Error('offline')
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

function open(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

afterEach(() => vi.unstubAllGlobals())

describe('Inicio: Próximo en la praza', () => {
  it('shows the next three events, soonest first, and links to the whole agenda', async () => {
    stub({
      '/api/v1/events': {
        body: {
          items: [
            event(1, 'Magosto'),
            event(2, 'Celta - Madrid'),
            event(3, 'Foliada'),
            event(4, 'Fin de año'),
          ],
        },
      },
      '/api/v1/announcements': { body: { items: [] } },
    })
    open()
    const section = await screen.findByRole('region', { name: 'Próximo en la praza' })
    const links = await within(section).findAllByRole('link', {
      name: /Magosto|Celta|Foliada|Fin de año/,
    })
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/agenda/7a2c0000-0000-4000-8000-000000000001',
      '/agenda/7a2c0000-0000-4000-8000-000000000002',
      '/agenda/7a2c0000-0000-4000-8000-000000000003',
    ])
    expect(within(links[0] as HTMLElement).getByText('20:00 · Terraza')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Toda la agenda' })).toHaveAttribute(
      'href',
      '/agenda',
    )
  })

  it('says so when nothing is coming up', async () => {
    stub({
      '/api/v1/events': { body: { items: [] } },
      '/api/v1/announcements': { body: { items: [] } },
    })
    open()
    expect(await screen.findByText('No hay eventos a la vista. Vuelve pronto.')).toBeInTheDocument()
  })

  it('says when the agenda does not load, and retries', async () => {
    const fetcher = stub({
      '/api/v1/events': 'offline',
      '/api/v1/announcements': { body: { items: [] } },
    })
    const user = open()
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar la agenda.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    await screen.findByRole('alert')
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/v1/events')).toHaveLength(2)
  })

  it('speaks Galician when the language changes', async () => {
    stub({
      '/api/v1/events': { body: { items: [] } },
      '/api/v1/announcements': { body: { items: [NOTICE] } },
    })
    const user = open()
    await screen.findByText('Hoy cerramos a las 23:00')
    await user.click(screen.getByRole('link', { name: 'GL' }))
    expect(screen.getByRole('region', { name: 'Próximo na praza' })).toBeInTheDocument()
    expect(screen.getByText('Hoxe pechamos ás 23:00')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Toda a axenda' })).toBeInTheDocument()
  })
})

describe('Inicio: announcements', () => {
  it('shows each announcement as a status banner in the chosen language', async () => {
    stub({
      '/api/v1/events': { body: { items: [] } },
      '/api/v1/announcements': {
        body: {
          items: [
            NOTICE,
            { ...NOTICE, id: 'x', text_es: 'Partido en la tele', text_gl: 'Partido na tele' },
          ],
        },
      },
    })
    open()
    const banners = await screen.findAllByRole('status')
    expect(banners.map((banner) => banner.textContent)).toEqual([
      'Hoy cerramos a las 23:00',
      'Partido en la tele',
    ])
  })

  it('shows no banner when there are none, or when they do not load', async () => {
    stub({ '/api/v1/events': { body: { items: [] } }, '/api/v1/announcements': 'offline' })
    open()
    await screen.findByText('No hay eventos a la vista. Vuelve pronto.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows no banner when the announcements route is missing', async () => {
    stub({ '/api/v1/events': { body: { items: [] } } })
    open()
    await screen.findByText('No hay eventos a la vista. Vuelve pronto.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders announcement text as text, never as HTML', async () => {
    stub({
      '/api/v1/events': { body: { items: [] } },
      '/api/v1/announcements': {
        body: { items: [{ ...NOTICE, text_es: '<img src=x onerror=alert(1)>' }] },
      },
    })
    open()
    const banner = await screen.findByRole('status')
    expect(banner.textContent).toBe('<img src=x onerror=alert(1)>')
    expect(banner.querySelector('img')).toBeNull()
  })
})
