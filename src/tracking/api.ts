export interface OrderLine {
  variant_id: string
  name: string
  qty: number
  unit_price_cents: number
  line_cents: number
  modifiers?: { name: string }[]
  note: string | null
}

export interface Order {
  id: string
  number: string
  status: string
  channel: string
  pickup_at: string | null
  placed_at: string
  total_cents: number
  items: OrderLine[]
}

export interface StatusMessage {
  status: string
  at: string
}

const CLOSED = 2

export const FINAL_STATUSES = ['collected', 'paid', 'cancelled']

/** The order behind a private tracking link, or null when the token does not match. */
export async function fetchOrder(id: string, token: string): Promise<Order | null> {
  const response = await fetch(`/api/v1/orders/${encodeURIComponent(id)}`, {
    headers: { 'X-Tracking-Token': token },
    cache: 'no-store',
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`order request failed: ${String(response.status)}`)
  return (await response.json()) as Order
}

/** An order of the signed-in customer, or null without a session or when it is not theirs. */
export async function fetchMyOrder(id: string): Promise<Order | null> {
  const response = await fetch(`/api/v1/me/orders/${encodeURIComponent(id)}`, { cache: 'no-store' })
  if (response.status === 401 || response.status === 404) return null
  if (!response.ok) throw new Error(`order request failed: ${String(response.status)}`)
  return (await response.json()) as Order
}

/** Sends the one rating of a collected order. True when it is stored, now or by an earlier try. */
export async function rateOrder(
  fetcher: typeof fetch,
  id: string,
  token: string,
  rating: { rating: number; comment: string | null },
): Promise<boolean> {
  try {
    const response = await fetcher(`/api/v1/orders/${encodeURIComponent(id)}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tracking-Token': token },
      body: JSON.stringify(rating),
    })
    if (response.status !== 409) return response.ok
    const body = (await response.json()) as { error: { code: string } }
    return body.error.code === 'already_rated'
  } catch {
    return false
  }
}

export interface Follow {
  onStatus: (message: StatusMessage) => void
  onConnected: (connected: boolean) => void
  /** The server refused the stream, for example on a device without the tracking cookie. */
  onRefused: () => void
}

/** Follows the order over server-sent events, signed by the bp_track cookie set by POST /orders or the customer session. */
export function followOrder(id: string, follow: Follow): () => void {
  const source = new EventSource(`/api/v1/orders/${encodeURIComponent(id)}/events`)
  source.onopen = () => follow.onConnected(true)
  source.onerror = () => {
    if (source.readyState === CLOSED) follow.onRefused()
    else follow.onConnected(false)
  }
  source.addEventListener('status', (event) => {
    follow.onStatus(JSON.parse((event as MessageEvent<string>).data) as StatusMessage)
  })
  return () => source.close()
}
