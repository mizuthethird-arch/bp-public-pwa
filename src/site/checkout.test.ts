import { describe, expect, it, vi } from 'vitest'
import {
  changeQty,
  getQuote,
  getSlots,
  placeOrder,
  readCart,
  readProfile,
  saveCart,
  saveLastOrder,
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
