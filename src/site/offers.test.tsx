import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FIXTURE } from './fixtures'
import { watchAvailability } from './islands'
import { applyOffers, priceAt } from './offers'
import { PageBody } from './pages'
import { Prices } from './Prices'
import { TABLE_KEY } from './table'
import type { PriceOffer, Size } from './types'

const OFFER: PriceOffer = {
  price_cents: 900,
  days: [1, 2],
  starts_at: '18:00',
  ends_at: '20:00',
  channels: ['app'],
}
const size = (...offers: PriceOffer[]): Size => ({
  id: 'v-1',
  name: 'Media',
  price_cents: 1100,
  offers,
})
const MONDAY_18 = new Date('2026-12-14T17:00:00.000Z')

afterEach(() => {
  document.body.innerHTML = ''
  sessionStorage.clear()
  vi.useRealTimers()
})

describe('priceAt', () => {
  it.each([
    ['before it starts', '2026-12-14T16:59:59.000Z', 1100],
    ['when it starts', '2026-12-14T17:00:00.000Z', 900],
    ['in its last minute', '2026-12-14T18:59:59.000Z', 900],
    ['when it ends', '2026-12-14T19:00:00.000Z', 1100],
    ['in summer time', '2026-07-13T16:00:00.000Z', 900],
    ['on another day', '2026-12-16T17:00:00.000Z', 1100],
  ])('charges the offer %s', (_when, at, price) => {
    expect(priceAt(size(OFFER), 'app', new Date(at))).toBe(price)
  })

  it('takes the lowest price that runs, never one over the normal price', () => {
    expect(priceAt(size(OFFER, { ...OFFER, price_cents: 800 }), 'app', MONDAY_18)).toBe(800)
    expect(priceAt(size({ ...OFFER, price_cents: 1500 }), 'app', MONDAY_18)).toBe(1100)
  })

  it('leaves out the offers of other channels, and a size without offers', () => {
    expect(priceAt(size(OFFER), 'table', MONDAY_18)).toBe(1100)
    expect(priceAt({ id: 'v-1', name: 'Media', price_cents: 1100 }, 'app', MONDAY_18)).toBe(1100)
  })
})

describe('applyOffers', () => {
  const label = (id: string) => document.querySelector(`[data-price-of="${id}"]`)

  it('strikes the normal price while the offer runs, and writes it back after', () => {
    document.body.innerHTML =
      renderToStaticMarkup(
        <Prices sizes={[size(), { id: 'v-2', name: 'Ración', price_cents: 1900 }]} />,
      ) + '<button data-add="v-1" data-price="1100"></button><button data-add="b-1"></button>'
    expect(document.body.textContent).toBe('Media 11,00 € · Ración 19,00 €')
    applyOffers(document, [size(OFFER)], 'app', MONDAY_18)
    expect(label('v-1')?.innerHTML).toBe('<s>11,00 €</s> 9,00 €')
    expect(label('v-2')?.innerHTML).toBe('19,00 €')
    expect(document.querySelector<HTMLElement>('[data-add="v-1"]')?.dataset['price']).toBe('900')
    expect(
      document.querySelector<HTMLElement>('[data-add="b-1"]')?.dataset['price'],
    ).toBeUndefined()
    applyOffers(document, [size(OFFER)], 'app', new Date('2026-12-14T19:00:00.000Z'))
    expect(label('v-1')?.innerHTML).toBe('11,00 €')
    expect(document.querySelector<HTMLElement>('[data-add="v-1"]')?.dataset['price']).toBe('1100')
  })

  it.each([
    ['for pickup', null, '<s>11,00 €</s> 9,00 €'],
    [
      'at a table',
      { token: 'a'.repeat(32), label: '4', zone: 'Sala', at: MONDAY_18.getTime() },
      '<s>11,00 €</s> 7,00 €',
    ],
  ])('shows on the carta the offers of the orders %s', async (_name, table, price) => {
    vi.useFakeTimers({ now: MONDAY_18 })
    if (table !== null) sessionStorage.setItem(TABLE_KEY, JSON.stringify(table))
    document.body.innerHTML = renderToStaticMarkup(
      <PageBody route="carta" lang="es" data={FIXTURE} />,
    )
    const variants = [size(OFFER, { ...OFFER, price_cents: 700, channels: ['table'] })]
    const menu = { categories: [{ items: [{ id: 'p-1', is_available: true, variants }] }] }
    const fetcher = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(menu) }))
    const stop = watchAvailability(document, 'Agotado', fetcher as unknown as typeof fetch)
    await vi.advanceTimersByTimeAsync(0)
    stop()
    expect(document.querySelector('.dish-price [data-price-of="v-1"]')?.innerHTML).toBe(price)
  })
})
