import { createRoot } from 'react-dom/client'
import { Icon } from '../icons/Icon'

const MENU_URL = '/api/v1/menu'
const REFRESH_MS = 30_000
const CART_KEY = 'bp-cart'
const ORDER_KEY = 'bp-last-order'

/** The number of dishes in the cart kept for this visit; 0 when there is none or it cannot be read. */
export function cartCount(storage: Pick<Storage, 'getItem'>): number {
  try {
    const lines = JSON.parse(storage.getItem(CART_KEY) ?? '[]') as { qty: number }[]
    return lines.reduce((total, line) => total + (Number.isFinite(line.qty) ? line.qty : 0), 0)
  } catch {
    return 0
  }
}

/** The cart button of the header: a link to the carta with the number of dishes. */
export function CartButton({ label, count }: { label: string; count: number }) {
  return (
    <a
      className="btn btn-icon"
      href="/carta"
      aria-label={count > 0 ? `${label} (${String(count)})` : label}
    >
      <Icon name="shopping-bag" />
      {count > 0 && <b className="count">{count}</b>}
    </a>
  )
}

interface MenuAnswer {
  categories: { items: { id: string; is_available: boolean }[] }[]
}

/** Marks sold-out dishes on the page and disables their add buttons, from the live menu. */
export function applyAvailability(doc: Document, menu: MenuAnswer, label: string): void {
  const available = new Map(
    menu.categories
      .flatMap((category) => category.items)
      .map((item) => [item.id, item.is_available]),
  )
  for (const card of doc.querySelectorAll<HTMLElement>('[data-dish]')) {
    const live = available.get(card.dataset['dish'] as string)
    if (live === undefined) continue
    card.classList.toggle('is-sold-out', !live)
    for (const button of card.querySelectorAll<HTMLButtonElement>('button[data-add]'))
      button.disabled = !live
    const tag = card.querySelector('.tag-out')
    if (live && tag !== null) tag.remove()
    if (!live && tag === null) {
      const badge = doc.createElement('span')
      badge.className = 'tag tag-out'
      badge.textContent = label
      card.querySelector('.dish-body')?.prepend(badge)
    }
  }
}

/** Reads the live menu now, on focus and every 30 seconds. Answers a function that stops it. */
export function watchAvailability(
  doc: Document,
  label: string,
  fetcher: typeof fetch = fetch,
): () => void {
  const refresh = (): void => {
    fetcher(MENU_URL, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<MenuAnswer>) : null))
      .then((menu) => {
        if (menu !== null) applyAvailability(doc, menu, label)
      })
      .catch(() => undefined)
  }
  const timer = setInterval(refresh, REFRESH_MS)
  const onFocus = (): void => {
    if (doc.visibilityState !== 'hidden') refresh()
  }
  doc.defaultView?.addEventListener('focus', onFocus)
  doc.addEventListener('visibilitychange', onFocus)
  refresh()
  return () => {
    clearInterval(timer)
    doc.defaultView?.removeEventListener('focus', onFocus)
    doc.removeEventListener('visibilitychange', onFocus)
  }
}

const STATUS_TEXT: Record<'es' | 'gl', Record<string, string>> = {
  es: {
    new: 'Recibido',
    preparing: 'Preparando',
    ready: 'Listo',
    collected: 'Recogido',
    cancelled: 'Cancelado',
    label: 'Tu pedido',
  },
  gl: {
    new: 'Recibido',
    preparing: 'Preparando',
    ready: 'Listo',
    collected: 'Recollido',
    cancelled: 'Cancelado',
    label: 'O teu pedido',
  },
}

/** The state of the last order of this visit, with a link to follow it. Nothing when there is no order. */
export function OrderStatus({
  lang,
  status,
  id,
}: {
  lang: 'es' | 'gl'
  status: string
  id: string
}) {
  const text = STATUS_TEXT[lang]
  return (
    <a href={`/pedido/${id}`}>
      {text['label']}: {text[status] ?? status}
    </a>
  )
}

/** Reads the status of the last order from the order route with its private token. */
export async function readLastOrder(
  storage: Pick<Storage, 'getItem'>,
  fetcher: typeof fetch = fetch,
): Promise<{ id: string; status: string } | null> {
  try {
    const saved = JSON.parse(storage.getItem(ORDER_KEY) ?? 'null') as {
      id: string
      token: string
    } | null
    if (saved === null) return null
    const response = await fetcher(`/api/v1/orders/${encodeURIComponent(saved.id)}`, {
      cache: 'no-store',
      headers: { 'X-Tracking-Token': saved.token },
    })
    if (!response.ok) return null
    return { id: saved.id, status: ((await response.json()) as { status: string }).status }
  } catch {
    return null
  }
}

/** Starts every island of the page. The rest of the page stays plain HTML. */
export function mountIslands(doc: Document, win: Window & typeof globalThis = window): void {
  for (const element of doc.querySelectorAll<HTMLElement>('[data-island]')) {
    const island = element.dataset['island']
    if (island === 'cart') {
      createRoot(element).render(
        <CartButton
          label={element.dataset['label'] as string}
          count={cartCount(win.sessionStorage)}
        />,
      )
    } else if (island === 'availability') {
      watchAvailability(doc, element.dataset['soldOut'] as string)
    } else if (island === 'order-status') {
      const lang = element.dataset['lang'] === 'gl' ? 'gl' : 'es'
      void readLastOrder(win.localStorage).then((order) => {
        if (order !== null)
          createRoot(element).render(
            <OrderStatus lang={lang} id={order.id} status={order.status} />,
          )
      })
    }
  }
}
