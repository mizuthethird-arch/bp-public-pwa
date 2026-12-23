import { act, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CartSummary } from './CartSummary'
import { renderPage } from './document'
import { FIXTURE } from './fixtures'
import { applyVenueStatus, mountIslands } from './islands'
import { PageBody, addressOf } from './pages'
import type { Lang, Route, SiteData } from './types'

const ASSETS = { style: '/p/site.css', script: '/p/site.js' }
const NOW = new Date('2026-12-14T10:00:00.000Z')
const EMPTY_VENUE = {
  ...FIXTURE.venue,
  address_line: null,
  postal_code: null,
  city: null,
  phone_e164: null,
  maps_url: null,
  amenities: [],
}

function body(route: Route, data: SiteData = FIXTURE, lang: Lang = 'es'): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = renderToStaticMarkup(
    <PageBody route={route} lang={lang} data={data} now={NOW} />,
  )
  return root
}

function shell(data: SiteData = FIXTURE, lang: Lang = 'es'): Document {
  return new DOMParser().parseFromString(
    renderPage('carta', lang, data, ASSETS, NOW).html,
    'text/html',
  )
}

const line = { variant_id: 'v-1', name: 'Pulpo', price_cents: 1900, qty: 1 }

afterEach(() => {
  sessionStorage.clear()
  document.body.innerHTML = ''
})

describe('the shell', () => {
  it('has one navigation inside the header, the account and the order button', () => {
    const page = shell()
    expect(page.querySelectorAll('nav.tabs')).toHaveLength(1)
    expect(page.querySelector('.ptop .tabs [aria-current]')?.textContent).toBe('Carta')
    expect(page.querySelector('.account-link')?.getAttribute('aria-label')).toBe('Cuenta')
    expect(page.querySelector('.order-cta')?.textContent).toBe('Pedir para recoger')
  })

  it('writes the address, the phone and the tax note in the footer, in each language', () => {
    const footer = shell(FIXTURE, 'gl').querySelector('footer')
    expect(footer?.textContent).toContain(addressOf(FIXTURE.venue))
    expect(footer?.textContent).toContain('Prezos con IVE incluído')
    expect(footer?.querySelector('.foot-house a')?.getAttribute('href')).toBe('/gl/carta')
    expect(shell({ ...FIXTURE, venue: EMPTY_VENUE }).querySelector('a[href^="tel:"]')).toBeNull()
  })
})

describe('the address', () => {
  it('joins what the venue has and is empty when it has nothing', () => {
    const venue = { ...EMPTY_VENUE, city: 'Lugo' }
    expect(addressOf(venue)).toBe('Lugo')
    expect(addressOf({ ...venue, address_line: 'Praza 1', postal_code: '27001' })).toBe(
      'Praza 1, 27001 Lugo',
    )
    expect(addressOf(EMPTY_VENUE)).toBe('')
  })
})

describe('the home page', () => {
  it('shows today and the next events, at most four', () => {
    const [event] = FIXTURE.agenda ?? []
    if (event === undefined) throw new Error('the fixture has no event')
    const agenda = [1, 2, 3, 4, 5].map((n) => ({ ...event, id: `e-${String(n)}` }))
    const root = body('inicio', { ...FIXTURE, agenda })
    expect(root.querySelectorAll('h1')).toHaveLength(1)
    expect(root.querySelectorAll('.evt')).toHaveLength(4)
    expect(root.querySelector('.secband a')?.getAttribute('href')).toBe('/agenda')
  })

  it('leaves out the events when there are none', () => {
    expect(body('inicio', { ...FIXTURE, agenda: [] }).textContent).not.toContain('Próximo en la')
  })

  it.each([
    [true, true, 'Abierto', 'Pedidos online activos', 'st-ok'],
    [true, false, 'Abierto', 'Ahora no hay pedidos online', 'st-ok'],
    [false, true, 'Cerrado', 'Ahora no hay pedidos online', 'st-paused'],
  ])('says if the bar is open (%s) and takes orders (%s)', (open, accepting, tag, orders, look) => {
    document.body.append(body('inicio'))
    const status = document.querySelector<HTMLElement>('[data-venue-line]')
    expect(status?.hidden).toBe(true)
    applyVenueStatus(document, {
      accepting_orders: accepting,
      paused_until: null,
      open_now: open,
      opens_at: null,
      demo_mode: true,
      closed_reason: null,
    })
    expect(status?.hidden).toBe(false)
    expect(status?.querySelector('.tag')?.textContent).toBe(tag)
    expect(status?.querySelector('.tag')?.classList).toContain(look)
    expect(status?.querySelector('b')?.textContent).toBe(orders)
    expect(document.querySelector('.banner-demo')?.textContent).toBe('CARTA DE PRUEBA')
  })
})

describe('the dish card', () => {
  it('shows the photo when there is one and a drawn plate when there is none', () => {
    const [category] = FIXTURE.menu.categories
    const dish = category?.items[0]
    if (category === undefined || dish === undefined) throw new Error('the fixture has no dish')
    const withPhoto = (photo_thumb_url: string | null) =>
      body('carta', {
        ...FIXTURE,
        menu: { categories: [{ ...category, items: [{ ...dish, photo_thumb_url }] }] },
      }).querySelector(`#cat-${category.slug} ~ .dgrid .thumb`)
    expect(withPhoto('/media/t.webp')?.querySelector('img')?.getAttribute('src')).toBe(
      '/media/t.webp',
    )
    expect(withPhoto(null)?.querySelector('svg')).not.toBeNull()
  })
})

describe('the visit page', () => {
  it('shows the questions of its language only', () => {
    expect(body('visitanos').querySelectorAll('.faq')).toHaveLength(1)
    expect(body('visitanos', FIXTURE, 'gl').textContent).toContain('Pódese reservar?')
    expect(body('visitanos', { ...FIXTURE, faqs: [] }).querySelector('#faqs')).toBeNull()
  })

  it.each(['en', 'pt'] as const)(
    'shows the Spanish questions, marked as Spanish, in %s',
    (lang) => {
      const faqs = [...body('visitanos', FIXTURE, lang).querySelectorAll('.faq')]
      expect(faqs.map((faq) => faq.getAttribute('lang'))).toEqual(['es'])
      expect(faqs[0]?.textContent).toContain('¿Se puede reservar?')
      expect(body('visitanos', FIXTURE, 'gl').querySelector('.faq')?.hasAttribute('lang')).toBe(
        false,
      )
    },
  )

  it('draws no map and no buttons without an address', () => {
    const root = body('visitanos', { ...FIXTURE, venue: EMPTY_VENUE })
    expect(root.querySelector('.mapbox, .btn, .amen')).toBeNull()
  })

  it('shows an amenity it does not know with its text or its code', () => {
    const venue = {
      ...FIXTURE.venue,
      amenities: [
        { key: 'terrace', value_text: null },
        { key: 'piano', value_text: null },
        { key: 'pets', value_text: 'Perros en la terraza' },
      ],
    }
    const cells = body('visitanos', { ...FIXTURE, venue }).querySelectorAll('.amen div')
    expect([...cells].map((cell) => cell.textContent)).toEqual([
      'Terraza',
      'piano',
      'Perros en la terraza',
    ])
    expect(cells[1]?.querySelector('svg')).not.toBeNull()
  })
})

describe('the order beside the carta', () => {
  it('is empty without lines, then follows the cart until it is removed', () => {
    const { unmount } = render(<CartSummary lang="es" href="/pedir" storage={sessionStorage} />)
    expect(screen.queryByText('Tu pedido')).toBeNull()
    sessionStorage.setItem(
      'bp-cart',
      JSON.stringify([line, { ...line, variant_id: 'v-2', qty: 2 }]),
    )
    act(() => void window.dispatchEvent(new Event('bp-cart')))
    expect(screen.getByRole('heading', { name: 'Tu pedido' })).toBeTruthy()
    expect(document.querySelector('.tot')?.textContent).toMatch(/57,00/)
    expect(screen.getByRole('link').getAttribute('href')).toBe('/pedir')
    const remove = vi.spyOn(window, 'removeEventListener')
    unmount()
    expect(remove).toHaveBeenCalledWith('bp-cart', expect.any(Function))
  })

  it.each([
    ['es', '/pedir'],
    ['gl', '/gl/pedir'],
  ])('is started in %s with the address of the order page', async (lang, href) => {
    sessionStorage.setItem('bp-cart', JSON.stringify([line]))
    document.body.innerHTML = `<div data-island="cart-summary" data-lang="${lang}"></div>`
    await act(() => {
      mountIslands(document)
    })
    expect(document.querySelector('[data-island] a')?.getAttribute('href')).toBe(href)
  })
})
