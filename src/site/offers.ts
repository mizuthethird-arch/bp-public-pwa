import { businessNow } from '../content/dates'
import { formatPrice } from './format'
import type { Size } from './types'

export type OrderChannel = 'app' | 'table'

/** What a size costs now on a channel: the lowest price by time that runs, never more than its normal price. */
export function priceAt(size: Size, channel: OrderChannel, now: Date): number {
  const { weekday, time } = businessNow(now)
  const running = (size.offers ?? []).filter(
    (offer) =>
      offer.channels.includes(channel) &&
      offer.days.includes(weekday) &&
      offer.starts_at <= time &&
      time < offer.ends_at,
  )
  return Math.min(size.price_cents, ...running.map((offer) => offer.price_cents))
}

/** Writes the price of each size again from the live menu, with the normal price struck through while an offer runs. */
export function applyOffers(
  doc: Document,
  sizes: Size[],
  channel: OrderChannel,
  now = new Date(),
): void {
  const byId = new Map(sizes.map((size) => [size.id, size]))
  for (const label of doc.querySelectorAll<HTMLElement>('[data-price-of]')) {
    const size = byId.get(label.dataset['priceOf'] as string)
    if (size === undefined) continue
    const price = priceAt(size, channel, now)
    label.textContent = formatPrice(price)
    if (price === size.price_cents) continue
    const normal = doc.createElement('s')
    normal.textContent = formatPrice(size.price_cents)
    label.prepend(normal, ' ')
  }
  for (const input of doc.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
    'button[data-add], input[data-size]',
  )) {
    const size = byId.get(input.dataset['add'] ?? input.value)
    if (size !== undefined) input.dataset['price'] = String(priceAt(size, channel, now))
  }
}
