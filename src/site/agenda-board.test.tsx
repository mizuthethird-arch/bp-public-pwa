import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AgendaBoard } from './AgendaBoard'
import { Rsvp } from './Rsvp'
import type { AgendaEvent } from './types'

const NOW = new Date('2026-12-14T10:00:00.000Z')
const event = (id: string, changes: Partial<AgendaEvent>): AgendaEvent => ({
  id,
  title: id,
  category: 'music',
  description: '',
  starts_at: '2026-12-18T20:00:00.000Z',
  ends_at: null,
  location: null,
  capacity: null,
  image_url: null,
  ...changes,
})
const EVENTS = [
  event('Concierto', {}),
  event('Partido', { category: 'football', rsvp_enabled: true }),
]
const SIGNED = { id: 'r-1', party_size: 2, going: 5, places_left: 3 }
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

const fetcher = vi.fn()

beforeEach(() => {
  localStorage.clear()
  fetcher.mockReset()
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => vi.unstubAllGlobals())

describe('the filters of the agenda', () => {
  it('keep one kind of event and say when there is none', async () => {
    render(<AgendaBoard events={EVENTS} lang="es" now={NOW} />)
    expect(screen.getByRole('button', { name: 'Todo' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Fútbol' }))
    expect(screen.getByText('Partido')).toBeInTheDocument()
    expect(screen.queryByText('Concierto')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Comida' }))
    expect(screen.getByText('Sin eventos en este filtro.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Todo' }))
    expect(screen.getByText('Concierto')).toBeInTheDocument()
  })

  it('are not shown when the agenda cannot be read', () => {
    render(<AgendaBoard events={null} lang="es" now={NOW} />)
    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.getByText('La agenda no está disponible ahora mismo.')).toBeInTheDocument()
  })

  it('offer the sign-up only on the events that take it', () => {
    render(<AgendaBoard events={EVENTS} lang="es" now={NOW} />)
    expect(screen.getAllByText('¿Vienes?')).toHaveLength(1)
  })
})

describe('the sign-up for an event', () => {
  const fill = async () => {
    await userEvent.click(screen.getByText('¿Vienes?'))
    await userEvent.type(screen.getByLabelText('Nombre'), ' Lucía ')
    await userEvent.click(screen.getByRole('button', { name: 'Una persona más' }))
  }
  const send = () => userEvent.click(screen.getByRole('button', { name: 'Me apunto' }))

  it('sends the name and the people, and remembers the answer to take it back', async () => {
    fetcher.mockResolvedValueOnce(json(201, SIGNED))
    const { unmount } = render(<Rsvp eventId="e-1" lang="es" />)
    await fill()
    await send()
    expect(await screen.findByText('¡Apuntados! Personas: 2')).toBeInTheDocument()
    expect(screen.getByText('Quedan 3 plazas.')).toBeInTheDocument()
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/events/e-1/rsvp')
    expect(JSON.parse(init.body as string)).toEqual({ name: 'Lucía', party_size: 2 })
    expect(init.headers).toMatchObject({ 'Idempotency-Key': expect.any(String) as string })

    unmount()
    render(<Rsvp eventId="e-1" lang="es" />)
    fetcher.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await userEvent.click(screen.getByRole('button', { name: 'Ya no puedo ir' }))
    expect(await screen.findByText('¿Vienes?')).toBeInTheDocument()
    expect(fetcher).toHaveBeenLastCalledWith('/api/v1/events/e-1/rsvp/r-1', { method: 'DELETE' })
    expect(localStorage.getItem('bp-rsvp')).toBe('{}')
  })

  it('keeps between 1 and 8 people', async () => {
    render(<Rsvp eventId="e-1" lang="es" />)
    await userEvent.click(screen.getByText('¿Vienes?'))
    await userEvent.click(screen.getByRole('button', { name: 'Una persona menos' }))
    expect(screen.getByText('1')).toBeInTheDocument()
    for (let count = 0; count < 9; count += 1)
      await userEvent.click(screen.getByRole('button', { name: 'Una persona más' }))
    expect(screen.getByText('8')).toBeInTheDocument()
  })

  it('hides the places left when the event has no limit', () => {
    localStorage.setItem(
      'bp-rsvp',
      JSON.stringify({ 'e-1': { id: 'r', party_size: 1, places_left: null } }),
    )
    render(<Rsvp eventId="e-1" lang="es" />)
    expect(screen.getByText('¡Apuntados! Personas: 1')).toBeInTheDocument()
    expect(screen.queryByText(/Quedan/)).toBeNull()
  })

  it.each([
    [409, 'event_full', 'No quedan plazas para tantas personas.'],
    [409, 'event_over', 'Este evento ya ha terminado.'],
    [429, 'x', 'Demasiados intentos. Espera un minuto y vuelve a probar.'],
    [500, 'boom', 'Algo no ha ido bien. Revisa los datos y vuelve a probar.'],
  ])('explains the answer %i %s', async (status, code, message) => {
    fetcher.mockResolvedValueOnce(json(status, { error: { code } }))
    render(<Rsvp eventId="e-1" lang="es" />)
    await fill()
    await send()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it.each([
    [() => Promise.reject(new Error('offline')), 'No hemos podido conectar'],
    [() => Promise.resolve(json(429, {})), 'Demasiados intentos'],
    [() => Promise.resolve(json(503, {})), 'No hemos podido conectar'],
  ])('keeps the sign-up when it cannot be taken back', async (answer, message) => {
    localStorage.setItem('bp-rsvp', JSON.stringify({ 'e-1': SIGNED }))
    fetcher.mockImplementationOnce(answer)
    render(<Rsvp eventId="e-1" lang="es" />)
    await userEvent.click(screen.getByRole('button', { name: 'Ya no puedo ir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByText('¡Apuntados! Personas: 2')).toBeInTheDocument()
  })

  it.each(['not json', 'null', '3'])('starts again when what it kept is %s', (value) => {
    localStorage.setItem('bp-rsvp', value)
    render(<Rsvp eventId="e-1" lang="es" />)
    expect(screen.getByText('¿Vienes?')).toBeInTheDocument()
  })
})
