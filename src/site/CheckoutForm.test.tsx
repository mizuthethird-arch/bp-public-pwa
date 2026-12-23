import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutForm } from './CheckoutForm'
import { CHECKOUT_TEXTS } from './checkout-texts'
import type { Lang } from './types'

const SLOT_A = '2026-12-17T12:00:00.000Z'
const SLOT_B = '2026-12-17T12:15:00.000Z'

const cart = [
  { variant_id: 'v-1', name: 'Pulpo · Ración', price_cents: 1450, qty: 2 },
  { variant_id: 'v-2', name: 'Tortilla', price_cents: 900, qty: 1 },
]

interface Routes {
  slots?: () => Response
  quote?: (body: {
    items: { qty: number }[]
    pickup: string
    promo_code?: string
  }) => Response | undefined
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

const quoteOf = (cents: number, extra: object = {}) => ({
  items: [],
  subtotal_cents: cents,
  discount_cents: 0,
  total_cents: cents,
  pickup_at: SLOT_A,
  warnings: [],
  ...extra,
})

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
      return Promise.resolve(json(200, quoteOf(total * 1000)))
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

function show(fetcher: ReturnType<typeof server>, lang: Lang = 'es') {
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

  it.each(['en', 'pt'] as const)('places an order from the %s page in Spanish', async (lang) => {
    const texts = CHECKOUT_TEXTS[lang]
    const place = vi.fn(() =>
      json(201, {
        id: 'o-1',
        number: '7',
        pickup_at: SLOT_A,
        total_cents: 3800,
        tracking_token: 'tok',
      }),
    )
    show(server({ place }), lang)
    await screen.findByText('30,00 €')
    expect(screen.getByRole('link', { name: texts.privacyLink })).toHaveAttribute(
      'href',
      `/${lang}/privacidad`,
    )
    await userEvent.type(screen.getByLabelText(texts.name), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: texts.place }))
    await waitFor(() => expect(go).toHaveBeenCalledWith(`/${lang}/pedido?id=o-1#tok`))
    expect(place).toHaveBeenCalledWith(expect.objectContaining({ locale: 'es' }), 'key-4')
  })

  it.each(['en', 'pt'] as const)('links an empty cart to the %s carta', (lang) => {
    sessionStorage.clear()
    show(server(), lang)
    expect(screen.getByRole('link', { name: CHECKOUT_TEXTS[lang].backToCarta })).toHaveAttribute(
      'href',
      `/${lang}/carta`,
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

describe('ordering from a table', () => {
  const TOKEN = 'a1'.repeat(16)
  const OTHER = 'b2'.repeat(16)
  const url = `/api/v1/qr/${TOKEN}/orders`
  const DEAD = 'Este QR ya no es válido'
  const HOUR = 60 * 60 * 1000

  const sit = (label = '4', token = TOKEN, at = Date.now()) =>
    sessionStorage.setItem('bp-table', JSON.stringify({ token, label, zone: 'Terraza', at }))
  const tell = () => act(() => void window.dispatchEvent(new Event('bp-table')))
  const refuse = (status: number, code: string) => () => json(status, { error: { code } })
  const send = async (name = 'Hacer el pedido') => {
    await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name }))
  }
  const placed = (fetcher: ReturnType<typeof server>) =>
    fetcher.mock.calls
      .filter(([path]) => path === '/api/v1/orders' || path.startsWith('/api/v1/qr/'))
      .map(([path, init]) => ({
        path,
        key: (init?.headers as Record<string, string>)['Idempotency-Key'],
        body: JSON.parse(init?.body as string) as Record<string, unknown>,
      }))

  async function fill(fetcher: ReturnType<typeof server>) {
    show(fetcher)
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
  }

  beforeEach(() => {
    sessionStorage.removeItem('bp-table')
  })

  it('names the table and asks for no pickup time and no payment', async () => {
    sit()
    show(server({ status: () => json(200, { online_payment_enabled: true }) }))
    expect(await screen.findByText('30,00 €')).toBeInTheDocument()
    expect(screen.getByText('Para la mesa 4')).toBeInTheDocument()
    expect(
      screen.getByText('Se suma a la cuenta de la mesa. Pagas al final, como siempre.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Hora de recogida')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Lo antes posible/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /13:15/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Pago al recoger')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Pagar ahora/ })).not.toBeInTheDocument()
  })

  it('places the order for the table and says it is on its way', async () => {
    sit()
    const fetcher = server()
    await fill(fetcher)
    await send()
    expect(
      await screen.findByRole('heading', { name: '¡Marchando para la mesa 4!' }),
    ).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.queryByText(/Recógelo a las/)).not.toBeInTheDocument()
    expect(screen.queryByText(/al recoger/)).not.toBeInTheDocument()
    const [order, ...more] = placed(fetcher)
    expect(more).toEqual([])
    expect(order?.path).toBe(url)
    expect(order?.body).toEqual({
      items: [
        { variant_id: 'v-1', qty: 2 },
        { variant_id: 'v-2', qty: 1 },
      ],
      customer_name: 'Ana',
      locale: 'es',
    })
    expect(sessionStorage.getItem('bp-cart')).toBeNull()
    expect(sessionStorage.getItem('bp-table')).not.toBeNull()
    expect(go).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Seguir mi pedido' })).toHaveAttribute(
      'href',
      '/pedido?id=o-1#tok',
    )
    expect(screen.getByRole('link', { name: 'Pedir algo más' })).toHaveAttribute('href', '/carta')
  })

  it('does not need a free pickup time, and asks for the price of a table', async () => {
    sit()
    const pickups: string[] = []
    const fetcher = server({
      slots: () => json(200, { asap: null, slots: [] }),
      quote: ({ pickup }) => {
        pickups.push(pickup)
        return json(200, quoteOf(3000))
      },
    })
    await fill(fetcher)
    expect(new Set(pickups)).toEqual(new Set(['table']))
    expect(screen.queryByText('Ahora mismo no aceptamos pedidos.')).not.toBeInTheDocument()
    await send()
    expect(await screen.findByText('¡Marchando para la mesa 4!')).toBeInTheDocument()
  })

  it('repeats the key of the same order, and uses a new one after a change', async () => {
    sit()
    const fetcher = server({ place: () => json(500, 'down') })
    await fill(fetcher)
    await send()
    expect(await screen.findByRole('alert')).toHaveTextContent('No sabemos si tu pedido ha llegado')
    await send()
    await waitFor(() => expect(placed(fetcher)).toHaveLength(2))
    await userEvent.type(screen.getByLabelText('Notas para la cocina (opcional)'), 'x')
    await send()
    await waitFor(() => expect(placed(fetcher)).toHaveLength(3))
    const [first, second, third] = placed(fetcher).map((order) => order.key)
    expect(second).toBe(first)
    expect(third).not.toBe(first)
  })

  it('follows a table scanned while the form is open, with a new key', async () => {
    sit()
    const fetcher = server({ place: () => json(500, 'down') })
    await fill(fetcher)
    await send()
    await screen.findByRole('alert')
    sit('7', OTHER)
    tell()
    expect(screen.getByText('Para la mesa 7')).toBeInTheDocument()
    await send()
    await waitFor(() => expect(placed(fetcher)).toHaveLength(2))
    const [first, second] = placed(fetcher)
    expect(second?.path).toBe(`/api/v1/qr/${OTHER}/orders`)
    expect(second?.key).not.toBe(first?.key)
  })

  it('goes back to pickup, with a new key, when the guest leaves the table', async () => {
    sit()
    const fetcher = server({ place: () => json(500, 'down') })
    await fill(fetcher)
    await send()
    await screen.findByRole('alert')
    sessionStorage.removeItem('bp-table')
    tell()
    expect(screen.queryByText('Para la mesa 4')).not.toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Lo antes posible/ })).toBeInTheDocument()
    expect(screen.getByText('Pago al recoger')).toBeInTheDocument()
    await send()
    await waitFor(() => expect(placed(fetcher)).toHaveLength(2))
    const [first, second] = placed(fetcher)
    expect(second?.path).toBe('/api/v1/orders')
    expect(second?.body).toMatchObject({ pickup: 'asap', payment_mode: 'at_pickup' })
    expect(second?.key).not.toBe(first?.key)
  })

  it.each([
    [410, 'qr_rotated'],
    [404, 'not_found'],
  ])('leaves the table and keeps the cart on a %i', async (status, code) => {
    sit()
    const changed = vi.fn()
    window.addEventListener('bp-table', changed)
    await fill(server({ place: refuse(status, code) }))
    await send()
    expect(await screen.findByRole('alert')).toHaveTextContent(DEAD)
    window.removeEventListener('bp-table', changed)
    expect(changed).toHaveBeenCalled()
    expect(sessionStorage.getItem('bp-table')).toBeNull()
    expect(sessionStorage.getItem('bp-cart')).not.toBeNull()
    expect(screen.queryByText('Para la mesa 4')).not.toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
  })

  it.each([
    [
      503,
      'booking_unavailable',
      'No hemos podido comprobar la mesa. Vuelve a probar en un momento.',
    ],
    [409, 'not_accepting_orders', 'Ahora mismo no aceptamos pedidos.'],
    [429, 'too_many_requests', 'Demasiados intentos'],
  ])('keeps the table and the cart on a %i %s', async (status, code, text) => {
    sit()
    await fill(server({ place: refuse(status, code) }))
    await send()
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(sessionStorage.getItem('bp-table')).not.toBeNull()
    expect(sessionStorage.getItem('bp-cart')).not.toBeNull()
    expect(screen.getByText('Para la mesa 4')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hacer el pedido' })).toBeEnabled()
  })

  it.each([
    ['older than four hours', () => sit('4', TOKEN, Date.now() - 5 * HOUR)],
    ['broken', () => sessionStorage.setItem('bp-table', '{')],
  ])('orders for pickup as always when the stored table is %s', async (_case, prepare) => {
    prepare()
    const fetcher = server()
    await fill(fetcher)
    expect(screen.getByRole('button', { name: /Lo antes posible/ })).toBeInTheDocument()
    await send()
    expect(await screen.findByRole('heading', { name: 'Pedido hecho' })).toBeInTheDocument()
    expect(placed(fetcher).map((order) => order.path)).toEqual(['/api/v1/orders'])
  })

  it('speaks Galician', async () => {
    sit()
    show(server({ place: refuse(503, 'booking_unavailable') }), 'gl')
    await screen.findByText('30,00 €')
    expect(screen.getByText('Para a mesa 4')).toBeInTheDocument()
    expect(screen.getByText(/^Súmase á conta da mesa\./)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Nome'), 'Ana')
    await send('Facer o pedido')
    expect(await screen.findByRole('alert')).toHaveTextContent('Non puidemos comprobar a mesa.')
  })

  it('says in Galician that the order is on its way or that the QR is dead', async () => {
    sit()
    let dead = true
    const fetcher = server({
      place: () => (dead ? json(410, { error: { code: 'qr_rotated' } }) : (undefined as never)),
    })
    show(fetcher, 'gl')
    await screen.findByText('30,00 €')
    await userEvent.type(screen.getByLabelText('Nome'), 'Ana')
    await send('Facer o pedido')
    expect(await screen.findByRole('alert')).toHaveTextContent('Este QR xa non é válido')
    dead = false
    sit()
    tell()
    await send('Facer o pedido')
    expect(
      await screen.findByRole('heading', { name: 'Marchando para a mesa 4!' }),
    ).toBeInTheDocument()
  })
})

describe('a cart with choices', () => {
  const raxo = (qty: number, id: string, name: string) => ({
    variant_id: 'v-raxo',
    name: 'Raxo',
    price_cents: 1000,
    qty,
    modifiers: [{ id, name }],
  })
  const saved = () => JSON.parse(sessionStorage.getItem('bp-cart') as string) as unknown

  beforeEach(() => {
    sessionStorage.clear()
    sessionStorage.setItem(
      'bp-cart',
      JSON.stringify([raxo(1, 'm-1', 'Dulce'), raxo(1, 'm-2', 'Picante')]),
    )
  })

  it('shows the choices of each line and changes only that line', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    show(server())
    expect(await screen.findByText('20,00 €')).toBeInTheDocument()
    expect(screen.getByText(/Dulce/)).toBeInTheDocument()
    expect(screen.getByText(/Picante/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Uno más de Raxo.*Picante/ }))
    expect(saved()).toEqual([raxo(1, 'm-1', 'Dulce'), raxo(2, 'm-2', 'Picante')])
    await userEvent.click(screen.getByRole('button', { name: /^Uno menos de Raxo.*Dulce/ }))
    expect(saved()).toEqual([raxo(2, 'm-2', 'Picante')])
    expect(errors.mock.calls.flat().join(' ')).not.toContain('same key')
    errors.mockRestore()
  })

  it('sends the ids of the choices and no price, with a new key after a change', async () => {
    const seen: { key: string; items: unknown }[] = []
    const fetcher = server({
      place: (body, key) => {
        seen.push({ key, items: body['items'] })
        return json(500, 'down')
      },
    })
    show(fetcher)
    await screen.findByText('20,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: /^Uno menos de Raxo.*Dulce/ }))
    await screen.findByText('10,00 €', { selector: '.tot *' })
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    await waitFor(() => expect(seen).toHaveLength(2))
    expect(seen[0]?.items).toEqual([
      { variant_id: 'v-raxo', qty: 1, modifiers: ['m-1'] },
      { variant_id: 'v-raxo', qty: 1, modifiers: ['m-2'] },
    ])
    expect(seen[1]?.items).toEqual([{ variant_id: 'v-raxo', qty: 1, modifiers: ['m-2'] }])
    expect(seen[1]?.key).not.toBe(seen[0]?.key)
  })

  it.each([
    ['es', 'modifier_unavailable'],
    ['es', 'modifier_choices'],
    ['es', 'bundle_not_served'],
    ['gl', 'modifier_unavailable'],
    ['gl', 'modifier_choices'],
    ['gl', 'bundle_not_served'],
  ] as const)('explains in %s the refusal %s', async (lang, code) => {
    const message = CHECKOUT_TEXTS[lang].errors[code]
    expect(message).toBeTruthy()
    show(server({ quote: () => json(409, { error: { code } }) }), lang)
    expect(await screen.findByRole('alert')).toHaveTextContent(message as string)
  })

  it('shows a choice with HTML as text', () => {
    const name = '<img src=x onerror=alert(1)>'
    sessionStorage.setItem('bp-cart', JSON.stringify([raxo(1, 'm-1', name)]))
    const { container } = show(server())
    expect(container.textContent).toContain(name)
    expect(container.querySelector('img')).toBeNull()
  })
})

describe('the promo code', () => {
  const promoServer = (place?: Routes['place']) =>
    server({
      quote: ({ promo_code: code }) => {
        if (code === undefined) return json(200, quoteOf(3000))
        if (code === 'PRAZA10')
          return json(200, quoteOf(3000, { discount_cents: 300, total_cents: 2700 }))
        if (code === 'CAIDO') return json(200, quoteOf(3000, { warnings: ['PROMO_UNAVAILABLE'] }))
        return json(409, { error: { code } })
      },
      ...(place && { place }),
    })
  const field = () => screen.getByLabelText('Código promocional')

  it.each(['the button', 'Enter'])(
    'takes the discount off with %s and sends the code',
    async (way) => {
      const place = vi.fn(() =>
        json(201, {
          id: 'o-1',
          number: '7',
          pickup_at: SLOT_A,
          total_cents: 2700,
          tracking_token: 'tok',
        }),
      )
      show(promoServer(place))
      await screen.findByText('30,00 €')
      expect(screen.getByRole('button', { name: 'Aplicar' })).toBeDisabled()
      await userEvent.type(field(), ` PRAZA10${way === 'Enter' ? '{Enter}' : ''}`)
      if (way !== 'Enter') await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
      expect(await screen.findByText('PRAZA10 aplicado: −3,00 €')).toBeInTheDocument()
      expect(screen.getByText('27,00 €')).toBeInTheDocument()
      expect(screen.getByText('Descuento')).toBeInTheDocument()
      expect(place).not.toHaveBeenCalled()
      await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
      await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
      await waitFor(() =>
        expect(place).toHaveBeenCalledWith(
          expect.objectContaining({ promo_code: 'PRAZA10' }),
          expect.any(String),
        ),
      )
    },
  )

  it('goes back to the full price when the code is removed', async () => {
    show(promoServer())
    await screen.findByText('30,00 €')
    await userEvent.type(field(), 'PRAZA10{Enter}')
    await screen.findByText('27,00 €')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }))
    expect(await screen.findByText('30,00 €')).toBeInTheDocument()
    expect(field()).toHaveValue('')
    expect(screen.queryByText('Descuento')).not.toBeInTheDocument()
  })

  it.each([
    ['promo_invalid', 'Este código no existe.'],
    ['promo_expired', 'Este código ha caducado o aún no ha empezado.'],
    ['promo_used_up', 'Este código ya se ha usado todas las veces posibles.'],
    ['promo_min_basket', 'Tu pedido no llega al mínimo de este código.'],
    ['CAIDO', 'Ahora no podemos comprobar códigos. Vuelve a probar en un momento.'],
  ])('says why %s is refused and keeps the full price', async (code, message) => {
    show(promoServer())
    await screen.findByText('30,00 €')
    await userEvent.type(field(), `${code}{Enter}`)
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    expect(await screen.findByText('30,00 €')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('drops a code that stops working when the order is sent', async () => {
    show(promoServer(() => json(409, { error: { code: 'promo_used_up' } })))
    await screen.findByText('30,00 €')
    await userEvent.type(field(), 'PRAZA10{Enter}')
    await screen.findByText('27,00 €')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ana')
    await userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))
    expect(
      await screen.findByText('Este código ya se ha usado todas las veces posibles.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('30,00 €')).toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
  })
})

describe('the prices of the quote', () => {
  it('shows what the server charges for each line, and asks again every minute', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    let line = 1200
    const fetcher = server({
      quote: () =>
        json(
          200,
          quoteOf(line, { items: [{ variant_id: 'v-1', name: 'x', qty: 2, line_cents: line }] }),
        ),
    })
    const { unmount } = show(fetcher)
    expect(await screen.findAllByText('12,00 €')).toHaveLength(2)
    line = 2900
    act(() => void vi.advanceTimersByTime(60_000))
    expect(await screen.findAllByText('29,00 €')).toHaveLength(2)
    unmount()
    vi.useRealTimers()
  })
})
