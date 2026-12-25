import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readCart } from './checkout'
import { renderPage } from './document'
import { CHOICES_FIXTURE, FIXTURE } from './fixtures'
import { mountIslands } from './islands'
import { dishesOf } from './pages'
import type { Dish, Lang, SiteData } from './types'

const ASSETS = { script: '/p/site.js', style: '/p/site.css' }
const NOW = new Date('2026-12-14T10:00:00.000Z')

function open(id: string, data: SiteData = CHOICES_FIXTURE, lang: Lang = 'es'): void {
  const dish = dishesOf(data).find((item) => item.id === id)
  const { html } = renderPage('carta', lang, data, ASSETS, NOW, dish)
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').querySelector('main')
    ?.innerHTML as string
}
const withDish = (id: string, change: Partial<Dish>): SiteData => ({
  ...CHOICES_FIXTURE,
  menu: {
    categories: CHOICES_FIXTURE.menu.categories.map((category) => ({
      ...category,
      items: category.items.map((dish) => (dish.id === id ? { ...dish, ...change } : dish)),
    })),
  },
})
const find = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T
const add = () => find<HTMLButtonElement>('button[data-add]')
const press = (selector: string) => act(() => find(selector).click())
const total = () => find('[data-total]').textContent

let menu: unknown
beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  menu = null
  delete document.documentElement.dataset['ordersBlocked']
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        url === '/api/v1/menu?locale=es' && menu !== null
          ? { ok: true, status: 200, json: () => Promise.resolve(menu) }
          : { ok: false, status: 503 },
      ),
    ),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  document.body.innerHTML = ''
})

describe('the page of a dish', () => {
  it('shows the dish, its sizes, its allergens and what goes well with it', () => {
    open('p-1')
    expect(find('h1').textContent).toBe('Pulpo á feira')
    expect(find('.back').getAttribute('href')).toBe('/carta')
    expect([...document.querySelectorAll('.opt')].map((size) => size.textContent)).toEqual([
      'Media11,00 €',
      'Ración19,00 €',
    ])
    expect(find('.dish-allergens').textContent).toContain('Moluscos')
    expect(document.body.textContent).toContain('Reglamento (UE) 1169/2011')
    expect(find('.pairs a').getAttribute('href')).toBe('/carta/p-2')
    expect(find('.photo svg')).not.toBeNull()
  })

  it('keeps its links in the language of the page', () => {
    open('p-1', CHOICES_FIXTURE, 'pt')
    expect(find('.back').getAttribute('href')).toBe('/pt/carta')
    expect(find('.pairs a').getAttribute('href')).toBe('/pt/carta/p-2')
  })

  it('shows the photo and cannot add a sold-out dish, which has no pairs', () => {
    open('p-2')
    expect(find('.photo img').getAttribute('alt')).toBe('Albariño, copa')
    expect(find('.tag-out').textContent).toBe('Agotado')
    expect(add().disabled).toBe(true)
    expect(document.querySelector('.opt, .pairs')).toBeNull()
    expect(find('.dish-price').textContent).toBe('3,20 €')
  })

  it('says why the dish is on today and leaves out what it does not have', () => {
    open('p-3')
    expect(find('.b-dia').textContent).toBe('Plato del día')
    expect(document.querySelector('.lead')).toBeNull()
    open('p-3', withDish('p-3', { variants: [] }))
    expect(document.querySelector('.dish-order')).toBeNull()
  })

  it('shows the allergens of each option, none, or that there is no information', () => {
    const gluten = { code: 'gluten', name: 'Gluten', may_contain: false }
    const milk = { code: 'leche', name: 'Lácteos', may_contain: true }
    const modifiers = [
      { allergens: [gluten, milk], allergens_confirmed: true },
      { allergens: [], allergens_confirmed: true },
      { allergens: [], allergens_confirmed: false },
      {},
    ].map((item, index) => ({ id: `m-${index}`, name: 'Salsa', price_delta_cents: 0, ...item }))
    const group = { id: 'g', name: 'Salsa', min_choices: 0, max_choices: 1, modifiers }
    open('p-3', withDish('p-3', { modifier_groups: [group] }))
    const options = [...document.querySelectorAll<HTMLElement>('[data-option]')]
    const shown = (selector: string) =>
      options.map((option) => option.querySelector<HTMLElement>(selector)?.hidden === false)
    expect(options.map((option) => option.dataset['option'])).toEqual(['m-0', 'm-1', 'm-2', 'm-3'])
    expect(shown('.dish-allergens')).toEqual([true, true, false, false])
    expect(shown('[data-no-info]')).toEqual([false, false, true, true])
    expect(options[0]?.textContent).toContain('Lácteos (trazas)')
    expect(options[1]?.textContent).toContain('Sin alérgenos declarados')
    expect(document.querySelector('[data-options-no-info]')).toBeNull()
  })

  it.each([
    ['p-1', 0],
    ['p-3', 2],
  ])('has the place of the options of %s, also when it has none', (id, groups) => {
    open(id)
    expect(document.querySelectorAll('[data-choices]')).toHaveLength(1)
    expect(document.querySelectorAll('[data-choices] [data-group]')).toHaveLength(groups)
    expect(document.querySelectorAll('[data-group]')).toHaveLength(groups)
  })

  it('is linked from the carta, and only for a dish of the carta', () => {
    const other = { ...(dishesOf(FIXTURE)[0] as Dish), id: 'p-9', name: 'Fuera de carta' }
    const data = { ...FIXTURE, today: { ...FIXTURE.today, plato_del_dia: other } }
    const { html } = renderPage('carta', 'gl', data, ASSETS, NOW)
    expect(html).toContain('<a href="/gl/carta/p-1">Pulpo á feira</a>')
    expect(html).not.toContain('/carta/p-9')
  })
})

describe('ordering on the page of a dish', () => {
  it('adds the size and the quantity chosen, and says so', () => {
    open('p-1')
    mountIslands(document)
    expect(find('[data-added]').hidden).toBe(true)
    press('input[value="v-2"]')
    press('[data-step="1"]')
    expect(find('[data-quantity]').textContent).toBe('2')
    expect(total()).toBe('38,00 €')
    press('button[data-add]')
    press('button[data-add]')
    expect(readCart(sessionStorage)).toEqual([
      { variant_id: 'v-2', name: 'Pulpo á feira · Ración', price_cents: 1900, qty: 4 },
    ])
    expect(find('[data-added]').hidden).toBe(false)
  })

  it('keeps the quantity between 1 and 20', () => {
    open('p-1')
    mountIslands(document)
    press('[data-step="-1"]')
    expect(find('[data-quantity]').textContent).toBe('1')
    for (let times = 0; times < 25; times += 1) press('[data-step="1"]')
    expect(find('[data-quantity]').textContent).toBe('20')
    press('[data-quantity]')
    expect(find('[data-quantity]').textContent).toBe('20')
  })

  it('adds the price of the options and asks for the ones that are needed', () => {
    open('p-3')
    mountIslands(document)
    press('button[data-add]')
    expect(find('[data-choice-error]').textContent).toBe('Elige 1 en Salsa.')
    press('input[value="m-picante"]')
    press('input[value="m-queso"]')
    press('[data-step="1"]')
    expect(total()).toBe('24,00 €')
    press('button[data-add]')
    expect(readCart(sessionStorage)).toMatchObject([
      { variant_id: 'v-raxo', name: 'Raxo', price_cents: 1200, qty: 2 },
    ])
  })

  it('follows the live menu: the price by time of the size chosen, then sold out', async () => {
    const offers = [
      { price_cents: 1500, days: [1], starts_at: '11:00', ends_at: '12:00', channels: ['app'] },
    ]
    const sizes = [
      { id: 'v-1', name: 'Media', price_cents: 1100 },
      { id: 'v-2', name: 'Ración', price_cents: 1900, offers },
    ]
    const live = (isAvailable: boolean) => ({
      categories: [{ items: [{ id: 'p-1', is_available: isAvailable, variants: sizes }] }],
    })
    menu = live(true)
    open('p-1')
    mountIslands(document)
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(total()).toBe('11,00 €')
    press('input[value="v-2"]')
    expect(total()).toBe('15,00 €')
    menu = live(false)
    await act(() => vi.advanceTimersByTimeAsync(30_000))
    expect(add().disabled).toBe(true)
    expect(find('.tag-out').textContent).toBe('Agotado')
  })

  it('counts the total again when the options of the live menu change', async () => {
    const dish = dishesOf(CHOICES_FIXTURE).find((item) => item.id === 'p-3') as Dish
    const groups = (dish.modifier_groups ?? []).map((group) => ({
      ...group,
      modifiers: group.modifiers.map((option) => ({ ...option, price_delta_cents: 300 })),
    }))
    menu = CHOICES_FIXTURE.menu
    open('p-3')
    mountIslands(document)
    await act(() => vi.advanceTimersByTimeAsync(0))
    press('input[value="m-queso"]')
    expect(total()).toBe('11,50 €')
    menu = withDish('p-3', { modifier_groups: groups }).menu
    await act(() => vi.advanceTimersByTimeAsync(30_000))
    expect(total()).toBe('10,00 €')
    press('input[value="m-queso"]')
    expect(total()).toBe('13,00 €')
  })
})
