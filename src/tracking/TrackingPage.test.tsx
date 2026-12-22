import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const TOKEN = 'a'.repeat(32)

const order = {
  id: 'o-1',
  number: '47',
  status: 'new',
  channel: 'app',
  customer_name: 'Ana',
  pickup_at: '2026-11-20T20:30:00.000Z',
  placed_at: '2026-11-20T20:08:00.000Z',
  total_cents: 2550,
  items: [
    {
      variant_id: 'v1',
      name: 'Pulpo á feira · Media',
      qty: 2,
      unit_price_cents: 1100,
      line_cents: 2200,
      note: null,
    },
    {
      variant_id: 'v2',
      name: 'Tortilla de patatas',
      qty: 1,
      unit_price_cents: 350,
      line_cents: 350,
      note: 'poco hecha',
    },
  ],
}

class FakeEventSource {
  static last: FakeEventSource | undefined
  url: string
  readyState = 0
  closed = false
  onopen: (() => void) | null = null
  onerror: (() => void) | null = null
  listeners: Record<string, (event: MessageEvent) => void> = {}

  constructor(url: string) {
    this.url = url
    FakeEventSource.last = this
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners[type] = listener
  }

  close() {
    this.closed = true
    this.readyState = 2
  }

  send(status: string, at: string) {
    act(() => {
      this.listeners['status']?.(
        new MessageEvent('status', { data: JSON.stringify({ status, at }) }),
      )
    })
  }

  open() {
    act(() => {
      this.readyState = 1
      this.onopen?.()
    })
  }

  fail(readyState: number) {
    act(() => {
      this.readyState = readyState
      this.onerror?.()
    })
  }
}

const fetchMock = vi.fn()

beforeEach(() => {
  localStorage.clear()
  FakeEventSource.last = undefined
  vi.stubGlobal('EventSource', FakeEventSource)
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify(order), { status: 200 }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function show(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<App />} />
      </Routes>
    </MemoryRouter>,
  )
}

const stream = () => {
  if (FakeEventSource.last === undefined) throw new Error('no stream opened')
  return FakeEventSource.last
}

describe('the tracking page', () => {
  it('reads the order with the token of the private link and shows its number, time and lines', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('47')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/orders/o-1', {
      headers: { 'X-Tracking-Token': TOKEN },
      cache: 'no-store',
    })
    expect(screen.getByText('21:30')).toBeInTheDocument()
    expect(screen.getByText('2× Pulpo á feira · Media')).toBeInTheDocument()
    expect(screen.getByText('25,50 €')).toBeInTheDocument()
    expect(screen.getByText('Enlace privado de seguimiento · no lo compartas')).toBeInTheDocument()
    await waitFor(() => expect(stream().url).toBe('/api/v1/orders/o-1/events'))
  })

  it('moves the steps forward as the stream sends each status, with its time', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await waitFor(() => stream())
    stream().open()
    expect(screen.getByText('En directo')).toBeInTheDocument()
    stream().send('preparing', '2026-11-20T20:12:00.000Z')
    const steps = screen.getByRole('list', { name: 'Estado del pedido' })
    const current = within(steps).getAllByRole('listitem')[1]
    expect(current).toHaveAttribute('aria-current', 'step')
    expect(current).toHaveTextContent('En la cocina · 21:12')
    expect(screen.getAllByText('Preparando').length).toBeGreaterThan(0)
  })

  it('shows the ready screen with the number to say at the bar', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await waitFor(() => stream())
    stream().send('ready', '2026-11-20T20:25:00.000Z')
    expect(screen.getByRole('heading', { name: '¡Pedido listo!' })).toBeInTheDocument()
    expect(screen.getByText('Pasa por la barra y di tu número')).toBeInTheDocument()
  })

  it('shows the cancelled screen and closes the stream', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await waitFor(() => stream())
    stream().send('cancelled', '2026-11-20T20:14:00.000Z')
    expect(screen.getByRole('alert')).toHaveTextContent('El bar ha cancelado tu pedido #47')
    expect(screen.getByRole('heading', { name: 'Lo sentimos' })).toBeInTheDocument()
    expect(screen.getByText('Cancelado').closest('li')).toHaveTextContent('Cancelado · 21:14')
    expect(stream().closed).toBe(true)
  })

  it('shows a collected order as done and opens no stream', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...order, status: 'collected' }), { status: 200 }),
    )
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('¡Que aproveche!')).toBeInTheDocument()
    expect(screen.getAllByText('Recogido').length).toBeGreaterThan(0)
    expect(FakeEventSource.last).toBeUndefined()
  })

  it('shows a paid order with every step done and no pickup time when it has none', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...order, status: 'paid', pickup_at: null }), { status: 200 }),
    )
    show(`/pedido/o-1#${TOKEN}`)
    const steps = await screen.findByRole('list', { name: 'Estado del pedido' })
    const items = within(steps).getAllByRole('listitem')
    expect(items.every((step) => step.className.includes('done'))).toBe(true)
    expect(screen.queryByText('Recoger')).not.toBeInTheDocument()
  })

  it('speaks of the table, not of the pickup, for an order from a table QR', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...order, channel: 'table', status: 'ready' }), {
        status: 200,
      }),
    )
    show(`/pedido/o-1#${TOKEN}`)
    expect((await screen.findAllByText('Te lo llevamos a la mesa')).length).toBe(2)
    expect(screen.queryByText(/Pasa por la barra/)).not.toBeInTheDocument()
  })

  it('shows no pickup time on the ticket of a table', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...order, channel: 'table' }), { status: 200 }),
    )
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('Pedido para la mesa')).toBeInTheDocument()
    expect(screen.queryByText('Recoger')).not.toBeInTheDocument()
  })

  it('shows an order that was already cancelled, without a cancel time', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...order, status: 'cancelled' }), { status: 200 }),
    )
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByRole('heading', { name: 'Lo sentimos' })).toBeInTheDocument()
    expect(screen.getByText('Cancelado').closest('li')).toHaveTextContent(/^Cancelado$/)
    expect(FakeEventSource.last).toBeUndefined()
  })

  it('tells the customer it reconnects when the connection drops', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await waitFor(() => stream())
    stream().fail(0)
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando')
    stream().open()
    expect(screen.queryByText(/Reconectando/)).not.toBeInTheDocument()
  })

  it('reads the order again every 15 s when the stream is refused on this device', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await act(() => vi.advanceTimersByTimeAsync(10))
    stream().fail(2)
    fetchMock
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValue(
        new Response(JSON.stringify({ ...order, status: 'ready' }), { status: 200 }),
      )
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando')
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(screen.getByText('47')).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(screen.getByRole('heading', { name: '¡Pedido listo!' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it('shows the not found message for a malformed token without calling the API', async () => {
    show('/pedido/o-1#<script>')
    expect(
      await screen.findByRole('heading', { name: 'No encontramos ese pedido' }),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the not found message when the API answers 404', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 404 }))
    show(`/pedido/o-1#${TOKEN}`)
    expect(
      await screen.findByRole('heading', { name: 'No encontramos ese pedido' }),
    ).toBeInTheDocument()
  })

  it('shows an error with a retry when the API fails', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 503 }))
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('No pudimos cargar tu pedido.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('47')).toBeInTheDocument()
  })

  it('shows an error when the network is down', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('No pudimos cargar tu pedido.')).toBeInTheDocument()
  })

  it('speaks Galician when the customer picks GL', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await userEvent.click(screen.getByRole('link', { name: 'GL' }))
    expect(screen.getByText('O teu número')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'GL' })).toHaveAttribute('aria-current', 'true')
  })

  it('closes the stream when the page is left', async () => {
    const view = show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    view.unmount()
    expect(stream().closed).toBe(true)
  })

  it('shows a note on a line', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('poco hecha')).toBeInTheDocument()
  })
})

describe('the tracking page for a signed-in customer', () => {
  it('reads the order with the customer session when the link has no token', async () => {
    show('/pedido/o-1')
    expect(await screen.findByText('47')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/me/orders/o-1', { cache: 'no-store' })
    await waitFor(() => expect(stream().url).toBe('/api/v1/orders/o-1/events'))
    stream().open()
    stream().send('ready', '2026-11-20T20:25:00.000Z')
    expect(screen.getByRole('heading', { name: '¡Pedido listo!' })).toBeInTheDocument()
  })

  it.each([401, 404])('shows the not found message when the API answers %i', async (status) => {
    fetchMock.mockResolvedValue(new Response('{}', { status }))
    show('/pedido/o-1')
    expect(
      await screen.findByRole('heading', { name: 'No encontramos ese pedido' }),
    ).toBeInTheDocument()
  })

  it('reads the order again with the session when the stream is refused', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    show('/pedido/o-1')
    await screen.findByText('47')
    await act(() => vi.advanceTimersByTimeAsync(10))
    stream().fail(2)
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...order, status: 'preparing' }), { status: 200 }),
    )
    await act(() => vi.advanceTimersByTimeAsync(15_000))
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/me/orders/o-1', { cache: 'no-store' })
    expect(screen.getByText('Preparando', { selector: '.tag' })).toBeInTheDocument()
  })
})

describe('the rating on the tracking page', () => {
  const answer = (status: string) =>
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ ...order, status }), { status: 200 })),
    )
  const stars = () => screen.queryByRole('radiogroup', { name: 'Valoración' })

  it.each(['collected', 'paid'])('asks for a rating when the order is %s', async (status) => {
    answer(status)
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByRole('heading', { name: '¿Qué tal estaba?' })).toBeInTheDocument()
    expect(stars()).toBeInTheDocument()
  })

  it.each(['new', 'preparing', 'ready', 'cancelled'])(
    'does not ask when the order is %s',
    async (status) => {
      answer(status)
      show(`/pedido/o-1#${TOKEN}`)
      await screen.findByText('2× Pulpo á feira · Media')
      expect(stars()).toBeNull()
    },
  )

  it('does not ask in the account view, which has no token', async () => {
    answer('collected')
    show('/pedido/o-1')
    await screen.findByText('47')
    expect(stars()).toBeNull()
  })

  it('appears when the stream says the order was collected', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    await waitFor(() => stream())
    expect(stars()).toBeNull()
    stream().send('collected', '2026-11-20T20:30:00.000Z')
    expect(stars()).toBeInTheDocument()
  })

  it('sends the rating with the token of the link and shows thanks after a reload', async () => {
    answer('collected')
    const view = show(`/pedido/o-1#${TOKEN}`)
    await userEvent.click(await screen.findByRole('radio', { name: '5 de 5' }))
    fetchMock.mockImplementation(() => Promise.resolve(new Response('{}', { status: 201 })))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar valoración' }))
    expect(await screen.findByText('¡Gracias por tu valoración!')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/v1/orders/o-1/feedback',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Tracking-Token': TOKEN },
      }),
    )
    view.unmount()
    answer('collected')
    show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findByText('¡Gracias por tu valoración!')).toBeInTheDocument()
    expect(stars()).toBeNull()
  })
})

describe('other pages', () => {
  it('answers an unknown address with the not found message', () => {
    show('/nada')
    expect(screen.getByRole('heading', { name: 'No encontramos esa página' })).toBeInTheDocument()
  })
})

describe('push opt-in on the tracking page', () => {
  function supportPush() {
    vi.stubGlobal('Notification', { requestPermission: vi.fn().mockResolvedValue('denied') })
    vi.stubGlobal('PushManager', class {})
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
  }
  afterEach(() => Reflect.deleteProperty(navigator, 'serviceWorker'))

  it('offers the ready push to a new order and says so when the browser cannot', async () => {
    show(`/pedido/o-1#${TOKEN}`)
    await screen.findByText('47')
    expect(
      screen.getByText(
        'Este navegador no admite avisos. Si dejaste tu email, te escribiremos por correo.',
      ),
    ).toBeInTheDocument()
  })

  it('shows the button for an order that is waiting, and none once it is ready', async () => {
    supportPush()
    show(`/pedido/o-1#${TOKEN}`)
    expect(
      await screen.findByRole('button', { name: 'Avisarme cuando el pedido est\u00e9 listo' }),
    ).toBeInTheDocument()
    await waitFor(() => stream())
    await act(async () => stream().send('ready', '2026-11-20T20:25:00.000Z'))
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Avisarme cuando el pedido est\u00e9 listo' }),
      ).toBeNull(),
    )
  })

  it('uses the customer session when the page has no private link token', async () => {
    supportPush()
    fetchMock.mockResolvedValue(new Response(JSON.stringify(order), { status: 200 }))
    show('/pedido/o-1')
    expect(
      await screen.findByRole('button', { name: 'Avisarme cuando el pedido est\u00e9 listo' }),
    ).toBeInTheDocument()
  })
})

describe('the choices of an order', () => {
  it('shows them under each line, also when the same dish is there twice', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const name = '<img src=x onerror=alert(1)>'
    const raxo = (choice: string) => ({
      ...order.items[0],
      name: 'Raxo',
      modifiers: [{ id: choice, group_name: 'Salsa', name: choice, price_delta_cents: 0 }],
    })
    const items = [raxo('Dulce'), raxo('Picante'), raxo(name)]
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ...order, items }), { status: 200 }))
    const { container } = show(`/pedido/o-1#${TOKEN}`)
    expect(await screen.findAllByText('2× Raxo')).toHaveLength(3)
    expect(screen.getByText(/Dulce/)).toBeInTheDocument()
    expect(screen.getByText(/Picante/)).toBeInTheDocument()
    expect(container.textContent).toContain(name)
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(errors.mock.calls.flat().join(' ')).not.toContain('same key')
    errors.mockRestore()
  })
})
