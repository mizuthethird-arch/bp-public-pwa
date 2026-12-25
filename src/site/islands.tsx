import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Icon } from '../icons/Icon'
import { AllergenFilter } from './AllergenFilter'
import { applyLiveAllergens, type LiveAllergens } from './allergen-filter'
import { refreshCards } from './cards'
import { attachDishOrder } from './dish-order'
import { applyOffers } from './offers'
import { readTable } from './table'
import { CartSummary } from './CartSummary'
import { CheckoutForm } from './CheckoutForm'
import {
  changeQty,
  lastOrderToken,
  lineKey,
  readCart,
  saveCart,
  trackingUrl,
  type CartLine,
} from './checkout'
import { TEXTS } from '../i18n'
import { TrackingPage } from '../tracking/TrackingPage'
import { Account, viewOf } from '../account/Account'
import { createApi, csrfToken } from '../account/api'
import { ResetPassword } from '../account/ResetPassword'
import { safeReturn } from '../account/session'
import { SignIn } from '../account/SignIn'
import { langOf, prefixOf } from './lang'
import { keepFresh, watchContent } from './live'
import { createLiveMenu } from './live-menu'
import { reachStep } from './analytics'
import { GiftCardPage } from './GiftCardPage'
import { ReservationForm } from './ReservationForm'
import { TableBanner } from './TableBanner'
import { Waitlist } from './Waitlist'
import type { Lang, Menu, Size } from './types'

export { normalize } from './cards'

const MENU_URL = '/api/v1/menu?locale='
const CART_KEY = 'bp-cart'
const ORDER_KEY = 'bp-last-order'
const STATUS_URL = '/api/v1/venue/public-status'

/** The number of dishes in the cart kept for this visit; 0 when there is none or it cannot be read. */
export function cartCount(storage: Pick<Storage, 'getItem'>): number {
  try {
    const lines = JSON.parse(storage.getItem(CART_KEY) ?? '[]') as { qty: number }[]
    return lines.reduce((total, line) => total + (Number.isFinite(line.qty) ? line.qty : 0), 0)
  } catch {
    return 0
  }
}

/** The cart button of the header: a link to the checkout with the number of dishes. */
export function CartButton({ label, count, href }: { label: string; count: number; href: string }) {
  return (
    <a
      className="cart-link"
      href={href}
      aria-label={count > 0 ? `${label} (${String(count)})` : label}
    >
      <Icon name="shopping-bag" />
      {count > 0 && <b className="cnt" data-count={count} />}
    </a>
  )
}

interface MenuAnswer extends LiveAllergens {
  categories: { items: { id: string; is_available: boolean; variants?: Size[] }[] }[]
  bundles?: { id: string; courses: { options: { id: string; is_available: boolean }[] }[] }[]
}

/** Marks sold-out dishes on the page and disables their add buttons, from the live menu. */
export function applyAvailability(doc: Document, menu: MenuAnswer, label: string): void {
  const available = new Map(
    menu.categories
      .flatMap((category) => category.items)
      .map((item) => [item.id, item.is_available]),
  )
  const options = new Map<string, boolean>()
  for (const { id, courses } of menu.bundles ?? []) {
    available.set(
      id,
      courses.every((course) => course.options.some((option) => option.is_available)),
    )
    for (const option of courses.flatMap((course) => course.options))
      options.set(option.id, option.is_available)
  }
  for (const card of doc.querySelectorAll<HTMLElement>('[data-dish]')) {
    const isGone = menu.bundles !== undefined && card.dataset['bundle'] !== undefined
    const live = available.get(card.dataset['dish'] as string) ?? (isGone ? false : undefined)
    if (live === undefined) continue
    for (const input of card.querySelectorAll('input')) {
      const isOnSale = options.get(input.value)
      if (isOnSale === undefined) continue
      input.disabled = !isOnSale
      if (!isOnSale) input.checked = false
    }
    card.classList.toggle('is-sold-out', !live)
    for (const button of card.querySelectorAll<HTMLButtonElement>('button[data-add]')) {
      button.disabled = !live || doc.documentElement.dataset['ordersBlocked'] === 'true'
    }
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
  const lang = langOf(doc.documentElement.lang)
  const showMenu = createLiveMenu(doc, lang)
  const refresh = (): void => {
    fetcher(`${MENU_URL}${lang}`, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<MenuAnswer & Menu>) : null))
      .then((menu) => {
        if (menu === null) return
        showMenu(menu)
        applyAvailability(doc, menu, label)
        applyLiveAllergens(doc, menu)
        const dishes = menu.categories.flatMap((category) => category.items)
        const sizes = dishes.flatMap((dish) => dish.variants ?? [])
        applyOffers(doc, sizes, readTable(sessionStorage) === null ? 'app' : 'table')
        doc.dispatchEvent(new Event('bp-menu'))
      })
      .catch(() => undefined)
  }
  return keepFresh(doc, refresh)
}

/** The state of the last order of this visit, with a link to follow it. Nothing when there is no order. */
export function OrderStatus({
  lang,
  status,
  id,
  token,
}: {
  lang: Lang
  status: string
  id: string
  token: string
}) {
  const text = TEXTS[lang]
  return (
    <a href={trackingUrl(id, token, lang)}>
      {text.yourOrder}: {text.status[status] ?? status}
    </a>
  )
}

/** Reads the status of the last order from the order route with its private token. */
export async function readLastOrder(
  storage: Pick<Storage, 'getItem'>,
  fetcher: typeof fetch = fetch,
): Promise<{ id: string; token: string; status: string } | null> {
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
    const { status } = (await response.json()) as { status: string }
    return { id: saved.id, token: saved.token, status }
  } catch {
    return null
  }
}

/** The cart button, kept up to date when a dish is added. */
function CartIsland({ label, href, storage }: { label: string; href: string; storage: Storage }) {
  const [count, setCount] = useState(() => cartCount(storage))
  useEffect(() => {
    const refresh = (): void => setCount(cartCount(storage))
    window.addEventListener('bp-cart', refresh)
    return () => window.removeEventListener('bp-cart', refresh)
  }, [storage])
  return <CartButton label={label} count={count} href={href} />
}

/** Filters the dishes of the carta as the person types, and hides the categories that end up empty. */
export function attachSearch(doc: Document): void {
  const form = doc.querySelector<HTMLElement>('[data-island="search"]')
  const input = form?.querySelector('input')
  if (form === null || input === null || input === undefined) return
  input.addEventListener('input', () => refreshCards(doc))
}

interface PublicStatus {
  accepting_orders: boolean
  paused_until: string | null
  open_now: boolean
  opens_at: string | null
  demo_mode: boolean
  closed_reason: string | null
}

const madridTime = (iso: string): string =>
  new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Madrid',
  }).format(new Date(iso))

/** Fills the line of the home page that says if the bar is open and takes orders online. */
function showVenueLine(doc: Document, status: PublicStatus): void {
  const line = doc.querySelector<HTMLElement>('[data-venue-line]')
  if (line === null) return
  const text = line.dataset
  const tag = line.querySelector('.tag') as HTMLElement
  tag.className = `tag ${status.open_now ? 'st-ok' : 'st-paused'}`
  tag.textContent = (status.open_now ? text['open'] : text['closed']) as string
  const isTakingOrders = status.open_now && status.accepting_orders
  const orders = line.querySelector('b') as HTMLElement
  orders.textContent = (isTakingOrders ? text['ordersOn'] : text['ordersOff']) as string
  line.hidden = false
}

/** Shows what a customer must know before ordering and blocks the add buttons while the bar cannot take orders. */
export function applyVenueStatus(doc: Document, status: PublicStatus): void {
  showVenueLine(doc, status)
  const box = doc.querySelector<HTMLElement>('[data-island="venue-status"]')
  if (box === null) return
  const text = box.dataset
  const notes: string[] = []
  if (status.demo_mode) notes.push(text['demo'] as string)
  const blocked = !status.open_now || !status.accepting_orders
  if (status.closed_reason === 'closed_today') notes.push(text['closedToday'] as string)
  else if (!status.open_now) {
    notes.push(
      status.opens_at === null
        ? (text['closedNoTime'] as string)
        : (text['closed'] as string).replace('{time}', madridTime(status.opens_at)),
    )
  } else if (!status.accepting_orders) {
    notes.push(
      status.paused_until === null
        ? (text['pausedOpen'] as string)
        : (text['paused'] as string).replace('{time}', madridTime(status.paused_until)),
    )
  }
  box.replaceChildren(
    ...notes.map((note) => {
      const banner = doc.createElement('p')
      banner.className = `banner ${note === text['demo'] ? 'banner-demo' : 'banner-info'}`
      banner.setAttribute('role', 'status')
      const label = doc.createElement('span')
      label.textContent = note
      banner.append(label)
      return banner
    }),
  )
  doc.documentElement.dataset['ordersBlocked'] = String(blocked)
  doc.documentElement.dataset['venueOpen'] = String(status.open_now)
  doc.dispatchEvent(new Event('bp-venue'))
  for (const button of doc.querySelectorAll<HTMLButtonElement>('button[data-add]')) {
    button.disabled = blocked || button.closest('.is-sold-out') !== null
  }
}

/** Reads the status of the venue now, on focus and every 30 seconds. Answers a function that stops it. */
export function watchVenueStatus(doc: Document, fetcher: typeof fetch = fetch): () => void {
  const refresh = (): void => {
    fetcher(STATUS_URL, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<PublicStatus>) : null))
      .then((status) => {
        if (status !== null) applyVenueStatus(doc, status)
      })
      .catch(() => undefined)
  }
  return keepFresh(doc, refresh)
}

/** The options ticked in a card, or the message of the first group that breaks its rule. */
function chosenModifiers(card: Element): HTMLInputElement[] | string {
  const chosen: HTMLInputElement[] = []
  for (const group of card.querySelectorAll<HTMLElement>('[data-group]')) {
    const ticked = [...group.querySelectorAll<HTMLInputElement>('input:checked')]
    if (ticked.length < Number(group.dataset['min'])) return group.dataset['tooFew'] as string
    if (ticked.length > Number(group.dataset['max'])) return group.dataset['tooMany'] as string
    chosen.push(...ticked)
  }
  return chosen
}

function showProblem(button: HTMLButtonElement, message: string): void {
  const problem = button.ownerDocument.createElement('p')
  problem.className = 'err'
  problem.setAttribute('role', 'alert')
  problem.setAttribute('data-choice-error', '')
  problem.textContent = message
  button.parentElement?.before(problem)
}

/** The line of the cart for the size of a button with the options ticked. */
function newLine(button: HTMLButtonElement, chosen: HTMLInputElement[]): CartLine {
  const extra = chosen.reduce((total, input) => total + Number(input.dataset['price']), 0)
  return {
    variant_id: button.dataset['add'] as string,
    name: button.dataset['name'] as string,
    price_cents: Number(button.dataset['price']) + extra,
    qty: Number(button.dataset['count'] ?? 1),
    ...(chosen.length > 0 && {
      modifiers: chosen.map((input) => ({
        id: input.value,
        name: input.dataset['name'] as string,
      })),
    }),
  }
}

/** Puts a size with its choices in the cart of this visit when its add button is pressed. */
const bound = new WeakSet<Document>()

export function bindAdd(doc: Document, win: Window): void {
  if (bound.has(doc)) return
  bound.add(doc)
  doc.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-add]')
    if (button === null || button.disabled) return
    const card = button.closest('[data-dish]')
    card?.querySelector('[data-choice-error]')?.remove()
    const chosen = card === null ? [] : chosenModifiers(card)
    if (typeof chosen === 'string') return showProblem(button, chosen)
    const line = newLine(button, chosen)
    const lines = readCart(win.sessionStorage)
    const isInCart = lines.some((other) => lineKey(other) === lineKey(line))
    saveCart(
      win.sessionStorage,
      isInCart ? changeQty(lines, lineKey(line), line.qty) : [...lines, line],
    )
    win.dispatchEvent(new Event('bp-cart'))
    reachStep(win, 'cart_add')
  })
}

/** Starts every island of the page. The rest of the page stays plain HTML. */
export function mountIslands(doc: Document, win: Window & typeof globalThis = window): void {
  bindAdd(doc, win)
  doc
    .querySelector('.ptop .tabs [aria-current="page"]')
    ?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  for (const element of doc.querySelectorAll<HTMLElement>('[data-island]')) {
    const island = element.dataset['island']
    if (island === 'cart') {
      createRoot(element).render(
        <CartIsland
          label={element.dataset['label'] as string}
          href={element.dataset['href'] ?? '/pedir'}
          storage={win.sessionStorage}
        />,
      )
    } else if (island === 'cart-summary') {
      const lang = langOf(element.dataset['lang'])
      createRoot(element).render(
        <CartSummary lang={lang} href={`${prefixOf(lang)}/pedir`} storage={win.sessionStorage} />,
      )
    } else if (island === 'table') {
      createRoot(element).render(
        <TableBanner
          lang={langOf(element.dataset['lang'])}
          hash={win.location.hash}
          fetcher={win.fetch.bind(win)}
          session={win.sessionStorage}
          clearHash={() =>
            win.history.replaceState(null, '', win.location.pathname + win.location.search)
          }
        />,
      )
    } else if (island === 'checkout') {
      createRoot(element).render(
        <CheckoutForm
          lang={langOf(element.dataset['lang'])}
          fetcher={win.fetch.bind(win)}
          session={win.sessionStorage}
          local={win.localStorage}
          newKey={() => win.crypto.randomUUID()}
        />,
      )
    } else if (island === 'reservation') {
      createRoot(element).render(
        <ReservationForm
          lang={langOf(element.dataset['lang'])}
          phone={element.dataset['phone'] ?? null}
          fetcher={win.fetch.bind(win)}
          newKey={() => win.crypto.randomUUID()}
        />,
      )
    } else if (island === 'gift-card') {
      createRoot(element).render(
        <GiftCardPage
          lang={langOf(element.dataset['lang'])}
          purchaseId={new URLSearchParams(win.location.search).get('id')}
          fetcher={win.fetch.bind(win)}
          newKey={() => win.crypto.randomUUID()}
          go={(url) => win.location.assign(url)}
        />,
      )
    } else if (island === 'waitlist') {
      createRoot(element).render(
        <Waitlist
          lang={langOf(element.dataset['lang'])}
          doc={doc}
          api={createApi(win.fetch.bind(win), doc)}
        />,
      )
    } else if (island === 'tracking') {
      const lang = langOf(element.dataset['lang'])
      const id = new URLSearchParams(win.location.search).get('id') ?? ''
      createRoot(element).render(
        <TrackingPage
          texts={TEXTS[lang]}
          lang={lang}
          id={id}
          token={win.location.hash.slice(1) || lastOrderToken(win.localStorage, id)}
        />,
      )
    } else if (island === 'account' || island === 'sign-in' || island === 'reset-password') {
      const lang = langOf(element.dataset['lang'])
      const api = createApi(win.fetch.bind(win), doc)
      const query = new URLSearchParams(win.location.search)
      const go = (url: string) => win.location.assign(url)
      createRoot(element).render(
        island === 'account' ? (
          <Account
            lang={lang}
            api={api}
            view={viewOf(query.get('v'))}
            session={win.sessionStorage}
            local={win.localStorage}
            go={go}
          />
        ) : island === 'sign-in' ? (
          <SignIn lang={lang} api={api} returnTo={safeReturn(query.get('next'), lang)} go={go} />
        ) : (
          <ResetPassword
            lang={lang}
            api={api}
            token={new URLSearchParams(win.location.hash.slice(1)).get('token') ?? ''}
          />
        ),
      )
    } else if (island === 'allergen-filter') {
      createRoot(element).render(
        <AllergenFilter
          lang={langOf(element.dataset['lang'])}
          doc={doc}
          api={createApi(win.fetch.bind(win), doc)}
          storage={win.localStorage}
          signedIn={csrfToken(doc.cookie) !== ''}
        />,
      )
    } else if (island === 'venue-status') {
      watchVenueStatus(doc)
    } else if (island === 'dish-order') {
      attachDishOrder(element, win)
    } else if (island === 'search') {
      attachSearch(doc)
    } else if (island === 'availability') {
      watchAvailability(doc, element.dataset['soldOut'] as string)
    } else if (island === 'order-status') {
      const lang = langOf(element.dataset['lang'])
      void readLastOrder(win.localStorage).then((order) => {
        if (order !== null)
          createRoot(element).render(
            <OrderStatus lang={lang} id={order.id} token={order.token} status={order.status} />,
          )
      })
    } else {
      watchContent(element)
    }
  }
}
