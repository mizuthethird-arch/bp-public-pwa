import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutForm } from './CheckoutForm'

const SLOT_A = '2026-12-17T12:00:00.000Z'
const SLOT_B = '2026-12-17T12:15:00.000Z'

const cart = [
  { variant_id: 'v-1', name: 'Pulpo · Ración', price_cents: 1450, qty: 2 },
  { variant_id: 'v-2', name: 'Tortilla', price_cents: 900, qty: 1 },
]

interface Routes {
  slots?: () => Response
  quote?: (body: { items: { qty: number }[]; pickup: string }) => Response
  place?: (body: Record<string, unknown>, key: string) => Response
  me?: () => Response
  status?: () => Response
  intent?: () => Response
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })

const slotsBody = {
  asap: { starts_at: SLOT_A, remaining: 3 },
  slots: [
    { starts_at: SLOT_A, remaining: 3 },
    { starts_at: SLOT_B, remaining: 1 },
  ],
}

function server(routes: Routes = {}) {
  return vi.fn((url: string, init?: RequestInit) => {
    const body = (init?.body === undefined ? {} : JSON.parse(init.body as string)) as never
    if (url === '/api/v1/pickup-slots')
      return Promise.resolve(routes.slots?.() ?? json(200, slotsBody))
    if (url === '/api/v1/me') return Promise.resolve(routes.me?.() ?? json(401, {}))
    if (url === '/api/v1/venue/public-status')
      return Promise.resolve(routes.status?.() ?? json(200, { online_payment_enabled: false }))
    if (url.endsWith('/payment-intent'))
      return Promise.resolve(routes.intent?.() ?? json(404, { error: { code: 'not_found' } }))
    if (url === '/api/v1/orders/quote') {
      const answer = routes.quote?.(body)
      if (answer !== undefined) return Promise.resolve(answer)
      const total = (body as { items: { qty: number }[] }).items.reduce(
        (sum, item) => sum + item.qty,
        0,
      )
      return Promise.resolve(json(200, { total_cents: total * 1000, pickup_at: SLOT_A, items: [] }))
    }
    const key = (init?.headers as Record<string, string>)['Idempotency-Key'] as string
    return Promise.resolve(
      routes.place?.(body, key) ??
        json(201, {
          id: 'o-1',
          number: '7',
          pickup_at: SLOT_A,
          total_cents: 3800,
          tracking_token: 'tok',
        }),
    )
  })
}

let keys = 0
const newKey = () => `key-${String((keys += 1))}`
const go = vi.fn()

function show(fetcher: ReturnType<typeof server>, lang: 'es' | 'gl' = 'es') {
  return render(
    <CheckoutForm
      lang={lang}
      fetcher={fetcher as unknown as typeof fetch}
      session={sessionStorage}
      local={localStorage}
      newKey={newKey}
      go={go}
    />,
  )
}

beforeEach(() => {
  keys = 0
  go.mockReset()
  sessionStorage.setItem('bp-cart', JSON.stringify(cart))
  localStorage.clear()
})

describe('the checkout', () => {
  it('shows the cart, the server total, the slots and pay at pickup', async () => {
    show(server())
    expect(screen.getByRole('heading', { name: 'Tu pedido' })).toBeInTheDocument()
    expect(screen.getByText('Pulpo · Ración')).toBeInTheDocument()
    expect(await screen.findByText('30,00 €')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Lo antes posible/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('Pago al recoger')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    )
  })

  it('links the privacy policy in Galician', () => {
    show(server(), 'gl')
    expect(screen.getByRole('link', { name: 'política de privacidade' })).toHaveAttribute(
      'href',
      '/gl/privacidad',
    )
  })

  it('places a guest order, empties the cart, keeps the token and shows the number', async () => {
    const fetcher = server()
    const dispatched = vi.spyOn(window, 'dispatchEvent')
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(await screen.findByText('7')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pedido hecho' })).toBeInTheDocument()
    expect(screen.getByText('38,00 €')).toBeInTheDocument()
    expect(go).toHaveBeenCalledWith('/pedido?id=o-1#tok')
    expect(screen.getByRole('link', { name: 'Seguir mi pedido' })).toHaveAttribute(
      'href',
      '/pedido?id=o-1#tok',
    )
    expect(sessionStorage.getItem('bp-cart')).toBeNull()
    expect(JSON.parse(localStorage.getItem('bp-last-order') as string)).toEqual({
      id: 'o-1',
      token: 'tok',
    })
    expect(dispatched).toHaveBeenCalled()
    const call = fetcher.mock.calls.find(([url]) => url === '/api/v1/orders') as [
      string,
      RequestInit,
    ]
    expect(JSON.parse(call[1].body as string)).toMatchObject({
      customer_name: 'Ana',
      pickup: 'asap',
      locale: 'es',
    })
  })

  it('changes quantities, asks for a new quote and drops a line at zero', async () => {
    const fetcher = server()
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.click(screen.getByRole('button', { name: 'Uno más de Tortilla' }))
    expect(await screen.findByText('40,00 €')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Uno menos de Tortilla' }))
    await userEvent.click(screen.getByRole('button', { name: 'Uno menos de Tortilla' }))
    expect(screen.queryByText('Tortilla')).not.toBeInTheDocument()
    expect(JSON.parse(sessionStorage.getItem('bp-cart') as string)).toHaveLength(1)
  })

  it('sends the slot chosen and a new key after a change', async () => {
    const fetcher = server({ place: () => json(409, { error: { code: 'slot_full' } }) })
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: /13:15/ }))
    expect(screen.getByRole('button', { name: /13:15/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa hora se acaba de llenar')
    const places = fetcher.mock.calls.filter(([url]) => url === '/api/v1/orders') as [
      string,
      RequestInit,
    ][]
    expect(JSON.parse(places[0]?.[1].body as string)).toMatchObject({ pickup: SLOT_B })
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/v1/pickup-slots').length).toBe(2)
  })

  it('reuses the same key when the same order is sent again after a network error', async () => {
    let first = true
    const seen: string[] = []
    const fetcher = server({
      place: (_body, key) => {
        seen.push(key)
        if (first) {
          first = false
          return json(500, 'down')
        }
        return json(201, {
          id: 'o-1',
          number: '8',
          pickup_at: SLOT_A,
          total_cents: 3800,
          tracking_token: 'tok',
        })
      },
    })
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No sabemos si tu pedido ha llegado')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(await screen.findByText('8')).toBeInTheDocument()
    expect(seen[0]).toBe(seen[1])
  })

  it('fills the details of a signed-in customer', async () => {
    show(
      server({
        me: () =>
          json(200, { display_name: 'Ana Pérez', email: 'ana@example.test', phone: '600111222' }),
      }),
    )
    await waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez'))
    expect(screen.getByLabelText('Email (opcional)')).toHaveValue('ana@example.test')
    expect(screen.getByLabelText('Teléfono (opcional)')).toHaveValue('600111222')
  })

  it('keeps the button off until there is a name, and writes notes and phone', async () => {
    const fetcher = server()
    show(fetcher)
    await screen.findByText('30,00 €')
    expect(screen.getByRole('button', { name: 'Hacer el pedido' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.type(screen.getByLabelText('Teléfono (opcional)'), '600111222')
    await userEvent.type(screen.getByLabelText('Email (opcional)'), 'a@b.test')
    await userEvent.type(screen.getByLabelText('Notas para la cocina (opcional)'), 'Sin cebolla')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    await screen.findByText('7')
    const call = fetcher.mock.calls.find(([url]) => url === '/api/v1/orders') as [
      string,
      RequestInit,
    ]
    expect(JSON.parse(call[1].body as string)).toMatchObject({
      customer_phone: '600111222',
      customer_email: 'a@b.test',
      notes: 'Sin cebolla',
    })
  })

  it('says when a dish is no longer available and blocks the order', async () => {
    show(server({ quote: () => json(409, { error: { code: 'product_unavailable' } }) }))
    expect(await screen.findByRole('alert')).toHaveTextContent('se ha agotado')
    expect(screen.getByRole('button', { name: 'Hacer el pedido' })).toBeDisabled()
  })

  it('says the bar is not taking orders when there are no free slots today', async () => {
    show(server({ slots: () => json(200, { asap: null, slots: [] }) }))
    expect(await screen.findByText('Ahora mismo no aceptamos pedidos.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hacer el pedido' })).toBeDisabled()
  })

  it('picks the first slot when asap is not possible', async () => {
    const fetcher = server({
      slots: () => json(200, { asap: null, slots: [{ starts_at: SLOT_B, remaining: 2 }] }),
    })
    show(fetcher)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /13:15/ })).toHaveAttribute('aria-pressed', 'true'),
    )
    expect(screen.queryByRole('button', { name: /Lo antes posible/ })).not.toBeInTheDocument()
  })

  it('shows the error of a refused order, and rate limits', async () => {
    const fetcher = server({ place: () => json(429, {}) })
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos')
  })

  it('shows a general message for an unknown refusal', async () => {
    show(server({ quote: () => json(400, { error: { code: 'validation_error' } }) }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo no ha ido bien')
  })

  it('shows the empty cart with a link back to the carta, in Galician', () => {
    sessionStorage.clear()
    show(server(), 'gl')
    expect(screen.getByText('O teu pedido está baleiro.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver a carta' })).toHaveAttribute('href', '/gl/carta')
  })

  it('does not send twice while the first order is on its way', async () => {
    let release: (value: Response) => void = () => undefined
    const fetcher = server()
    fetcher.mockImplementationOnce(fetcher.getMockImplementation() as never)
    const base = fetcher.getMockImplementation() as (
      url: string,
      init?: RequestInit,
    ) => Promise<Response>
    fetcher.mockImplementation((url: string, init?: RequestInit) =>
      url === '/api/v1/orders'
        ? new Promise<Response>((resolve) => (release = resolve))
        : base(url, init),
    )
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled()
    await act(async () => {
      release(
        json(201, {
          id: 'o-1',
          number: '9',
          pickup_at: SLOT_A,
          total_cents: 100,
          tracking_token: 't',
        }),
      )
      await Promise.resolve()
    })
    expect(await screen.findByText('9')).toBeInTheDocument()
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/v1/orders')).toHaveLength(1)
  })

  it('says it cannot connect when the slots cannot be read', async () => {
    show(server({ slots: () => json(500, 'down') }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No hemos podido conectar')
    expect(screen.getByRole('button', { name: 'Hacer el pedido' })).toBeDisabled()
  })

  it('can still order after a full slot when the same time stays free', async () => {
    let tries = 0
    const fetcher = server({
      place: () =>
        (tries += 1) === 1
          ? json(409, { error: { code: 'slot_full' } })
          : json(201, {
              id: 'o-1',
              number: '5',
              pickup_at: SLOT_A,
              total_cents: 3800,
              tracking_token: 't',
            }),
    })
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(await screen.findByText('5')).toBeInTheDocument()
  })

  it.each([
    ['saga_failed', 'es', 'Nombre', 'Hacer el pedido', 'no se ha guardado'],
    ['payment_failed', 'es', 'Nombre', 'Hacer el pedido', 'No se ha cobrado nada'],
    ['saga_failed', 'gl', 'Nome', 'Facer o pedido', 'non se gardou'],
    ['payment_failed', 'gl', 'Nome', 'Facer o pedido', 'Non se cobrou nada'],
  ] as const)(
    'tells the customer when the order fails with %s (%s)',
    async (code, lang, name, button, text) => {
      show(server({ place: () => json(409, { error: { code } }) }), lang)
      await screen.findByText('30,00 €')
      await userEvent.type(screen.getByLabelText(name), 'Ana')
      await userEvent.click(screen.getByRole('button', { name: button }))
      expect(await screen.findByRole('alert')).toHaveTextContent(text)
      expect(screen.getByRole('button', { name: button })).toBeEnabled()
    },
  )

  it('takes a Galician order to the tracking page in Galician', async () => {
    show(server(), 'gl')
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nome'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Facer o pedido' }))
    expect(await screen.findByRole('link', { name: 'Seguir o meu pedido' })).toHaveAttribute(
      'href',
      '/gl/pedido?id=o-1#tok',
    )
    expect(go).toHaveBeenCalledWith('/gl/pedido?id=o-1#tok')
  })
})

describe('paying online at checkout', () => {
  const onlineOn = () => json(200, { online_payment_enabled: true })
  const page = () => json(200, { status: 'open', redirect_url: 'https://pay.test/s/cs_1' })

  it('shows only pay at pickup while online payment is off', async () => {
    show(server())
    await screen.findByText('30,00 €')
    expect(screen.queryByRole('button', { name: /Pagar ahora/ })).toBeNull()
  })

  it('offers pay now next to pay at pickup, with pay at pickup chosen first', async () => {
    show(server({ status: onlineOn }))
    const now = await screen.findByRole('button', {
      name: /Pagar ahora con tarjeta, Bizum o wallet/,
    })
    expect(now).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /Pago al recoger/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('places an online order, keeps the cart and opens the provider page', async () => {
    const fetcher = server({ status: onlineOn, intent: page })
    show(fetcher)
    await userEvent.click(await screen.findByRole('button', { name: /Pagar ahora/ }))
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await screen.findByText('30,00 €')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    await waitFor(() => expect(go).toHaveBeenCalledWith('https://pay.test/s/cs_1'))
    const call = fetcher.mock.calls.find(([url]) => url === '/api/v1/orders') as [
      string,
      RequestInit,
    ]
    expect(JSON.parse(call[1].body as string).payment_mode).toBe('online')
    expect(sessionStorage.getItem('bp-cart')).not.toBeNull()
    expect(JSON.parse(localStorage.getItem('bp-last-order') as string)).toEqual({
      id: 'o-1',
      token: 'tok',
    })
    expect(screen.getByRole('button', { name: 'Abriendo el pago…' })).toBeDisabled()
  })

  it('says the payment could not open and lets the customer try again or pay at pickup', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    show(server({ status: onlineOn }))
    await userEvent.click(await screen.findByRole('button', { name: /Pagar ahora/ }))
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await screen.findByText('30,00 €')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    await act(() => vi.advanceTimersByTimeAsync(16_000))
    expect(await screen.findByRole('alert')).toHaveTextContent('No hemos podido abrir el pago.')
    expect(go).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Pago al recoger/ }))
    expect(screen.queryByRole('alert')).toBeNull()
    vi.useRealTimers()
  })

  it('offers pay now in Galician', async () => {
    show(server({ status: onlineOn }), 'gl')
    expect(
      await screen.findByRole('button', { name: /Pagar agora con tarxeta/ }),
    ).toBeInTheDocument()
  })
})
