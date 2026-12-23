import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const EVENT = {
  id: '7a2c0000-0000-4000-8000-000000000001',
  title: 'Magosto na praza',
  category: 'party',
  description: 'Castañas asadas y viño novo.',
  starts_at: '2026-11-22T18:00:00.000Z',
  ends_at: '2026-11-22T21:00:00.000Z',
  location: 'Terraza',
  capacity: 60,
  image_url: 'https://img.test/magosto.jpg',
  featured: true,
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

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

afterEach(() => vi.unstubAllGlobals())

describe('public agenda', () => {
  it('lists the upcoming events with their date tile, time and place', async () => {
    stub({ '/api/v1/events': { body: { items: [EVENT] } } })
    open('/agenda')
    const link = await screen.findByRole('link', { name: /Magosto na praza/ })
    expect(link).toHaveAttribute('href', `/agenda/${EVENT.id}`)
    expect(within(link).getByText('22')).toBeInTheDocument()
    expect(within(link).getByText('19:00 · Terraza')).toBeInTheDocument()
    expect(within(link).getByText('Fiesta')).toBeInTheDocument()
  })

  it('filters by kind of event', async () => {
    const fetcher = stub({
      '/api/v1/events': { body: { items: [EVENT] } },
      '/api/v1/events?category=football': { body: { items: [] } },
    })
    const user = open('/agenda')
    await screen.findByText('Magosto na praza')
    await user.click(screen.getByRole('button', { name: 'Fútbol' }))
    expect(await screen.findByText('No hay eventos a la vista. Vuelve pronto.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fútbol' })).toHaveAttribute('aria-pressed', 'true')
    expect(fetcher).toHaveBeenCalledWith('/api/v1/events?category=football', {
      cache: 'no-store',
    })
  })

  it('says when the agenda does not load, and retries', async () => {
    const fetcher = stub({ '/api/v1/events': { status: 500 } })
    const user = open('/agenda')
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar la agenda.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    await screen.findByRole('alert')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('treats a missing agenda as empty', async () => {
    stub({})
    open('/agenda')
    expect(await screen.findByText('No hay eventos a la vista. Vuelve pronto.')).toBeInTheDocument()
  })

  it('speaks Galician when asked', async () => {
    stub({ '/api/v1/events': { body: { items: [] } } })
    const user = open('/agenda')
    await user.click(screen.getByRole('link', { name: 'GL' }))
    expect(await screen.findByText('Non hai eventos á vista. Volve pronto.')).toBeInTheDocument()
  })
})

describe('public event page', () => {
  it('shows the event with its times, place, capacity and calendar file', async () => {
    stub({ [`/api/v1/events/${EVENT.id}`]: { body: EVENT } })
    open(`/agenda/${EVENT.id}`)
    expect(await screen.findByRole('heading', { name: 'Magosto na praza' })).toBeInTheDocument()
    expect(screen.getByText('19:00 – 22:00')).toBeInTheDocument()
    expect(screen.getByText('Terraza')).toBeInTheDocument()
    expect(screen.getByText('Aforo 60')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Añadir al calendario' })).toHaveAttribute(
      'href',
      `/api/v1/events/${EVENT.id}.ics`,
    )
  })

  it('leaves out what an event does not have', async () => {
    const bare = {
      ...EVENT,
      ends_at: null,
      location: null,
      capacity: null,
      image_url: null,
      description: '',
    }
    stub({ [`/api/v1/events/${EVENT.id}`]: { body: bare } })
    open(`/agenda/${EVENT.id}`)
    await screen.findByRole('heading', { name: 'Magosto na praza' })
    expect(screen.queryByText(/Aforo/)).not.toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('says when there is no such event', async () => {
    stub({ '/api/v1/events/x': 'offline' })
    open('/agenda/nope')
    expect(
      await screen.findByRole('heading', { name: 'No encontramos ese evento' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Toda la agenda' })).toHaveAttribute(
      'href',
      '/agenda',
    )
  })

  it('says when the event fails to load', async () => {
    stub({ '/api/v1/events/x': 'offline' })
    open('/agenda/x')
    expect(
      await screen.findByRole('heading', { name: 'No pudimos cargar la agenda.' }),
    ).toBeInTheDocument()
  })
})

describe('public pages', () => {
  it('draws the published Historia in the chosen language', async () => {
    const fetcher = stub({
      '/api/v1/pages/historia?locale=es': {
        body: { slug: 'historia', locale: 'es', body_md: '# Historia\n\nAbrimos en **1970**.' },
      },
      '/api/v1/pages/historia?locale=gl': {
        body: { slug: 'historia', locale: 'gl', body_md: '# A nosa historia' },
      },
    })
    const user = open('/historia')
    expect(await screen.findByRole('heading', { name: 'Historia' })).toBeInTheDocument()
    expect(screen.getByText('1970').tagName).toBe('STRONG')
    await user.click(screen.getByRole('link', { name: 'GL' }))
    expect(await screen.findByRole('heading', { name: 'A nosa historia' })).toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledWith('/api/v1/pages/historia?locale=gl', {
      cache: 'no-store',
    })
  })

  it.each(['aviso-legal', 'privacidad', 'cookies'])('serves /%s', async (slug) => {
    stub({
      [`/api/v1/pages/${slug}?locale=es`]: { body: { slug, locale: 'es', body_md: `## ${slug}` } },
    })
    open(`/${slug}`)
    expect(await screen.findByRole('heading', { name: slug })).toBeInTheDocument()
  })

  it('says when a page is not published yet', async () => {
    stub({ '/api/v1/pages/cookies?locale=es': { status: 500 } })
    open('/historia')
    expect(
      await screen.findByRole('heading', { name: 'Esta página aún no está publicada' }),
    ).toBeInTheDocument()
  })

  it('says when a page fails to load', async () => {
    stub({ '/api/v1/pages/cookies?locale=es': { status: 500 } })
    open('/cookies')
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar esta página.')
  })

  it('links every content page from the footer', () => {
    stub({})
    open('/agenda')
    const footer = within(screen.getByRole('navigation', { name: 'Más del bar' }))
    for (const [name, href] of [
      ['Agenda', '/agenda'],
      ['Historia', '/historia'],
      ['Aviso legal', '/aviso-legal'],
      ['Privacidad', '/privacidad'],
      ['Cookies', '/cookies'],
    ]) {
      expect(footer.getByRole('link', { name })).toHaveAttribute('href', href)
    }
  })
})
