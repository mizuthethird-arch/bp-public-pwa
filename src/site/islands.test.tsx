import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyAvailability,
  cartCount,
  mountIslands,
  OrderStatus,
  readLastOrder,
  watchAvailability,
} from './islands'
import { render, screen } from '@testing-library/react'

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
  sessionStorage.clear()
  localStorage.clear()
})
afterEach(() => {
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
    expect(fetcher).toHaveBeenCalledWith('/api/v1/menu', { cache: 'no-store' })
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

describe('the order status', () => {
  it('reads the last order with its private token', async () => {
    localStorage.setItem('bp-last-order', JSON.stringify({ id: 'o-1', token: 'secret' }))
    const fetcher = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ status: 'ready' }) }),
    ) as unknown as typeof fetch
    expect(await readLastOrder(localStorage, fetcher)).toEqual({ id: 'o-1', status: 'ready' })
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
    const { unmount } = render(<OrderStatus lang="gl" id="o-1" status="collected" />)
    expect(screen.getByRole('link').textContent).toBe('O teu pedido: Recollido')
    unmount()
    render(<OrderStatus lang="es" id="o-1" status="mystery" />)
    expect(screen.getByRole('link').textContent).toBe('Tu pedido: mystery')
  })
})

describe('mountIslands', () => {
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
