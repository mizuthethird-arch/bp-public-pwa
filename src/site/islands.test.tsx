import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyAvailability,
  applyVenueStatus,
  attachSearch,
  bindAdd,
  cartCount,
  mountIslands,
  normalize,
  OrderStatus,
  readLastOrder,
  watchAvailability,
  watchVenueStatus,
} from './islands'
import { render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CHECKOUT_TEXTS } from './checkout-texts'
import { CHOICES_FIXTURE } from './fixtures'
import { PageBody } from './pages'
import type { Bundle, Dish, Menu, SiteData } from './types'

const store = (value: string | null) => ({ getItem: () => value })
const menu = (available: boolean) => ({
  categories: [{ items: [{ id: 'p-1', is_available: available }] }],
})

function page(): void {
  document.body.innerHTML = `
    <span data-island="cart" data-label="Ver pedido"></span>
    <div data-island="availability" data-sold-out="Agotado" hidden></div>
    <span data-island="order-status" data-lang="es"></span>
    <article class="dish" data-dish="p-1"><div class="dish-body"><h3>Pulpo</h3></div><button data-add>Añadir</button></article>
    <article class="dish" data-dish="p-2"><div class="dish-body"><h3>Otro</h3></div></article>`
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(document, 'addEventListener')
  sessionStorage.clear()
  localStorage.clear()
})
afterEach(() => {
  for (const [type, listener] of vi.mocked(document.addEventListener).mock.calls)
    if (type === 'bp-menu') document.removeEventListener(type, listener)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('the cart count', () => {
  it('adds the quantities and answers 0 for nothing or for a broken value', () => {
    expect(cartCount(store('[{"qty":2},{"qty":1}]'))).toBe(3)
    expect(cartCount(store(null))).toBe(0)
    expect(cartCount(store('not json'))).toBe(0)
    expect(cartCount(store('[{"qty":"x"}]'))).toBe(0)
  })
})

describe('applyAvailability', () => {
  it('marks a sold-out dish once, disables its add button and puts it back when it returns', () => {
    page()
    applyAvailability(document, menu(false), 'Agotado')
    applyAvailability(document, menu(false), 'Agotado')
    const card = document.querySelector('[data-dish="p-1"]') as HTMLElement
    expect(card.classList.contains('is-sold-out')).toBe(true)
    expect(card.querySelectorAll('.tag-out')).toHaveLength(1)
    expect(card.querySelector('.tag-out')?.textContent).toBe('Agotado')
    expect((card.querySelector('button') as HTMLButtonElement).disabled).toBe(true)
    applyAvailability(document, menu(true), 'Agotado')
    expect(card.classList.contains('is-sold-out')).toBe(false)
    expect(card.querySelector('.tag-out')).toBeNull()
    expect((card.querySelector('button') as HTMLButtonElement).disabled).toBe(false)
  })

  it('leaves a dish the menu does not list as it is', () => {
    page()
    applyAvailability(document, menu(false), 'Agotado')
    expect(document.querySelector('[data-dish="p-2"]')?.className).toBe('dish')
  })
})

describe('watchAvailability', () => {
  it('reads the menu without cache now, every 30 seconds and on focus, and stops', async () => {
    page()
    const fetcher = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve(menu(false)) }),
    ) as unknown as typeof fetch
    const stop = watchAvailability(document, 'Agotado', fetcher)
    await vi.advanceTimersByTimeAsync(0)
    expect(fetcher).toHaveBeenCalledWith('/api/v1/menu?locale=es', { cache: 'no-store' })
    expect(document.querySelector('[data-dish="p-1"]')?.classList.contains('is-sold-out')).toBe(
      true,
    )
    await vi.advanceTimersByTimeAsync(30_000)
    expect(fetcher).toHaveBeenCalledTimes(2)
    window.dispatchEvent(new Event('focus'))
    expect(fetcher).toHaveBeenCalledTimes(3)
    stop()
    await vi.advanceTimersByTimeAsync(60_000)
    window.dispatchEvent(new Event('focus'))
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it.each(['es', 'gl', 'en', 'pt'])('reads the menu in the language of a page in %s', (lang) => {
    page()
    document.documentElement.lang = lang
    const fetcher = vi.fn(() => Promise.resolve({ ok: false })) as unknown as typeof fetch
    watchAvailability(document, 'Agotado', fetcher)()
    document.documentElement.lang = ''
    expect(fetcher).toHaveBeenCalledWith(`/api/v1/menu?locale=${lang}`, { cache: 'no-store' })
  })

  it('does not read while the page is hidden and ignores an error or a bad answer', async () => {
    page()
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ok: false }) as unknown as typeof fetch
    const stop = watchAvailability(document, 'Agotado', fetcher)
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(document.querySelector('[data-dish="p-1"]')?.className).toBe('dish')
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const before = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls.length
    document.dispatchEvent(new Event('visibilitychange'))
    expect((fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(before)
    stop()
  })
})

describe('the live allergens', () => {
  const answer = (ok: boolean) =>
    vi.fn(() =>
      Promise.resolve({
        ok,
        json: () =>
          Promise.resolve({
            categories: [
              {
                items: [
                  {
                    id: 'p-1',
                    is_available: true,
                    allergens: [{ code: 'gluten', name: 'Gluten', may_contain: false }],
                    allergens_confirmed: true,
                  },
                ],
              },
            ],
          }),
      }),
    ) as unknown as typeof fetch

  /** What the card contained each time the page said the menu was read. */
  async function seenOn(fetcher: typeof fetch) {
    page()
    const seen: (string | undefined)[] = []
    const listen = () =>
      seen.push(document.querySelector<HTMLElement>('[data-dish="p-1"]')?.dataset['allergens'])
    document.addEventListener('bp-menu', listen)
    const stop = watchAvailability(document, 'Agotado', fetcher)
    await vi.advanceTimersByTimeAsync(0)
    stop()
    document.removeEventListener('bp-menu', listen)
    return seen
  }

  it('are on the cards when the page hears that the menu was read', async () => {
    expect(await seenOn(answer(true))).toEqual(['gluten'])
  })

  it('stay as they are when the menu cannot be read', async () => {
    expect(await seenOn(answer(false))).toEqual([])
  })
})

describe('the allergen filter island', () => {
  async function open(cookie: string) {
    document.cookie = cookie
    const fetcher = vi.fn<(url: string) => Promise<Response>>(() =>
      Promise.resolve(new Response('{"allergen_filter":["gluten"]}', { status: 200 })),
    )
    vi.stubGlobal('fetch', fetcher)
    document.body.innerHTML = `<div data-island="allergen-filter" data-lang="es"></div>
      <article data-dish="p-1" data-allergens="gluten" data-traces="">Croquetas</article>`
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    return fetcher.mock.calls.map(([url]) => url)
  }

  afterEach(() => {
    document.cookie = 'bp_csrf=; max-age=0'
    vi.unstubAllGlobals()
  })

  it('asks nothing for a guest', async () => {
    expect(await open('other=1')).toEqual([])
    expect(document.querySelector('[data-island="allergen-filter"] button')).not.toBeNull()
    expect(document.querySelector<HTMLElement>('[data-dish]')?.hidden).toBe(false)
  })

  it('applies the filter of a signed-in customer', async () => {
    expect(await open('bp_csrf=t')).toEqual(['/api/v1/me/preferences'])
    expect(document.querySelector<HTMLElement>('[data-dish]')?.hidden).toBe(true)
  })
})

describe('the order status', () => {
  it('reads the last order with its private token', async () => {
    localStorage.setItem('bp-last-order', JSON.stringify({ id: 'o-1', token: 'secret' }))
    const fetcher = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ status: 'ready' }) }),
    ) as unknown as typeof fetch
    expect(await readLastOrder(localStorage, fetcher)).toEqual({
      id: 'o-1',
      token: 'secret',
      status: 'ready',
    })
    expect(fetcher).toHaveBeenCalledWith('/api/v1/orders/o-1', {
      cache: 'no-store',
      headers: { 'X-Tracking-Token': 'secret' },
    })
  })

  it('answers null for no order, an order that is not found and a broken value', async () => {
    expect(await readLastOrder(localStorage)).toBeNull()
    localStorage.setItem('bp-last-order', JSON.stringify({ id: 'o-1', token: 's' }))
    expect(
      await readLastOrder(
        localStorage,
        vi.fn(() => Promise.resolve({ ok: false })) as unknown as typeof fetch,
      ),
    ).toBeNull()
    localStorage.setItem('bp-last-order', '{')
    expect(await readLastOrder(localStorage)).toBeNull()
  })

  it('shows the status in the language of the page and an unknown status as it is', () => {
    const { unmount } = render(<OrderStatus lang="gl" id="o-1" token="secret" status="collected" />)
    expect(screen.getByRole('link').textContent).toBe('O teu pedido: Recollido')
    expect(screen.getByRole('link')).toHaveAttribute('href', '/gl/pedido?id=o-1#secret')
    unmount()
    render(<OrderStatus lang="es" id="o-1" token="secret" status="mystery" />)
    expect(screen.getByRole('link').textContent).toBe('Tu pedido: mystery')
    expect(screen.getByRole('link')).toHaveAttribute('href', '/pedido?id=o-1#secret')
  })
})

describe('mountIslands', () => {
  it('starts the account islands in the language of the page with the address values', async () => {
    window.history.pushState({}, '', '/gl/entrar?next=%2Fgl%2Fcuenta%3Fv%3Dpedidos')
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response('{"error":{"code":"session_expired"}}', { status: 401 })),
      ),
    )
    document.body.innerHTML = '<div data-island="sign-in" data-lang="gl"></div>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole('heading', { name: 'Entra co teu contrasinal' })).toBeInTheDocument()

    window.history.pushState({}, '', '/restablecer#token=tok-1')
    document.body.innerHTML = '<div data-island="reset-password"></div>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole('button', { name: 'Guardar contraseña' })).toBeEnabled()

    window.history.pushState({}, '', '/restablecer')
    document.body.innerHTML = '<div data-island="reset-password"></div>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole('button', { name: 'Guardar contraseña' })).toBeDisabled()

    window.history.pushState({}, '', '/cuenta?v=pedidos')
    document.body.innerHTML = '<div data-island="account" data-lang="es"></div>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    vi.unstubAllGlobals()
    window.history.pushState({}, '', '/')
  })

  it('starts the tracking page with the order of the address, in the language of the page', async () => {
    window.history.pushState({}, '', `/gl/pedido?id=o-1#${'a'.repeat(32)}`)
    const order = {
      id: 'o-1',
      number: '12',
      status: 'collected',
      pickup_at: null,
      placed_at: '2026-11-20T20:08:00.000Z',
      total_cents: 100,
      items: [],
    }
    const fetcher = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify(order), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetcher)
    document.body.innerHTML = '<div data-island="tracking" data-lang="gl"></div>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByText('O teu número')).toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledWith('/api/v1/orders/o-1', {
      headers: { 'X-Tracking-Token': 'a'.repeat(32) },
      cache: 'no-store',
    })
    vi.unstubAllGlobals()
    window.history.pushState({}, '', '/')
  })

  it('shows the not found message on the tracking page of an address without an order', async () => {
    window.history.pushState({}, '', '/pedido')
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 401 }))),
    )
    document.body.innerHTML = '<div data-island="tracking"></div>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole('heading', { name: 'No encontramos ese pedido' })).toBeInTheDocument()
    vi.unstubAllGlobals()
    window.history.pushState({}, '', '/')
  })

  it('starts the table, gift card and waitlist islands in the language of the page', async () => {
    const start = async (html: string) => {
      document.body.innerHTML = html
      await act(async () => {
        mountIslands(document)
        await vi.advanceTimersByTimeAsync(0)
      })
    }
    const fetcher = vi.fn<(url: string) => Promise<Response>>(() =>
      Promise.resolve(new Response('{"slots":[]}')),
    )
    vi.stubGlobal('fetch', fetcher)
    await start('<div data-island="reservation" data-lang="gl" data-phone="+34981000000"></div>')
    expect(screen.getByRole('heading', { name: 'Gárdanos un sitio' })).toBeInTheDocument()

    await start('<div data-island="reservation"></div>')
    expect(screen.getByRole('heading', { name: 'Guárdanos un sitio' })).toBeInTheDocument()

    await start('<div data-island="gift-card" data-lang="en"></div>')
    expect(screen.getByRole('heading', { name: 'Gift cards' })).toBeInTheDocument()

    window.history.pushState({}, '', '/tarjeta-regalo?id=g-1')
    fetcher.mockResolvedValue(new Response('{"status":"pending","amount_cents":3000}'))
    await start('<div data-island="gift-card"></div>')
    expect(screen.getByRole('status')).toHaveTextContent('Esperando el pago')
    expect(fetcher.mock.lastCall?.[0]).toBe('/api/v1/gift-cards/g-1')

    document.documentElement.dataset['ordersBlocked'] = 'true'
    await start('<div data-island="waitlist" data-lang="pt"></div>')
    expect(screen.getByText('Avisa-me quando abrirem')).toBeInTheDocument()
    delete document.documentElement.dataset['ordersBlocked']
    vi.unstubAllGlobals()
    window.history.pushState({}, '', '/')
  })

  it('starts the checkout in the language of the page with a fresh idempotency key', async () => {
    document.body.innerHTML = `<span data-island="cart" data-label="Ver pedido" data-href="/gl/pedir"></span><div data-island="checkout" data-lang="gl"></div>`
    sessionStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 401 }))),
    )
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(document.querySelector('[data-island="checkout"]')?.textContent).toContain(
      'O teu pedido está baleiro.',
    )
    expect(document.querySelector('[data-island="cart"] a')?.getAttribute('href')).toBe('/gl/pedir')
    vi.unstubAllGlobals()
  })

  it.each(['en', 'pt'] as const)('starts the checkout in %s', async (lang) => {
    document.body.innerHTML = `<div data-island="checkout" data-lang="${lang}"></div>`
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 401 }))),
    )
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(document.querySelector('[data-island="checkout"]')?.textContent).toContain(
      CHECKOUT_TEXTS[lang].empty,
    )
    vi.unstubAllGlobals()
  })

  it('starts a Spanish checkout when the page names no language', async () => {
    document.body.innerHTML = `<div data-island="checkout"></div>`
    sessionStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 401 }))),
    )
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(document.querySelector('[data-island="checkout"]')?.textContent).toContain(
      'Tu pedido está vacío.',
    )
    vi.unstubAllGlobals()
  })

  it('starts the cart, the availability watch and the order status, and nothing else', async () => {
    page()
    sessionStorage.setItem('bp-cart', '[{"qty":2}]')
    localStorage.setItem('bp-last-order', JSON.stringify({ id: 'o-1', token: 's' }))
    const fetcher = vi.fn((url: string) =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(url.includes('orders') ? { status: 'new' } : menu(false)),
      }),
    )
    vi.stubGlobal('fetch', fetcher)
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(document.querySelector('[data-island="cart"] a')?.getAttribute('aria-label')).toBe(
      'Ver pedido (2)',
    )
    expect(document.querySelector('[data-dish="p-1"]')?.classList.contains('is-sold-out')).toBe(
      true,
    )
    expect(document.querySelector('[data-island="order-status"] a')?.textContent).toBe(
      'Tu pedido: Recibido',
    )
    expect(document.querySelector('[data-island="cart"] a')?.getAttribute('href')).toBe('/pedir')
    vi.unstubAllGlobals()
  })

  it('shows the cart without a count and no status for a visit with no order', async () => {
    document.body.innerHTML =
      '<span data-island="cart" data-label="Ver pedido"></span><span data-island="order-status" data-lang="gl"></span><span data-island="mystery"></span>'
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(document.querySelector('[data-island="cart"] a')?.getAttribute('aria-label')).toBe(
      'Ver pedido',
    )
    expect(document.querySelector('[data-island="order-status"]')?.innerHTML).toBe('')
  })
})

describe('T154 search, add to cart and the status of the venue', () => {
  const carta = `
    <div data-island="venue-status" data-demo="CARTA DE PRUEBA" data-paused="Pedidos en pausa hasta {time}" data-paused-open="Pedidos en pausa" data-closed="Cerrado · abrimos a las {time}" data-closed-no-time="Cerrado" data-closed-today="Cerrado hoy"></div>
    <form data-island="search" data-empty="No hay platos con esa búsqueda."><input type="search" id="q" /></form>
    <section data-category id="a"><article data-dish="p-1" class="dish"><div class="dish-body"><h3>Pulpo á feira</h3><span class="allergen">Moluscos</span><button data-add="v-1" data-name="Pulpo á feira" data-price="1100">Añadir</button></div></article></section>
    <section data-category id="b"><article data-dish="p-2" class="dish is-sold-out"><div class="dish-body"><h3>Albariño</h3><button data-add="v-3" data-name="Albariño" data-price="320" disabled>Añadir</button></div></article></section>`
  const status = (extra: object = {}) => ({
    accepting_orders: true,
    paused_until: null,
    open_now: true,
    closes_at: '2026-12-14T23:00:00+01:00',
    opens_at: null,
    demo_mode: false,
    closed_reason: null,
    ...extra,
  })

  it('filters the dishes by name or allergen, ignoring accents and case, and hides empty categories', () => {
    document.body.innerHTML = carta
    attachSearch(document)
    const input = document.getElementById('q') as HTMLInputElement
    const type = (value: string): void => {
      input.value = value
      input.dispatchEvent(new Event('input'))
    }
    type('PULPO')
    expect(document.querySelector('[data-dish="p-1"]')?.hasAttribute('hidden')).toBe(false)
    type('albarino')
    expect(document.querySelector('[data-dish="p-1"]')?.hasAttribute('hidden')).toBe(true)
    expect(document.getElementById('a')?.hasAttribute('hidden')).toBe(true)
    expect(document.getElementById('b')?.hasAttribute('hidden')).toBe(false)
    type('moluscos')
    expect(document.querySelector('[data-dish="p-1"]')?.hasAttribute('hidden')).toBe(false)
    type('zzz')
    expect(document.querySelector('[data-no-results]')?.textContent).toBe(
      'No hay platos con esa búsqueda.',
    )
    type('')
    expect(document.querySelector('[data-no-results]')).toBeNull()
    expect(document.querySelectorAll('[hidden]')).toHaveLength(0)
  })

  it('keeps the accents when it searches for them', () => {
    expect(normalize('Albariño Á')).toBe('albarino a')
  })

  it('shows the demo banner', () => {
    document.body.innerHTML = carta
    applyVenueStatus(document, status({ demo_mode: true }))
    expect(document.querySelector('.banner')?.textContent).toBe('CARTA DE PRUEBA')
  })

  it('says until when orders are paused, and only that they are paused when there is no end, and blocks the buttons', () => {
    document.body.innerHTML = carta
    applyVenueStatus(
      document,
      status({ accepting_orders: false, paused_until: '2026-12-14T20:30:00.000Z' }),
    )
    expect(document.querySelector('.banner')?.textContent).toBe('Pedidos en pausa hasta 21:30')
    expect((document.querySelector('[data-add="v-1"]') as HTMLButtonElement).disabled).toBe(true)
    applyVenueStatus(document, status({ accepting_orders: false }))
    expect(document.querySelector('.banner')?.textContent).toBe('Pedidos en pausa')
  })

  it('says when the bar opens, or only that it is closed, or closed today, and blocks the buttons', () => {
    document.body.innerHTML = carta
    applyVenueStatus(document, status({ open_now: false, opens_at: '2026-12-14T12:00:00+01:00' }))
    expect(document.querySelector('.banner')?.textContent).toBe('Cerrado · abrimos a las 12:00')
    expect((document.querySelector('[data-add="v-1"]') as HTMLButtonElement).disabled).toBe(true)
    applyVenueStatus(document, status({ open_now: false }))
    expect(document.querySelector('.banner')?.textContent).toBe('Cerrado')
    applyVenueStatus(document, status({ open_now: false, closed_reason: 'closed_today' }))
    expect(document.querySelector('.banner')?.textContent).toBe('Cerrado hoy')
  })

  it('opens the buttons again when orders resume, but never one of a sold-out dish', () => {
    document.body.innerHTML = carta
    applyVenueStatus(document, status({ open_now: false }))
    applyVenueStatus(document, status())
    expect(document.querySelectorAll('.banner')).toHaveLength(0)
    expect((document.querySelector('[data-add="v-1"]') as HTMLButtonElement).disabled).toBe(false)
    expect((document.querySelector('[data-add="v-3"]') as HTMLButtonElement).disabled).toBe(true)
  })

  it('keeps the buttons blocked when the availability is read again while orders are paused', () => {
    document.body.innerHTML = carta
    applyVenueStatus(document, status({ accepting_orders: false }))
    applyAvailability(document, menu(true), 'Agotado')
    expect((document.querySelector('[data-add="v-1"]') as HTMLButtonElement).disabled).toBe(true)
    applyVenueStatus(document, status())
    applyAvailability(document, menu(true), 'Agotado')
    expect((document.querySelector('[data-add="v-1"]') as HTMLButtonElement).disabled).toBe(false)
  })

  it('reads the status now and every 30 seconds, and ignores a failure', async () => {
    document.body.innerHTML = carta
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(status({ demo_mode: true })) })
      .mockRejectedValue(new Error('offline')) as unknown as typeof fetch
    const stop = watchVenueStatus(document, fetcher)
    await vi.advanceTimersByTimeAsync(0)
    expect(fetcher).toHaveBeenCalledWith('/api/v1/venue/public-status', { cache: 'no-store' })
    expect(document.querySelector('.banner')?.textContent).toBe('CARTA DE PRUEBA')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(document.querySelector('.banner')?.textContent).toBe('CARTA DE PRUEBA')
    stop()
  })

  it('reads the status again on focus unless the page is hidden, and stops', async () => {
    document.body.innerHTML = carta
    const fetcher = vi.fn(() => Promise.resolve({ ok: false })) as unknown as typeof fetch
    const stop = watchVenueStatus(document, fetcher)
    await vi.advanceTimersByTimeAsync(0)
    window.dispatchEvent(new Event('focus'))
    expect(fetcher).toHaveBeenCalledTimes(2)
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(fetcher).toHaveBeenCalledTimes(2)
    hidden.mockRestore()
    stop()
    window.dispatchEvent(new Event('focus'))
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('adds a size to the cart, counts the same size again and ignores a disabled button', () => {
    document.body.innerHTML = carta
    bindAdd(document, window)
    const events: number[] = []
    window.addEventListener('bp-cart', () => events.push(cartCount(sessionStorage)))
    ;(document.querySelector('[data-add="v-1"]') as HTMLElement).click()
    ;(document.querySelector('[data-add="v-1"]') as HTMLElement).click()
    ;(document.querySelector('[data-add="v-3"]') as HTMLElement).click()
    document.body.click()
    expect(JSON.parse(sessionStorage.getItem('bp-cart') as string)).toEqual([
      { variant_id: 'v-1', name: 'Pulpo á feira', price_cents: 1100, qty: 2 },
    ])
    expect(events).toEqual([1, 2])
  })

  it('refreshes the cart button when something is added', async () => {
    document.body.innerHTML = '<span data-island="cart" data-label="Ver pedido"></span>'
    await act(async () => {
      mountIslands(document)
    })
    expect(document.querySelector('[data-island="cart"] a')?.getAttribute('aria-label')).toBe(
      'Ver pedido',
    )
    sessionStorage.setItem('bp-cart', '[{"qty":3}]')
    await act(async () => {
      window.dispatchEvent(new Event('bp-cart'))
    })
    expect(document.querySelector('[data-island="cart"] a')?.getAttribute('aria-label')).toBe(
      'Ver pedido (3)',
    )
  })

  it('starts the search and the status watch from mountIslands', async () => {
    document.body.innerHTML = carta
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve(status({ demo_mode: true })) }),
      ),
    )
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(document.querySelector('.banner')?.textContent).toBe('CARTA DE PRUEBA')
    const input = document.getElementById('q') as HTMLInputElement
    input.value = 'zzz'
    input.dispatchEvent(new Event('input'))
    expect(document.querySelector('[data-no-results]')).not.toBeNull()
    vi.unstubAllGlobals()
  })
})

describe('the table island', () => {
  const TOKEN = 'a1'.repeat(16)

  async function open(address: string, lang: string, answer: () => Response) {
    window.history.replaceState({}, '', address)
    const bill = { table_label: '4', lines: [], total_cents: 0, paid_cents: 0 }
    const fetcher = vi.fn((url: string) =>
      Promise.resolve(url.endsWith('/bill') ? new Response(JSON.stringify(bill)) : answer()),
    )
    vi.stubGlobal('fetch', fetcher)
    document.body.innerHTML = `<div data-island="table" data-lang="${lang}"></div>`
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
    return fetcher
  }

  const found = () =>
    new Response(JSON.stringify({ table_label: '4', zone_name: 'Terraza' }), { status: 200 })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.history.replaceState({}, '', '/')
  })

  it('reads the QR of the address and takes the token out of it without a new history entry', async () => {
    const entries = window.history.length
    const fetcher = await open(`/carta?v=1#mesa=${TOKEN}`, 'es', found)
    expect(fetcher).toHaveBeenCalledWith(`/api/v1/qr/${TOKEN}`, { cache: 'no-store' })
    expect(screen.getByText('Mesa 4')).toBeInTheDocument()
    expect(window.location.href).toBe(`${window.location.origin}/carta?v=1`)
    expect(window.history.length).toBe(entries)
    expect(sessionStorage.getItem('bp-table')).toContain(TOKEN)
    expect(localStorage.getItem('bp-table')).toBeNull()
  })

  it('speaks the language of the page', async () => {
    await open(`/gl/carta#mesa=${TOKEN}`, 'gl', found)
    expect(screen.getByRole('button', { name: 'Saír da mesa' })).toBeInTheDocument()
  })

  it('stays empty and asks nothing without a table', async () => {
    const fetcher = await open('/carta', 'es', found)
    expect(fetcher).not.toHaveBeenCalled()
    expect(document.querySelector('[data-island="table"]')).toBeEmptyDOMElement()
  })
})

describe('adding a dish with choices', () => {
  function open(data: SiteData = CHOICES_FIXTURE): void {
    document.body.innerHTML = renderToStaticMarkup(<PageBody route="carta" lang="es" data={data} />)
    delete document.documentElement.dataset['ordersBlocked']
    bindAdd(document, window)
  }

  const cards = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-dish="${id}"]`)]
  const card = (id: string, index = 0) => cards(id)[index] as HTMLElement
  const input = (root: HTMLElement, id: string) =>
    root.querySelector(`input[value="${id}"]`) as HTMLInputElement

  /** Ticks exactly these options of a card. */
  function choose(root: HTMLElement, ...ids: string[]): void {
    for (const option of root.querySelectorAll('input')) option.checked = ids.includes(option.value)
  }

  const add = (root: HTMLElement) =>
    root.querySelector<HTMLButtonElement>('button[data-add]')?.click()
  const cart = () => JSON.parse(sessionStorage.getItem('bp-cart') ?? '[]') as unknown[]
  const problem = (root: HTMLElement) => root.querySelector('[data-choice-error]')

  const PICANTE_QUESO = {
    variant_id: 'v-raxo',
    name: 'Raxo',
    price_cents: 1200,
    qty: 1,
    modifiers: [
      { id: 'm-picante', name: 'Picante' },
      { id: 'm-queso', name: 'Queso' },
    ],
  }

  it('adds the dish with its choices and the price of both', () => {
    open()
    choose(card('p-3'), 'm-picante', 'm-queso')
    add(card('p-3'))
    expect(cart()).toEqual([PICANTE_QUESO])
  })

  it('adds nothing without a choice that is needed, says so once and clears it on a good add', () => {
    open()
    const raxo = card('p-3')
    add(raxo)
    add(raxo)
    expect(cart()).toEqual([])
    expect(raxo.querySelectorAll('[data-choice-error]')).toHaveLength(1)
    expect(problem(raxo)?.textContent).toBe('Elige 1 en Salsa.')
    expect(problem(raxo)?.getAttribute('role')).toBe('alert')
    expect(problem(card('p-3', 1))).toBeNull()
    choose(raxo, 'm-dulce')
    add(raxo)
    expect(problem(raxo)).toBeNull()
    expect(cart()).toHaveLength(1)
  })

  it('refuses more choices than the maximum', () => {
    open()
    choose(card('p-3'), 'm-dulce', 'm-queso', 'm-bacon', 'm-huevo')
    add(card('p-3'))
    expect(cart()).toEqual([])
    expect(problem(card('p-3'))?.textContent).toBe('Elige como máximo 2 en Extras.')
  })

  it('counts the same choices again, in any copy of the card, and keeps others apart', () => {
    open()
    choose(card('p-3'), 'm-picante', 'm-queso')
    add(card('p-3'))
    choose(card('p-3', 1), 'm-picante', 'm-queso')
    add(card('p-3', 1))
    choose(card('p-3'), 'm-dulce')
    add(card('p-3'))
    expect(cart()).toEqual([
      { ...PICANTE_QUESO, qty: 2 },
      {
        variant_id: 'v-raxo',
        name: 'Raxo',
        price_cents: 1000,
        qty: 1,
        modifiers: [{ id: 'm-dulce', name: 'Dulce' }],
      },
    ])
  })

  it('reads only the choices of the card that was pressed', () => {
    open()
    choose(card('p-3', 1), 'm-dulce')
    add(card('p-3'))
    expect(cart()).toEqual([])
  })

  it('adds a combo by its id with one option of each course', () => {
    open()
    const lunch = card('b-1')
    choose(lunch, 'o-caldo')
    add(lunch)
    expect(problem(lunch)?.textContent).toBe('Elige 1 en Segundo.')
    choose(lunch, 'o-caldo', 'o-raxo')
    add(lunch)
    expect(cart()).toEqual([
      {
        variant_id: 'b-1',
        name: 'Menú del día',
        price_cents: 1350,
        qty: 1,
        modifiers: [
          { id: 'o-caldo', name: 'Caldo' },
          { id: 'o-raxo', name: 'Raxo' },
        ],
      },
    ])
  })

  it('writes a group name with HTML as text in the problem', () => {
    const name = '<img src=x onerror=alert(1)>'
    const items = (CHOICES_FIXTURE.menu.categories.at(-1)?.items ?? []).map((dish) => ({
      ...dish,
      modifier_groups: dish.modifier_groups?.map((group) => ({ ...group, name })),
    }))
    open({ ...CHOICES_FIXTURE, menu: { categories: [{ slug: 'x', name: 'X', items }] } })
    const raxo = card('p-3', 1)
    add(raxo)
    expect(problem(raxo)?.textContent).toBe(`Elige 1 en ${name}.`)
    expect(raxo.querySelector('img')).toBeNull()
  })

  it.each(['not json', '{"a":1}', '[null,{"variant_id":5}]'])(
    'starts a new cart when the saved one is %s',
    (saved) => {
      open()
      sessionStorage.setItem('bp-cart', saved)
      choose(card('p-3'), 'm-picante', 'm-queso')
      add(card('p-3'))
      expect(cart()).toEqual([PICANTE_QUESO])
    },
  )

  const live = (caldo: boolean, raxo: boolean) => ({
    categories: [{ items: [{ id: 'p-3', is_available: true }] }],
    bundles: [
      {
        id: 'b-1',
        courses: [
          {
            name: 'Primero',
            options: [
              { id: 'o-caldo', is_available: caldo },
              { id: 'o-pulpo', is_available: false },
            ],
          },
          { name: 'Segundo', options: [{ id: 'o-raxo', is_available: raxo }] },
        ],
      },
    ],
  })
  const soldOut = () => card('b-1').classList.contains('is-sold-out')

  it('sells out a combo when a course has nothing left, and brings it back', () => {
    open()
    const lunch = card('b-1')
    choose(lunch, 'o-caldo', 'o-raxo')
    applyAvailability(document, live(true, false), 'Agotado')
    expect(soldOut()).toBe(true)
    expect(lunch.querySelector<HTMLButtonElement>('button[data-add]')?.disabled).toBe(true)
    expect(input(lunch, 'o-raxo').disabled).toBe(true)
    expect(input(lunch, 'o-raxo').checked).toBe(false)
    expect(input(lunch, 'o-caldo').checked).toBe(true)
    applyAvailability(document, live(true, true), 'Agotado')
    expect(soldOut()).toBe(false)
    expect(input(lunch, 'o-raxo').disabled).toBe(false)
  })

  it('keeps a combo on sale while every course has an option', () => {
    open()
    applyAvailability(document, live(true, true), 'Agotado')
    expect(soldOut()).toBe(false)
    expect(input(card('b-1'), 'o-pulpo').disabled).toBe(true)
    expect(input(card('b-1'), 'o-caldo').disabled).toBe(false)
  })

  it('sells out a combo that left the menu, but not when the answer has no combos at all', () => {
    open()
    const { categories } = live(true, true)
    applyAvailability(document, { categories }, 'Agotado')
    expect(soldOut()).toBe(false)
    applyAvailability(document, { categories, bundles: [] }, 'Agotado')
    expect(soldOut()).toBe(true)
  })

  it('leaves the choices of a dish on sale as they are', () => {
    open()
    choose(card('p-3'), 'm-dulce')
    applyAvailability(document, live(true, true), 'Agotado')
    expect(input(card('p-3'), 'm-dulce').checked).toBe(true)
    expect(input(card('p-3'), 'm-queso').disabled).toBe(false)
  })
})

describe('the current tab of the header', () => {
  const header = (current: string) =>
    `<header class="ptop"><nav class="tabs"><a href="/">Inicio</a><a href="/agenda"${current}>Agenda</a></nav></header>`
  const scroll = vi.fn()

  beforeEach(() => {
    scroll.mockReset()
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scroll,
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  it('scrolls into view when the page starts', () => {
    document.body.innerHTML = header(' aria-current="page"')
    mountIslands(document)
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest', inline: 'center' })
    expect(scroll.mock.contexts[0]).toBe(document.querySelector('[aria-current="page"]'))
  })

  it('scrolls nothing when no tab is the current one', () => {
    document.body.innerHTML = `${header('')}<a aria-current="page">Otro</a>`
    expect(() => mountIslands(document)).not.toThrow()
    expect(scroll).not.toHaveBeenCalled()
  })

  it('breaks nothing in a browser without the method', () => {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    document.body.innerHTML = header(' aria-current="page"')
    expect(() => mountIslands(document)).not.toThrow()
  })
})

describe('the page after a live menu', () => {
  const { menu: printed } = CHOICES_FIXTURE
  const lunch = printed.bundles?.[0] as Bundle
  const stew: Bundle = {
    ...lunch,
    id: 'b-2',
    name: 'Cocido completo',
    courses: [
      {
        name: 'Plato',
        options: [
          {
            id: 'o-cocido',
            variant_id: 'v-cocido',
            name: 'Cocido',
            price_delta_cents: 0,
            is_available: true,
            allergens: [{ code: 'gluten', name: 'Gluten', may_contain: false }],
            allergens_confirmed: true,
          },
          {
            id: 'o-lacon',
            variant_id: 'v-lacon',
            name: 'Lacón',
            price_delta_cents: 0,
            is_available: false,
            allergens: [],
            allergens_confirmed: true,
          },
        ],
      },
    ],
  }
  const stewOptions = stew.courses.flatMap((course) => course.options)
  const withStew = (change: Partial<Bundle> = {}): Menu => ({
    ...printed,
    bundles: [lunch, { ...stew, ...change }],
  })
  const withOptions = (isAvailable: boolean) =>
    stew.courses.map((course) => ({
      ...course,
      options: course.options.map((option) => ({
        ...option,
        is_available: isAvailable,
        allergens: [{ code: 'leche', name: 'Lácteos', may_contain: false }],
      })),
    }))
  const withGroups = (groups: Dish['modifier_groups']): Menu => ({
    ...printed,
    categories: printed.categories.map((category) => ({
      ...category,
      items: category.items.map((dish) =>
        dish.id === 'p-3' ? { ...dish, modifier_groups: groups ?? [] } : dish,
      ),
    })),
  })

  let live: Menu
  const find = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T
  const cardOf = (id: string) => find(`[data-dish="${id}"]`)
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

  async function open(first: Menu): Promise<void> {
    live = first
    document.body.innerHTML = renderToStaticMarkup(
      <PageBody route="carta" lang="es" data={CHOICES_FIXTURE} />,
    )
    await act(async () => {
      mountIslands(document)
      await vi.advanceTimersByTimeAsync(0)
    })
  }

  async function read(next: Menu): Promise<void> {
    live = next
    await wait(30_000)
  }

  async function search(text: string): Promise<void> {
    await act(() => {
      const input = find<HTMLInputElement>('#carta-search')
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  beforeEach(() => {
    delete document.documentElement.dataset['ordersBlocked']
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.startsWith('/api/v1/menu')
            ? { ok: true, status: 200, json: () => Promise.resolve(live) }
            : { ok: false, status: 503 },
        ),
      ),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete document.documentElement.dataset['ordersBlocked']
    document.body.innerHTML = ''
  })

  it('hides a new combo that the allergen filter excludes', async () => {
    localStorage.setItem('bp-allergens', '{"codes":["gluten"],"saved":false}')
    await open(withStew())
    expect(find('[data-option="o-cocido"]').hidden).toBe(true)
    expect(find('[data-option="o-lacon"]').hidden).toBe(false)
    expect(cardOf('b-2').hidden).toBe(false)
    await read(withStew({ courses: [{ name: 'Plato', options: stewOptions.slice(0, 1) }] }))
    expect(cardOf('b-2').hidden).toBe(true)
    expect(cardOf('b-1').hidden).toBe(false)
  })

  it('hides a new option of a dish that the allergen filter excludes', async () => {
    localStorage.setItem('bp-allergens', '{"codes":["leche"],"saved":false}')
    const milk = [{ code: 'leche', name: 'Lácteos', may_contain: false }]
    const modifiers = [
      { id: 'm-nata', name: 'Nata', price_delta_cents: 0, allergens: milk },
      { id: 'm-ajo', name: 'Ajo', price_delta_cents: 0, allergens: [] },
    ]
    await open(
      withGroups([{ id: 'g-nuevo', name: 'Salsa', min_choices: 1, max_choices: 1, modifiers }]),
    )
    const hidden = (id: string) =>
      [...document.querySelectorAll<HTMLElement>(`[data-option="${id}"]`)].map((one) => one.hidden)
    expect(hidden('m-nata')).toEqual([true, true])
    expect(hidden('m-ajo')).toEqual([false, false])
  })

  it('finds a new combo, and keeps out the one the search does not find', async () => {
    await open(printed)
    await search('cocido completo')
    expect(find('[data-no-results]')).not.toBeNull()
    await read(withStew())
    expect(cardOf('b-2').hidden).toBe(false)
    expect(cardOf('b-1').hidden).toBe(true)
    expect(find('[data-bundles]').hidden).toBe(false)
    expect(find('[data-no-results]')).toBeNull()
    await search('albarino')
    await read(withStew({ price_cents: 1500 }))
    expect(cardOf('b-2').hidden).toBe(true)
    expect(find('[data-bundles]').hidden).toBe(true)
  })

  it('marks the sold out options of a new combo, then the combo', async () => {
    await open(withStew())
    expect(find<HTMLInputElement>('[value="o-lacon"]').disabled).toBe(true)
    expect(find<HTMLInputElement>('[value="o-cocido"]').disabled).toBe(false)
    expect(cardOf('b-2').classList.contains('is-sold-out')).toBe(false)
    await read(withStew({ courses: withOptions(false) }))
    expect(cardOf('b-2').classList.contains('is-sold-out')).toBe(true)
    expect(cardOf('b-2').querySelectorAll('.tag-out')).toHaveLength(1)
    expect(find<HTMLButtonElement>('[data-add="b-2"]').disabled).toBe(true)
  })

  it('draws a combo again after the page wrote its marks and allergens on it', async () => {
    await open(withStew())
    await read(withStew({ courses: withOptions(false) }))
    await read(withStew({ name: 'Cocido gallego', courses: withOptions(false) }))
    expect(cardOf('b-2').querySelector('h3')?.textContent).toBe('Cocido gallego')
    expect(cardOf('b-2').querySelectorAll('.tag-out')).toHaveLength(1)
    await read(withStew({ name: 'Cocido de la casa', courses: withOptions(true) }))
    expect(cardOf('b-2').querySelector('h3')?.textContent).toBe('Cocido de la casa')
    expect(cardOf('b-2').querySelector('.tag-out')).toBeNull()
    expect(cardOf('b-2').classList.contains('is-sold-out')).toBe(false)
    expect(find('[data-option="o-cocido"] [data-allergen-list]').textContent).toBe('Lácteos')
    expect(find<HTMLButtonElement>('[data-add="b-2"]').disabled).toBe(false)
  })

  it('blocks a new combo while the bar takes no orders', async () => {
    await open(printed)
    document.documentElement.dataset['ordersBlocked'] = 'true'
    await read(withStew())
    expect(find<HTMLButtonElement>('[data-add="b-2"]').disabled).toBe(true)
  })

  it('adds a new combo to the cart with its option', async () => {
    await open(withStew())
    find('[value="o-cocido"]').click()
    find('[data-add="b-2"]').click()
    expect(JSON.parse(sessionStorage.getItem('bp-cart') as string)).toEqual([
      {
        variant_id: 'b-2',
        name: 'Cocido completo',
        price_cents: 1350,
        qty: 1,
        modifiers: [{ id: 'o-cocido', name: 'Cocido' }],
      },
    ])
  })

  it('keeps the ticked options when the menu is read again without changes', async () => {
    await open(withStew())
    find('[value="o-cocido"]').click()
    find('[value="m-queso"]').click()
    await read(structuredClone(live))
    expect(find<HTMLInputElement>('[value="o-cocido"]').checked).toBe(true)
    expect(find<HTMLInputElement>('[value="m-queso"]').checked).toBe(true)
  })
})
