const CART_KEY = 'bp-cart'
const ORDER_KEY = 'bp-last-order'
const MAX_QTY = 20

export interface CartLine {
  variant_id: string
  name: string
  price_cents: number
  qty: number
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
  total_cents: number
  pickup_at: string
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
}

export type Answer<T> = { ok: true; value: T } | { ok: false; code: string }

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const isLine = (value: unknown): value is CartLine => {
  const line = value as CartLine
  return (
    typeof line.variant_id === 'string' &&
    typeof line.name === 'string' &&
    Number.isInteger(line.price_cents) &&
    Number.isInteger(line.qty) &&
    line.qty > 0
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

/** Adds or takes away one of a dish, at most 20; a line at 0 leaves the cart. */
export function changeQty(lines: CartLine[], variantId: string, delta: 1 | -1): CartLine[] {
  return lines
    .map((line) =>
      line.variant_id === variantId ? { ...line, qty: Math.min(MAX_QTY, line.qty + delta) } : line,
    )
    .filter((line) => line.qty > 0)
}

async function call<T>(fetcher: typeof fetch, url: string, init: RequestInit): Promise<Answer<T>> {
  try {
    const response = await fetcher(url, init)
    if (response.status === 429) return { ok: false, code: 'rate_limited' }
    const body = (await response.json()) as T & { error?: { code?: string } }
    if (response.ok) return { ok: true, value: body }
    return { ok: false, code: body.error?.code ?? 'network' }
  } catch {
    return { ok: false, code: 'network' }
  }
}

const post = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  cache: 'no-store',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
})

const items = (lines: CartLine[]) =>
  lines.map((line) => ({ variant_id: line.variant_id, qty: line.qty }))

export function getSlots(fetcher: typeof fetch): Promise<Answer<Slots>> {
  return call(fetcher, '/api/v1/pickup-slots', { cache: 'no-store' })
}

/** The prices and the total the server will charge, for the cart and the pickup time chosen. */
export function getQuote(
  fetcher: typeof fetch,
  lines: CartLine[],
  pickup: string,
): Promise<Answer<Quote>> {
  return call(fetcher, '/api/v1/orders/quote', post({ items: items(lines), pickup }))
}

/** Places the order through the gateway; the same key never places it twice. */
export function placeOrder(
  fetcher: typeof fetch,
  key: string,
  lines: CartLine[],
  pickup: string,
  locale: 'es' | 'gl',
  details: Details,
): Promise<Answer<Placed>> {
  const optional = (name: string, value: string) =>
    value.trim() === '' ? {} : { [name]: value.trim() }
  const body = {
    items: items(lines),
    pickup,
    customer_name: details.name.trim(),
    ...optional('customer_phone', details.phone),
    ...optional('customer_email', details.email),
    ...optional('notes', details.notes),
    locale,
  }
  return call(fetcher, '/api/v1/orders', post(body, { 'Idempotency-Key': key }))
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

export function saveLastOrder(
  storage: Pick<Storage, 'setItem'>,
  placed: Pick<Placed, 'id' | 'tracking_token'>,
): void {
  storage.setItem(ORDER_KEY, JSON.stringify({ id: placed.id, token: placed.tracking_token }))
}

/** The private tracking page of an order, in the language of the page that links to it. */
export function trackingUrl(id: string, token: string, lang: 'es' | 'gl'): string {
  const prefix = lang === 'gl' ? '/gl' : ''
  return `${prefix}/pedido?id=${encodeURIComponent(id)}#${token}`
}
