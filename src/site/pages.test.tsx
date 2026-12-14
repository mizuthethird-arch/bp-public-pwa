import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FIXTURE } from './fixtures'
import { restaurantJson } from './document'
import { PageBody, pathOf } from './pages'
import type { Dish, SiteData } from './types'

const dish = (extra: Partial<Dish> = {}): Dish => ({
  ...(FIXTURE.menu.categories[0]?.items[0] as Dish),
  ...extra,
})
const html = (
  route: 'inicio' | 'carta' | 'hoy' | 'visitanos',
  data: SiteData,
  lang: 'es' | 'gl' = 'es',
) => renderToStaticMarkup(<PageBody route={route} lang={lang} data={data} />)

describe('paths', () => {
  it('puts Spanish at the root and Galician under /gl', () => {
    expect(pathOf('inicio', 'es')).toBe('/')
    expect(pathOf('carta', 'es')).toBe('/carta')
    expect(pathOf('inicio', 'gl')).toBe('/gl/')
    expect(pathOf('visitanos', 'gl')).toBe('/gl/visitanos')
  })
})

describe('the carta', () => {
  it('shows Agotado on a sold-out dish, in each language', () => {
    const data = {
      ...FIXTURE,
      menu: {
        categories: [
          { slug: 'raciones', name: 'Raciones', items: [dish({ is_available: false })] },
        ],
      },
    }
    expect(html('carta', data)).toContain('is-sold-out')
    expect(html('carta', data)).toContain('Agotado')
    expect(html('carta', data, 'gl')).toContain('Esgotado')
  })

  it('writes every allergen with its name, traces included, or says there are none', () => {
    const traces = dish({
      allergens: [
        { code: 'gluten', name: 'Gluten', may_contain: true },
        { code: 'milk', name: 'Lácteos', may_contain: false },
      ],
    })
    const none = dish({ id: 'p-2', allergens: [], description: null })
    const data = {
      ...FIXTURE,
      menu: { categories: [{ slug: 'raciones', name: 'Raciones', items: [traces, none] }] },
    }
    const page = html('carta', data)
    expect(page).toContain('Gluten (trazas)</span><span class="allergen">')
    expect(page).toContain('Lácteos</span>')
    expect(page).toContain('Sin alérgenos declarados')
  })

  it('says so when the menu is empty', () => {
    expect(
      html('carta', { ...FIXTURE, menu: { categories: [{ slug: 'x', name: 'X', items: [] }] } }),
    ).toContain('La carta no está disponible')
  })
})

describe('Inicio and Hoy', () => {
  it('shows the dish of the day on Inicio when there is one', () => {
    expect(
      html('inicio', { ...FIXTURE, today: { ...FIXTURE.today, plato_del_dia: dish() } }),
    ).toContain('Pulpo á feira')
    expect(html('inicio', FIXTURE)).not.toContain('Hoy en la barra')
  })

  it('lists the dish of the day, the season and the house, or says there is nothing', () => {
    const today = {
      date: '2026-12-09',
      plato_del_dia: dish(),
      temporada: [dish({ id: 'p-3', name: 'Castañas' })],
      de_la_casa: [dish({ id: 'p-4', name: 'Tortilla' })],
    }
    const page = html('hoy', { ...FIXTURE, today })
    expect(page).toContain('Plato del día')
    expect(page).toContain('De temporada')
    expect(page).toContain('Castañas')
    expect(page).toContain('Tortilla')
    expect(html('hoy', FIXTURE)).toContain('Hoy no hay platos destacados')
  })
})

describe('Visítanos', () => {
  it('shows the address, the phone, the amenities and the map link', () => {
    const page = html('visitanos', FIXTURE)
    expect(page).toContain('Praza Maior 1, 27001 Lugo')
    expect(page).toContain('tel:+34982000000')
    expect(page).toContain('Wifi gratis')
    expect(page).toContain('https://maps.example/praza')
  })

  it('says the address is coming when the venue has none, and shows an unknown amenity as it is', () => {
    const venue = {
      ...FIXTURE.venue,
      address_line: null,
      postal_code: null,
      city: null,
      phone_e164: null,
      maps_url: null,
      amenities: ['jukebox'],
    }
    const page = html('visitanos', { ...FIXTURE, venue })
    expect(page).toContain('Pronto')
    expect(page).toContain('jukebox')
    expect(page).not.toContain('tel:')
  })
})

describe('the Restaurant JSON-LD', () => {
  it('leaves the address parts the venue does not have out of the address', () => {
    const venue = { ...FIXTURE.venue, address_line: null, postal_code: null, city: null }
    expect(JSON.parse(restaurantJson({ ...FIXTURE, venue }, 'gl')).address).toEqual({
      '@type': 'PostalAddress',
      addressCountry: 'ES',
    })
  })

  it('leaves out the phone and the position the venue does not have, and cannot close its script tag', () => {
    const venue = { ...FIXTURE.venue, name: '</script>Bar', phone_e164: null, lat: null, lng: null }
    const json = restaurantJson({ ...FIXTURE, venue }, 'es')
    expect(json).not.toContain('telephone')
    expect(json).not.toContain('geo')
    expect(json).not.toContain('</script>')
    expect(JSON.parse(json).name).toBe('</script>Bar')
  })
})

describe('T154 the carta', () => {
  const carta = html('carta', FIXTURE)
  const cartaGl = html('carta', FIXTURE, 'gl')

  it('shows every allergen as an icon with its name in full', () => {
    expect(carta).toMatch(
      /<span class="allergen"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>Moluscos<\/span>/,
    )
    expect(carta).toMatch(/<span class="allergen">.*Sulfitos<\/span>/)
    expect(cartaGl).toContain('Alérxenos')
  })

  it('has sticky category tabs that point at the categories, and a search box', () => {
    expect(carta).toContain('<nav class="cat-tabs" aria-label="Categorías">')
    expect(carta).toContain('<a href="#cat-raciones">Raciones</a>')
    expect(carta).toContain('type="search"')
    expect(carta).toContain('data-island="search"')
    expect(carta).toContain('Buscar en la carta')
    expect(cartaGl).toContain('Buscar na carta')
  })

  it('opens the sheet of a dish with its sizes, its pairings and a photo that has a srcset', () => {
    expect(carta).toContain('<details class="sheet"')
    expect(carta).toContain('Media 11,00 €')
    expect(carta).toContain('Va bien con')
    expect(carta).toContain('Albariño, copa')
    expect(carta).toContain(
      'srcSet="https://bp.localhost/media/p-2/thumb.webp 480w, https://bp.localhost/media/p-2/large.webp 1200w"',
    )
    expect(carta).toContain('loading="lazy"')
  })

  it('has an add button for each size and none can be pressed for a dish that is sold out', () => {
    expect(carta.match(/<button type="button" data-add=/g)).toHaveLength(3)
    expect(carta).toMatch(/<button type="button" data-add="v-3"[^>]*disabled/)
    expect(carta).not.toMatch(/<button type="button" data-add="v-1"[^>]*disabled/)
  })

  it('holds a place for the status banners of the venue and the live search', () => {
    expect(carta).toContain('data-island="venue-status"')
    expect(carta).toContain('data-demo="CARTA DE PRUEBA"')
    expect(carta).toContain('data-closed="Cerrado · abrimos a las {time}"')
    expect(carta).toContain('data-paused="Pedidos en pausa hasta {time}"')
    expect(cartaGl).toContain('data-paused="Pedidos en pausa ata as {time}"')
  })

  it('shows Hoy en la barra above the categories when today has dishes', () => {
    const today = { date: '2026-12-14', plato_del_dia: dish(), temporada: [], de_la_casa: [] }
    const page = html('carta', { ...FIXTURE, today })
    expect(page.indexOf('Hoy en la barra')).toBeGreaterThan(-1)
    expect(page.indexOf('Hoy en la barra')).toBeLessThan(page.indexOf('id="cat-raciones"'))
    expect(carta).not.toContain('Hoy en la barra')
  })
})
