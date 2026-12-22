import { describe, expect, it, vi } from 'vitest'
import {
  changeQty,
  getQuote,
  getPaymentSession,
  getSlots,
  lastOrderToken,
  lineKey,
  onlinePaymentEnabled,
  placeOrder,
  placeTableOrder,
  readCart,
  readProfile,
  saveCart,
  saveLastOrder,
  waitForPaymentPage,
  type CartLine,
} from './checkout'

const line = (qty: number, id = 'v-1'): CartLine => ({
  variant_id: id,
  name: 'Pulpo',
  price_cents: 1450,
  qty,
})

const answer = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))

const memory = (value: string | null = null) => {
  let saved = value
  return {
    getItem: () => saved,
    setItem: (_key: string, next: string) => {
      saved = next
    },
    removeItem: () => {
      saved = null
    },
    read: () => saved,
  }
}

describe('readCart', () => {
  it('reads the lines of the visit and drops broken ones', () => {
    const store = memory(
      JSON.stringify([line(2), { variant_id: 'x', qty: 'a' }, { qty: 1 }, line(0, 'v-2')]),
    )
    expect(readCart(store)).toEqual([line(2)])
  })

  it('answers an empty cart for nothing, broken JSON or a value that is not a list', () => {
    expect(readCart(memory())).toEqual([])
    expect(readCart(memory('nope'))).toEqual([])
    expect(readCart(memory('{"a":1}'))).toEqual([])
  })
})

describe('saveCart and changeQty', () => {
  it('saves the lines and removes the key when the cart is empty', () => {
    const store = memory()
    saveCart(store, [line(1)])
    expect(JSON.parse(store.read() as string)).toEqual([line(1)])
    saveCart(store, [])
    expect(store.read()).toBeNull()
  })

  it('adds and takes away one, stops at 20 and drops a line at 0', () => {
    expect(changeQty([line(1)], 'v-1', 1)).toEqual([line(2)])
    expect(changeQty([line(20)], 'v-1', 1)).toEqual([line(20)])
    expect(changeQty([line(1), line(1, 'v-2')], 'v-1', -1)).toEqual([line(1, 'v-2')])
  })
})

describe('the order routes', () => {
  it('reads the free pickup slots of today', async () => {
    const fetcher = answer(200, { asap: null, slots: [] })
    expect(await getSlots(fetcher)).toEqual({ ok: true, value: { asap: null, slots: [] } })
    expect(fetcher).toHaveBeenCalledWith('/api/v1/pickup-slots', { cache: 'no-store' })
  })

  it('asks the server for the quote with only the variant and the quantity', async () => {
    const fetcher = answer(200, { total_cents: 2900 })
    const quote = await getQuote(fetcher, [line(2)], 'asap')
    expect(quote).toEqual({ ok: true, value: { total_cents: 2900 } })
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/orders/quote')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ variant_id: 'v-1', qty: 2 }],
      pickup: 'asap',
    })
  })

  it('places the order with the idempotency key and leaves out empty details', async () => {
    const fetcher = answer(201, { id: 'o-1' })
    await placeOrder(fetcher, 'key-1', [line(1)], '2026-12-17T12:00:00.000Z', 'gl', {
      name: ' Ana ',
      phone: '',
      email: 'ana@example.test',
      notes: ' ',
    })
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/orders')
    expect(init.headers).toMatchObject({ 'Idempotency-Key': 'key-1' })
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ variant_id: 'v-1', qty: 1 }],
      pickup: '2026-12-17T12:00:00.000Z',
      customer_name: 'Ana',
      customer_email: 'ana@example.test',
      locale: 'gl',
      payment_mode: 'at_pickup',
    })
  })

  it('sends the phone and the notes when they are given', async () => {
    const fetcher = answer(201, { id: 'o-1' })
    await placeOrder(fetcher, 'k', [line(1)], 'asap', 'es', {
      name: 'Ana',
      phone: '600 111 222',
      email: '',
      notes: 'Sin cebolla',
    })
    const body = JSON.parse((fetcher.mock.calls[0] as [string, RequestInit])[1].body as string)
    expect(body).toMatchObject({ customer_phone: '600 111 222', notes: 'Sin cebolla' })
    expect(body).not.toHaveProperty('customer_email')
  })

  it('answers the error code of a refusal, rate_limited for 429 and network when it cannot reach', async () => {
    expect(
      await getQuote(answer(409, { error: { code: 'slot_full' } }), [line(1)], 'asap'),
    ).toEqual({ ok: false, code: 'slot_full' })
    expect(await getSlots(answer(429, {}))).toEqual({ ok: false, code: 'rate_limited' })
    expect(await getSlots(answer(500, 'oops'))).toEqual({ ok: false, code: 'network' })
    expect(await getSlots(vi.fn().mockRejectedValue(new Error('down')))).toEqual({
      ok: false,
      code: 'network',
    })
  })
})

describe('readProfile', () => {
  it('gives the name, email and phone of a signed-in customer', async () => {
    const fetcher = answer(200, { display_name: 'Ana', email: 'a@b.test', phone: '600111222' })
    expect(await readProfile(fetcher)).toEqual({
      name: 'Ana',
      email: 'a@b.test',
      phone: '600111222',
      notes: '',
    })
  })

  it('fills empty values when the profile has none, and answers null for a guest', async () => {
    expect(await readProfile(answer(200, { display_name: null, email: 'a@b.test' }))).toEqual({
      name: '',
      email: 'a@b.test',
      phone: '',
      notes: '',
    })
    expect(await readProfile(answer(401, {}))).toBeNull()
    expect(await readProfile(vi.fn().mockRejectedValue(new Error('down')))).toBeNull()
  })
})

describe('saveLastOrder', () => {
  it('keeps the id and the private token so the footer can follow the order', () => {
    const store = memory()
    saveLastOrder(store, { id: 'o-1', tracking_token: 'abc' })
    expect(JSON.parse(store.read() as string)).toEqual({ id: 'o-1', token: 'abc' })
  })
})

describe('online payment', () => {
  it('sends the payment mode chosen with the order', async () => {
    const fetcher = answer(201, { id: 'o-1' })
    await placeOrder(
      fetcher,
      'k',
      [line(1)],
      'asap',
      'es',
      { name: 'Ana', phone: '', email: '', notes: '' },
      'online',
    )
    const body = JSON.parse((fetcher.mock.calls[0] as [string, RequestInit])[1].body as string)
    expect(body.payment_mode).toBe('online')
  })

  it('offers paying online only when the public status says so', async () => {
    expect(await onlinePaymentEnabled(answer(200, { online_payment_enabled: true }))).toBe(true)
    expect(await onlinePaymentEnabled(answer(200, { online_payment_enabled: false }))).toBe(false)
    expect(await onlinePaymentEnabled(answer(200, {}))).toBe(false)
    expect(await onlinePaymentEnabled(answer(500, {}))).toBe(false)
  })

  it('asks payments for the provider page of an order', async () => {
    const fetcher = answer(200, { status: 'open', redirect_url: 'https://pay/s/1' })
    const session = await getPaymentSession(fetcher, 'o 1')
    expect(session).toEqual({
      ok: true,
      value: { status: 'open', redirect_url: 'https://pay/s/1' },
    })
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/orders/o%201/payment-intent')
    expect(init.method).toBe('POST')
  })

  it('waits until the provider page is ready, and gives up after the tries', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValue(
        new Response(JSON.stringify({ status: 'open', redirect_url: 'https://pay/s/1' }), {
          status: 200,
        }),
      )
    const pause = vi.fn(() => Promise.resolve())
    expect(await waitForPaymentPage(fetcher, 'o-1', 3, pause)).toBe('https://pay/s/1')
    expect(pause).toHaveBeenCalledTimes(1)
    const never = vi.fn(() => Promise.resolve(new Response('{}', { status: 404 })))
    expect(await waitForPaymentPage(never, 'o-1', 3, pause)).toBeNull()
    expect(never).toHaveBeenCalledTimes(3)
  })

  it('waits a second between tries by default', async () => {
    vi.useFakeTimers()
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValue(
        new Response(JSON.stringify({ status: 'open', redirect_url: 'u' }), { status: 200 }),
      )
    const result = waitForPaymentPage(fetcher, 'o-1')
    await vi.advanceTimersByTimeAsync(1000)
    expect(await result).toBe('u')
    vi.useRealTimers()
  })

  it('finds the token of the last order only for that order', () => {
    const store = memory(JSON.stringify({ id: 'o-1', token: 'tok' }))
    expect(lastOrderToken(store, 'o-1')).toBe('tok')
    expect(lastOrderToken(store, 'o-2')).toBe('')
    expect(lastOrderToken(memory(JSON.stringify({ id: 'o-1', token: 5 })), 'o-1')).toBe('')
    expect(lastOrderToken(memory('not json'), 'o-1')).toBe('')
    expect(lastOrderToken(memory(), 'o-1')).toBe('')
  })
})

describe('placeTableOrder', () => {
  const TOKEN = 'a1'.repeat(16)
  const details = { name: ' Ana ', phone: '', email: '', notes: ' ' }

  it('posts the order to the table, with no pickup, payment mode or table id', async () => {
    const fetcher = answer(201, { id: 'o-1' })
    const placed = await placeTableOrder(fetcher, TOKEN, 'key-1', [line(2)], 'gl', details)
    expect(placed).toEqual({ ok: true, value: { id: 'o-1' } })
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`/api/v1/qr/${TOKEN}/orders`)
    expect(init.method).toBe('POST')
    expect(init.cache).toBe('no-store')
    expect(init.headers).toMatchObject({ 'Idempotency-Key': 'key-1' })
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ variant_id: 'v-1', qty: 2 }],
      customer_name: 'Ana',
      locale: 'gl',
    })
  })

  it('sends the phone, the email and the notes when they are given', async () => {
    const fetcher = answer(201, { id: 'o-1' })
    await placeTableOrder(fetcher, TOKEN, 'k', [line(1)], 'es', {
      name: 'Ana',
      phone: ' 600 111 222 ',
      email: 'ana@example.test',
      notes: 'Sin cebolla',
    })
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({
      customer_phone: '600 111 222',
      customer_email: 'ana@example.test',
      notes: 'Sin cebolla',
    })
  })

  it.each([
    [404, 'not_found', 'not_found'],
    [409, 'not_accepting_orders', 'not_accepting_orders'],
    [410, 'qr_rotated', 'qr_rotated'],
    [429, 'too_many_requests', 'rate_limited'],
    [503, 'booking_unavailable', 'booking_unavailable'],
  ])('answers the code of a %i', async (status, sent, code) => {
    const fetcher = answer(status, { error: { code: sent } })
    expect(await placeTableOrder(fetcher, TOKEN, 'k', [line(1)], 'es', details)).toEqual({
      ok: false,
      code,
    })
  })

  it('answers network when the order may not have arrived', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('down'))
    expect(await placeTableOrder(fetcher, TOKEN, 'k', [line(1)], 'es', details)).toEqual({
      ok: false,
      code: 'network',
    })
  })
})

describe('lines with choices', () => {
  const DULCE = { id: 'm-1', name: 'Dulce' }
  const QUESO = { id: 'm-2', name: 'Queso' }
  const chosen = (...modifiers: { id: string; name: string }[]): CartLine => ({
    ...line(1),
    modifiers,
  })
  const details = { name: 'Ana', phone: '', email: '', notes: '' }
  const sentItems = (fetcher: ReturnType<typeof answer>) =>
    JSON.parse((fetcher.mock.calls[0] as [string, RequestInit])[1].body as string).items as unknown

  it('names a line by its variant and its choices, in any order', () => {
    expect(lineKey(line(1))).toBe('v-1')
    expect(lineKey(chosen())).toBe('v-1')
    expect(lineKey(chosen(DULCE, QUESO))).toBe(lineKey(chosen(QUESO, DULCE)))
    expect(lineKey(chosen(DULCE))).not.toBe(lineKey(chosen(QUESO)))
    expect(lineKey(chosen(DULCE))).not.toBe(lineKey(line(1)))
  })

  it('changes only the line with those choices', () => {
    const lines = [line(1), chosen(DULCE), chosen(QUESO)]
    expect(changeQty(lines, lineKey(chosen(DULCE)), 1)).toEqual([
      line(1),
      { ...chosen(DULCE), qty: 2 },
      chosen(QUESO),
    ])
    expect(changeQty(lines, 'v-1', -1)).toEqual([chosen(DULCE), chosen(QUESO)])
  })

  it('sends the ids of the choices, and never a name or a price', async () => {
    const items = [
      { variant_id: 'v-1', qty: 1, modifiers: ['m-1', 'm-2'] },
      { variant_id: 'v-1', qty: 1 },
      { variant_id: 'v-1', qty: 1 },
    ]
    const lines = [chosen(DULCE, QUESO), chosen(), line(1)]
    const quote = answer(200, {})
    await getQuote(quote, lines, 'asap')
    expect(sentItems(quote)).toEqual(items)
    const place = answer(201, {})
    await placeOrder(place, 'k', lines, 'asap', 'es', details)
    expect(sentItems(place)).toEqual(items)
    const table = answer(201, {})
    await placeTableOrder(table, 'a1'.repeat(16), 'k', lines, 'es', details)
    expect(sentItems(table)).toEqual(items)
  })

  it('reads the choices of a saved cart, and a cart saved before there were any', () => {
    const lines = [chosen(DULCE), line(2, 'v-2')]
    expect(readCart(memory(JSON.stringify(lines)))).toEqual(lines)
  })

  it.each([['x'], [{ id: 'm-1' }], [[null]], [[{ id: 5, name: 'Dulce' }]], [[{ id: 'm-1' }]]])(
    'drops a line whose choices were changed to %j',
    (modifiers) => {
      const saved = JSON.stringify([{ ...line(1), modifiers }, line(1, 'v-2')])
      expect(readCart(memory(saved))).toEqual([line(1, 'v-2')])
    },
  )

  it.each(['modifier_unavailable', 'modifier_choices', 'bundle_not_served'])(
    'answers the refusal %s',
    async (code) => {
      const fetcher = answer(409, { error: { code } })
      expect(await getQuote(fetcher, [chosen(DULCE)], 'asap')).toEqual({ ok: false, code })
    },
  )
})
