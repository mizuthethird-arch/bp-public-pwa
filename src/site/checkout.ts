import { prefixOf, type ApiLang } from './lang'
import type { Lang } from './types'

const CART_KEY = 'bp-cart'
const ORDER_KEY = 'bp-last-order'
export const MAX_QTY = 20

export interface CartLine {
  variant_id: string
  name: string
  price_cents: number
  qty: number
  /** The options chosen for the dish. */
  modifiers?: { id: string; name: string }[]
}

export interface Slot {
  starts_at: string
  remaining: number
}

export interface Slots {
  asap: Slot | null
  slots: Slot[]
}

export interface Quote {
  items: { variant_id: string; name: string; qty: number; line_cents: number }[]
  subtotal_cents: number
  discount_cents: number
  total_cents: number
  pickup_at: string
  warnings: string[]
}

export interface Placed {
  id: string
  number: string
  pickup_at: string
  total_cents: number
  tracking_token: string
}

export interface Details {
  name: string
  phone: string
  email: string
  notes: string
  promoCode?: string
}

export type Answer<T> = { ok: true; value: T } | { ok: false; code: string }

export type PaymentMode = 'at_pickup' | 'online'

export interface PaymentSession {
  status: 'open' | 'succeeded' | 'failed'
  redirect_url: string
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const isChoice = (value: unknown): boolean => {
  const choice = value as { id?: unknown; name?: unknown } | null
  return typeof choice?.id === 'string' && typeof choice.name === 'string'
}

const isLine = (value: unknown): value is CartLine => {
  const line = value as CartLine
  return (
    typeof line.variant_id === 'string' &&
    typeof line.name === 'string' &&
    Number.isInteger(line.price_cents) &&
    Number.isInteger(line.qty) &&
    line.qty > 0 &&
    (line.modifiers === undefined ||
      (Array.isArray(line.modifiers) && line.modifiers.every(isChoice)))
  )
}

/** The cart of this visit, without lines that cannot be read. */
export function readCart(storage: Pick<Storage, 'getItem'>): CartLine[] {
  try {
    const lines = JSON.parse(storage.getItem(CART_KEY) ?? '[]') as unknown
    return Array.isArray(lines) ? lines.filter(isLine) : []
  } catch {
    return []
  }
}

export function saveCart(storage: Store, lines: CartLine[]): void {
  if (lines.length === 0) storage.removeItem(CART_KEY)
  else storage.setItem(CART_KEY, JSON.stringify(lines))
}

const choiceIds = (line: CartLine): string[] => (line.modifiers ?? []).map((choice) => choice.id)

/** What makes a line of the cart its own: the dish and its choices, in any order. */
export function lineKey(line: CartLine): string {
  return [line.variant_id, ...choiceIds(line).sort()].join(' ')
}

/** The name of a line with its choices: "Raxo (Picante, Queso)". */
export function lineLabel({ name, modifiers = [] }: CartLine): string {
  return modifiers.length === 0
    ? name
    : `${name} (${modifiers.map((choice) => choice.name).join(', ')})`
}

/** Adds to a line or takes away from it, at most 20; a line at 0 leaves the cart. */
export function changeQty(lines: CartLine[], key: string, delta: number): CartLine[] {
  return lines
    .map((line) =>
      lineKey(line) === key ? { ...line, qty: Math.min(MAX_QTY, line.qty + delta) } : line,
    )
    .filter((line) => line.qty > 0)
}

export async function call<T>(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<Answer<T>> {
  try {
    const response = await fetcher(url, init)
    if (response.status === 429) return { ok: false, code: 'rate_limited' }
    if (response.status === 204) return { ok: true, value: undefined as T }
    const body = (await response.json()) as T & { error?: { code?: string } }
    if (response.ok) return { ok: true, value: body }
    return { ok: false, code: body.error?.code ?? 'network' }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export const post = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  cache: 'no-store',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
})

const items = (lines: CartLine[]) =>
  lines.map((line) => ({
    variant_id: line.variant_id,
    qty: line.qty,
    ...(choiceIds(line).length > 0 && { modifiers: choiceIds(line) }),
  }))

export function getSlots(fetcher: typeof fetch): Promise<Answer<Slots>> {
  return call(fetcher, '/api/v1/pickup-slots', { cache: 'no-store' })
}

/** The prices and the total the server will charge, for the cart, the pickup time and the promo code. */
export function getQuote(
  fetcher: typeof fetch,
  lines: CartLine[],
  pickup: string,
  promoCode = '',
): Promise<Answer<Quote>> {
  const body = { items: items(lines), pickup, ...optional('promo_code', promoCode) }
  return call(fetcher, '/api/v1/orders/quote', post(body))
}

const optional = (name: string, value: string) =>
  value.trim() === '' ? {} : { [name]: value.trim() }

function orderBody(lines: CartLine[], locale: ApiLang, details: Details) {
  return {
    items: items(lines),
    customer_name: details.name.trim(),
    ...optional('customer_phone', details.phone),
    ...optional('customer_email', details.email),
    ...optional('notes', details.notes),
    ...optional('promo_code', details.promoCode ?? ''),
    locale,
  }
}

/** Places the order through the gateway; the same key never places it twice. */
export function placeOrder(
  fetcher: typeof fetch,
  key: string,
  lines: CartLine[],
  pickup: string,
  locale: ApiLang,
  details: Details,
  paymentMode: PaymentMode = 'at_pickup',
): Promise<Answer<Placed>> {
  const body = { ...orderBody(lines, locale, details), pickup, payment_mode: paymentMode }
  return call(fetcher, '/api/v1/orders', post(body, { 'Idempotency-Key': key }))
}

/** Places the order at the table of a scanned QR; it goes on the bill of the table. */
export function placeTableOrder(
  fetcher: typeof fetch,
  token: string,
  key: string,
  lines: CartLine[],
  locale: ApiLang,
  details: Details,
): Promise<Answer<Placed>> {
  return call(
    fetcher,
    `/api/v1/qr/${token}/orders`,
    post(orderBody(lines, locale, details), { 'Idempotency-Key': key }),
  )
}

export interface GiftCard {
  code: string
  balance_cents: number
}

/** What is left on a gift card. */
export function getGiftCardBalance(
  fetcher: typeof fetch,
  code: string,
): Promise<Answer<{ last4: string; balance_cents: number; expires_at: string }>> {
  return call(fetcher, '/api/v1/gift-cards/balance', post({ code }))
}

const NOT_READY = ['not_found', 'payments_unavailable', 'network']

/** Pays an order with a gift card. A new order may take a moment to reach payments, so it tries a few times; a card pays an order only once. */
export async function redeemGiftCard(
  fetcher: typeof fetch,
  code: string,
  orderId: string,
  tries = 5,
  pause: (ms: number) => Promise<unknown> = wait,
): Promise<Answer<{ left_to_pay_cents: number }>> {
  const answer = await call<{ left_to_pay_cents: number }>(
    fetcher,
    '/api/v1/gift-cards/redeem',
    post({ code, order_id: orderId }),
  )
  if (answer.ok || tries <= 1 || !NOT_READY.includes(answer.code)) return answer
  await pause(1000)
  return redeemGiftCard(fetcher, code, orderId, tries - 1, pause)
}

/** The details of a signed-in customer to fill the form; null for a guest. */
export async function readProfile(fetcher: typeof fetch): Promise<Details | null> {
  const answer = await call<{ display_name: string | null; email: string; phone?: string }>(
    fetcher,
    '/api/v1/me',
    { cache: 'no-store' },
  )
  if (!answer.ok) return null
  const { display_name: name, email, phone } = answer.value
  return { name: name ?? '', email, phone: phone ?? '', notes: '' }
}

/** True when the owner turned on paying online at checkout. */
export async function onlinePaymentEnabled(fetcher: typeof fetch): Promise<boolean> {
  const answer = await call<{ online_payment_enabled?: boolean }>(
    fetcher,
    '/api/v1/venue/public-status',
    { cache: 'no-store' },
  )
  return answer.ok && answer.value.online_payment_enabled === true
}

/** The online payment of an order on the provider page; not_found for an order paid at pickup. */
export function getPaymentSession(
  fetcher: typeof fetch,
  orderId: string,
): Promise<Answer<PaymentSession>> {
  return call(fetcher, `/api/v1/orders/${encodeURIComponent(orderId)}/payment-intent`, post({}))
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Waits until payments opened the provider page of a new online order; null when it never came. */
export async function waitForPaymentPage(
  fetcher: typeof fetch,
  orderId: string,
  tries = 15,
  pause: (ms: number) => Promise<unknown> = wait,
): Promise<string | null> {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const answer = await getPaymentSession(fetcher, orderId)
    if (answer.ok) return answer.value.redirect_url
    await pause(1000)
  }
  return null
}

/** The tracking token kept for the last order placed on this device, when it is this order. */
export function lastOrderToken(storage: Pick<Storage, 'getItem'>, orderId: string): string {
  try {
    const last = JSON.parse(storage.getItem(ORDER_KEY) ?? '{}') as { id?: unknown; token?: unknown }
    return last.id === orderId && typeof last.token === 'string' ? last.token : ''
  } catch {
    return ''
  }
}

export function saveLastOrder(
  storage: Pick<Storage, 'setItem'>,
  placed: Pick<Placed, 'id' | 'tracking_token'>,
): void {
  storage.setItem(ORDER_KEY, JSON.stringify({ id: placed.id, token: placed.tracking_token }))
}

/** The private tracking page of an order, in the language of the page that links to it. */
export function trackingUrl(id: string, token: string, lang: Lang): string {
  return `${prefixOf(lang)}/pedido?id=${encodeURIComponent(id)}#${token}`
}
