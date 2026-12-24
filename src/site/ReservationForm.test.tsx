import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReservationForm } from './ReservationForm'

const LUNCH = '2027-01-10T13:00:00.000Z'
const DINNER = '2027-01-10T20:00:00.000Z'
const SLOTS = [
  { time: '14:00', starts_at: LUNCH, available: false },
  { time: '21:00', starts_at: DINNER, available: true },
]
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const failure = (status: number, code: string) => json(status, { error: { code } })

const slots = vi.fn(() => json(200, { date: 'x', slots: SLOTS }))
const place = vi.fn(() =>
  json(201, { id: 'r-1', status: 'pending', party_size: 4, starts_at: DINNER }),
)
const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
  Promise.resolve(url.includes('/availability') ? slots() : place()),
)
let keys = 0

const show = (phone: string | null = '+34981000000', lang: 'es' | 'gl' = 'es') =>
  render(
    <ReservationForm
      lang={lang}
      phone={phone}
      fetcher={fetcher as unknown as typeof fetch}
      newKey={() => `key-${String((keys += 1))}`}
    />,
  )

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => userEvent.click(button(name))
const placed = () =>
  fetcher.mock.calls
    .filter(([url]) => url === '/api/v1/reservations')
    .map(([, init]) => ({
      body: JSON.parse(init?.body as string) as Record<string, unknown>,
      key: (init?.headers as Record<string, string>)['Idempotency-Key'],
    }))

async function fill() {
  await userEvent.click(await screen.findByRole('button', { name: /^21:00/ }))
  await userEvent.type(screen.getByLabelText('Nombre'), 'Lucía')
  await userEvent.type(screen.getByLabelText('Teléfono'), '612 345 678')
  await userEvent.click(screen.getByRole('checkbox'))
}

beforeEach(() => {
  slots.mockReset().mockImplementation(() => json(200, { date: 'x', slots: SLOTS }))
  place
    .mockReset()
    .mockImplementation(() =>
      json(201, { id: 'r-1', status: 'pending', party_size: 4, starts_at: DINNER }),
    )
  fetcher.mockClear()
})

describe('asking for a table', () => {
  it('sends the request and says that the bar still has to confirm it', async () => {
    show()
    await click('4')
    await userEvent.selectOptions(screen.getByLabelText('Zona'), 'Terraza')
    await fill()
    await userEvent.type(screen.getByLabelText(/Comentario/), 'Cerca de la tele')
    await click(/^Pedir mesa para 4 · .*21:00$/)
    expect(await screen.findByText('Petición recibida')).toBeInTheDocument()
    expect(screen.getByText(/Mesa para 4 · .*10 ene 21:00/)).toBeInTheDocument()
    expect(placed()[0]?.body).toEqual({
      name: 'Lucía',
      phone: '612 345 678',
      party_size: 4,
      starts_at: DINNER,
      zone: 'terrace',
      note: 'Cerca de la tele',
      locale: 'es',
      privacy_accepted: true,
    })
    await click('Pedir otra mesa')
    expect(await screen.findByLabelText('Nombre')).toHaveValue('Lucía')
  })

  it('leaves out the comment and asks in Galician', async () => {
    show(null, 'gl')
    await userEvent.click(await screen.findByRole('button', { name: /^21:00/ }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Uxía')
    await userEvent.type(screen.getByLabelText('Teléfono'), '612345678')
    await userEvent.click(screen.getByRole('checkbox'))
    await click(/^Pedir mesa para 2/)
    await waitFor(() => expect(placed()).toHaveLength(1))
    expect(placed()[0]?.body).toMatchObject({ locale: 'gl', zone: 'any' })
    expect(placed()[0]?.body).not.toHaveProperty('note')
  })

  it('needs a free time, a name, a phone and the privacy policy', async () => {
    show()
    expect(button(/^Pedir mesa/)).toBeDisabled()
    expect(await screen.findByRole('button', { name: /14:00/ })).toBeDisabled()
    await fill()
    expect(button(/^Pedir mesa/)).toBeEnabled()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(button(/^Pedir mesa/)).toBeDisabled()
    expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    )
  })

  it.each([
    ['+34981000000', true],
    [null, false],
  ])('sends a larger group to the phone of the bar, %s', async (phone, hasLink) => {
    show(phone)
    await fill()
    await click('8+')
    expect(screen.getByRole('status')).toHaveTextContent('Para más de 8 llámanos')
    expect(screen.queryByRole('link', { name: '+34981000000' }) !== null).toBe(hasLink)
    expect(button(/^Pedir mesa/)).toBeDisabled()
  })

  it('reads the times again for another day or party, and ignores an empty day', async () => {
    show()
    await screen.findByRole('button', { name: /^21:00/ })
    fireEvent.change(screen.getByLabelText('Día'), { target: { value: '2027-01-10' } })
    fireEvent.change(screen.getByLabelText('Día'), { target: { value: '' } })
    await waitFor(() =>
      expect(fetcher).toHaveBeenLastCalledWith(
        '/api/v1/reservations/availability?date=2027-01-10&party_size=2',
        { cache: 'no-store' },
      ),
    )
  })

  it('keeps the chosen time only while it is free', async () => {
    show()
    await userEvent.click(await screen.findByRole('button', { name: /^21:00/ }))
    await click('3')
    await waitFor(() => expect(slots).toHaveBeenCalledTimes(2))
    expect(button(/^21:00/)).toHaveAttribute('aria-pressed', 'true')
    slots.mockImplementation(() =>
      json(200, { slots: SLOTS.map((slot) => ({ ...slot, available: false })) }),
    )
    await click('8')
    expect(await screen.findByText(/Ese día está completo/)).toBeInTheDocument()
    expect(button(/^21:00/)).toHaveAttribute('aria-pressed', 'false')
  })

  it('ignores the times of a choice that is no longer on screen', async () => {
    let answerFirst: (response: Response) => void = () => undefined
    fetcher.mockImplementationOnce(
      () => new Promise<Response>((resolve) => (answerFirst = resolve)),
    )
    show()
    await click('3')
    await screen.findByRole('button', { name: /^21:00/ })
    answerFirst(json(200, { slots: [] }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(button(/^21:00/)).toBeInTheDocument()
  })

  it('says when the bar is closed that day, or when the times cannot be read', async () => {
    slots.mockImplementationOnce(() => json(200, { slots: [] }))
    show()
    expect(await screen.findByText(/Ese día no abrimos/)).toBeInTheDocument()
    slots.mockImplementationOnce(() => failure(503, 'venue_unavailable'))
    await click('5')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ahora no podemos comprobar las horas',
    )
  })

  it('offers the times again when the chosen one has just filled up', async () => {
    place.mockImplementationOnce(() => failure(409, 'full'))
    show()
    await fill()
    await click(/^Pedir mesa/)
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa hora se acaba de llenar')
    expect(slots).toHaveBeenCalledTimes(2)
  })

  it('repeats a request that got no answer with the same key', async () => {
    fetcher.mockImplementation((url: string) =>
      url.includes('/availability')
        ? Promise.resolve(slots())
        : Promise.reject(new Error('offline')),
    )
    show()
    await fill()
    await click(/^Pedir mesa/)
    expect(await screen.findByRole('alert')).toHaveTextContent('No hemos podido conectar')
    await click(/^Pedir mesa/)
    await waitFor(() => expect(placed()).toHaveLength(2))
    expect(placed()[0]?.key).toBe(placed()[1]?.key)
    fetcher.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/availability') ? slots() : failure(400, 'boom')),
    )
    await click(/^Pedir mesa/)
    expect(await screen.findByText(/Algo no ha ido bien/)).toBeInTheDocument()
    fetcher.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/availability') ? slots() : place()),
    )
  })
})
