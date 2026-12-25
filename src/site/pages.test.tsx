import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CHOICES_FIXTURE, FIXTURE } from './fixtures'
import { restaurantJson } from './document'
import { PageBody, pathOf } from './pages'
import { ACCOUNT_TEXTS } from '../account/texts'
import { TEXTS } from './texts'
import { ALLERGENS, PROFILE_CODES } from './allergen-filter'
import { LANGS } from './lang'
import { dateTile } from '../content/dates'
import type { Dish, Lang, SiteData } from './types'

const dish = (extra: Partial<Dish> = {}): Dish => ({
  ...(FIXTURE.menu.categories[0]?.items[0] as Dish),
  ...extra,
})
const html = (route: 'inicio' | 'carta' | 'hoy' | 'visitanos', data: SiteData, lang: Lang = 'es') =>
  renderToStaticMarkup(<PageBody route={route} lang={lang} data={data} />)

describe('paths', () => {
  it('puts Spanish at the root and the other languages under their prefix', () => {
    expect(pathOf('inicio', 'es')).toBe('/')
    expect(pathOf('carta', 'es')).toBe('/carta')
    expect(pathOf('inicio', 'gl')).toBe('/gl/')
    expect(pathOf('visitanos', 'gl')).toBe('/gl/visitanos')
    expect(pathOf('inicio', 'en')).toBe('/en/')
    expect(pathOf('carta', 'pt')).toBe('/pt/carta')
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
        { code: 'leche', name: 'Lácteos', may_contain: false },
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

  it.each(LANGS)('links to the menu after the empty text of Hoy, in %s', (lang) => {
    const root = document.createElement('div')
    root.innerHTML = html('hoy', FIXTURE, lang)
    const link = root.querySelector(`a.btn[href="${pathOf('carta', lang)}"]`)
    expect(link?.textContent).toBe(TEXTS[lang].inicio.cartaButton)
    expect(link?.previousElementSibling?.textContent).toBe(TEXTS[lang].hoy.empty)
  })

  it('has no link to the menu on Hoy when there is a dish', () => {
    const today = { ...FIXTURE.today, plato_del_dia: dish() }
    expect(html('hoy', { ...FIXTURE, today })).not.toContain('href="/carta"')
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
      amenities: [{ key: 'jukebox', value_text: null }],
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
    expect(carta).toContain('<a href="#cat-raciones">Raciones<small>')
    expect(carta).toContain('type="search"')
    expect(carta).toContain('data-island="search"')
    expect(carta).toContain('Buscar en la carta')
    expect(cartaGl).toContain('Buscar na carta')
  })

  it('opens the sheet of a dish with its sizes, its pairings and a photo that has a srcset', () => {
    expect(carta).toContain('<details class="sheet"')
    expect(carta).toContain('<li>Media <span data-price-of="v-1">11,00 €</span></li>')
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

describe('the choices of a dish', () => {
  const page = (data: SiteData, lang: Lang = 'es') => {
    const box = document.createElement('div')
    box.innerHTML = html('carta', data, lang)
    return box
  }
  const all = <T extends Element>(root: ParentNode, selector: string) => [
    ...root.querySelectorAll<T>(selector),
  ]
  const raxoCards = (root: ParentNode) => all<HTMLElement>(root, '[data-dish="p-3"]')

  it('writes each group with its rule and one input for each option', () => {
    const [card] = raxoCards(page(CHOICES_FIXTURE))
    const groups = all<HTMLElement>(card as HTMLElement, 'fieldset[data-group]')
    expect(groups.map((group) => group.querySelector('legend')?.textContent)).toEqual([
      'Salsa · obligatorio',
      'Extras · opcional',
    ])
    expect(groups.map(({ dataset }) => [dataset['label'], dataset['min'], dataset['max']])).toEqual(
      [
        ['Salsa', '1', '1'],
        ['Extras', '0', '2'],
      ],
    )
    const inputs = groups.map((group) => all<HTMLInputElement>(group, 'input'))
    expect(inputs.map((group) => group.map((input) => input.type))).toEqual([
      ['radio', 'radio'],
      ['checkbox', 'checkbox', 'checkbox'],
    ])
    const picante = inputs[0]?.[1] as HTMLInputElement
    expect(picante.value).toBe('m-picante')
    expect(picante.dataset['name']).toBe('Picante')
    expect(picante.dataset['price']).toBe('50')
    expect(groups[0]?.textContent).toContain('sin coste')
    expect(groups[1]?.textContent).toContain('+1,50 €')
  })

  it('keeps the choices of the same dish apart when it is twice on the page', () => {
    const names = raxoCards(page(CHOICES_FIXTURE)).map(
      (card) => card.querySelector<HTMLInputElement>('input[type="radio"]')?.name,
    )
    expect(names).toHaveLength(2)
    expect(names[0]).toBeTruthy()
    expect(names[0]).not.toBe(names[1])
  })

  it('joins the radios of one group and keeps two groups of a card apart', () => {
    const card = page(CHOICES_FIXTURE).querySelector('[data-bundle]') as HTMLElement
    const [first, second] = all(card, 'fieldset[data-group]').map((group) =>
      all<HTMLInputElement>(group, 'input').map((input) => input.name),
    )
    expect(new Set(first).size).toBe(1)
    expect(first?.[0]).not.toBe(second?.[0])
  })

  it('shows neither choices nor combos of a service that does not know them', () => {
    const old = page(FIXTURE)
    expect(old.querySelector('[data-group]')).toBeNull()
    expect(old.querySelector('[data-bundle]')).toBeNull()
  })

  it.each([
    ['without the key', FIXTURE.menu, true, '0'],
    ['with none', { ...FIXTURE.menu, bundles: [] }, true, '0'],
    ['with one', CHOICES_FIXTURE.menu, false, '1'],
  ])('keeps the section and the tab of the combos in a menu %s', (_, menu, isHidden, count) => {
    const root = page({ ...FIXTURE, menu })
    const section = root.querySelector('section[data-bundles]') as HTMLElement
    const tab = root.querySelector('.cat-tabs a[href="#carta-menus"]') as HTMLElement
    expect(section.getAttribute('aria-labelledby')).toBe('carta-menus')
    expect(section.hasAttribute('data-category')).toBe(true)
    expect(section.querySelector('h2')?.id).toBe('carta-menus')
    expect(section.querySelectorAll('.dgrid [data-bundle]')).toHaveLength(Number(count))
    expect(section.hidden).toBe(isHidden)
    expect(tab.hidden).toBe(isHidden)
    expect(tab.querySelector('small')?.textContent).toBe(count)
  })

  it('keeps the options of every dish card in one place, also when there are none', () => {
    const cards = all(page(CHOICES_FIXTURE), '[data-dish]:not([data-bundle])')
    const places = cards.map((card) => all(card, '[data-choices]').length)
    const groups = cards.map((card) => all(card, '[data-choices] [data-group]').length)
    expect(places).toEqual([1, 1, 1, 1])
    expect(groups).toEqual([2, 0, 0, 2])
  })

  it('writes names with HTML as text', () => {
    const name = '<img src=x onerror=alert(1)>'
    const group = {
      id: 'g',
      name,
      min_choices: 0,
      max_choices: 1,
      modifiers: [{ id: 'm', name, price_delta_cents: 0 }],
    }
    const items = [dish({ modifier_groups: [group] })]
    const root = page({
      ...FIXTURE,
      menu: { categories: [{ slug: 'x', name: 'X', items }] },
    })
    expect(root.querySelector('legend')?.textContent).toContain(name)
    expect(root.querySelector('fieldset img')).toBeNull()
  })

  it('lists the combos after today and before the categories, with a tab', () => {
    const root = page(CHOICES_FIXTURE)
    const heading = all(root, 'h2').find((title) => title.textContent === 'Menús y combos')
    expect(heading).toBeDefined()
    const titles = all(root, 'h2').map((title) => title.textContent)
    expect(titles.indexOf('Hoy en la barra')).toBeLessThan(titles.indexOf('Menús y combos'))
    expect(titles.indexOf('Menús y combos')).toBeLessThan(titles.indexOf('Raciones'))
    const tab = all(root, '.cat-tabs a').find((link) =>
      link.textContent.startsWith('Menús y combos'),
    )
    expect(root.querySelector(tab?.getAttribute('href') as string)).not.toBeNull()
  })

  it('shows a combo with its price, hours, courses and the allergens of each option', () => {
    const card = page(CHOICES_FIXTURE).querySelector('[data-bundle]') as HTMLElement
    expect(card.tagName).toBe('ARTICLE')
    expect(card.dataset['dish']).toBe('b-1')
    for (const text of [
      'Menú del día',
      'Con pan y café.',
      '13,50 €',
      'Lun–Vie · 13:00–16:00',
      '+3,00 €',
      'Apio',
    ]) {
      expect(card.textContent).toContain(text)
    }
    expect(all<HTMLElement>(card, '[data-group]').map((group) => group.dataset['label'])).toEqual([
      'Primero',
      'Segundo',
    ])
    expect(card.querySelector<HTMLInputElement>('[value="o-pulpo"]')?.disabled).toBe(true)
    expect(card.querySelector<HTMLInputElement>('[value="o-caldo"]')?.disabled).toBe(false)
    const buttons = all<HTMLButtonElement>(card, 'button[data-add]')
    expect(buttons.map((button) => button.dataset['add'])).toEqual(['b-1'])
    expect(buttons[0]?.dataset['price']).toBe('1350')
  })

  it.each([
    ['es', [1, 2, 3, 4, 5], 'Lun–Vie'],
    ['gl', [1, 2, 3, 4, 5], 'Lun–Ven'],
    ['es', [1, 2, 3, 4, 5, 6, 7], 'Todos los días'],
    ['gl', [1, 2, 3, 4, 5, 6, 7], 'Todos os días'],
    ['es', [7, 6], 'Sáb–Dom'],
    ['es', [3, 1], 'Lun, Mié'],
    ['gl', [4], 'Xov'],
  ] as const)('writes the days in %s for %j', (lang, days, text) => {
    const { menu } = CHOICES_FIXTURE
    const bundles = menu.bundles?.map((bundle) => ({ ...bundle, days: [...days] }))
    const root = page({ ...CHOICES_FIXTURE, menu: { ...menu, bundles } }, lang)
    expect(root.querySelector('[data-bundle]')?.textContent).toContain(`${text} · 13:00–16:00`)
  })

  it.each([
    ['es', '2026-12-24', '2026-12-31', 'Del 24 dic al 31 dic'],
    ['es', '2026-12-24', null, 'Desde el 24 dic'],
    ['es', null, '2026-12-31', 'Hasta el 31 dic'],
    ['es', '2026-12-24', '2026-12-24', 'Del 24 dic al 24 dic'],
    ['gl', '2026-12-24', '2026-12-31', 'Do 24 {dic} ao 31 {dic}'],
    ['gl', '2026-12-24', null, 'Desde o 24 {dic}'],
    ['gl', null, '2026-12-31', 'Ata o 31 {dic}'],
    ['en', '2026-12-24', '2026-12-31', 'From 24 Dec to 31 Dec'],
    ['en', '2026-12-24', null, 'From 24 Dec'],
    ['en', null, '2026-12-31', 'Until 31 Dec'],
    ['pt', '2026-12-24', '2026-12-31', 'De 24 dez a 31 dez'],
    ['pt', '2026-12-24', null, 'A partir de 24 dez'],
    ['pt', null, '2026-12-31', 'Até 31 dez'],
  ] as const)(
    'writes the dates of a combo in %s, from %s to %s',
    (lang, starts_on, ends_on, text) => {
      const { menu } = CHOICES_FIXTURE
      const bundles = menu.bundles?.map((bundle) => ({ ...bundle, starts_on, ends_on }))
      const root = page({ ...CHOICES_FIXTURE, menu: { ...menu, bundles } }, lang)
      const when = all(root, '[data-bundle] .muted').find((line) =>
        line.textContent.includes('13:00–16:00'),
      )
      const dates = text.replaceAll('{dic}', dateTile('2026-12-24', lang).month)
      expect(when?.textContent.endsWith(`13:00–16:00 · ${dates}`)).toBe(true)
    },
  )

  it.each([
    ['null dates', { starts_on: null, ends_on: null }],
    ['no dates, as in an older menu', {}],
  ])('writes only the days and hours of a combo with %s', (_name, dates) => {
    const { menu } = CHOICES_FIXTURE
    const bundles = menu.bundles?.map((bundle) => ({ ...bundle, ...dates }))
    const root = page({ ...CHOICES_FIXTURE, menu: { ...menu, bundles } })
    const lines = all(root, '[data-bundle] .muted').map((line) => line.textContent)
    expect(lines).toContain('Lun–Vie · 13:00–16:00')
  })

  it('shows a combo as sold out when a course has nothing left', () => {
    const { menu } = CHOICES_FIXTURE
    const bundles = menu.bundles?.map((bundle) => ({
      ...bundle,
      description: null,
      courses: bundle.courses.map((course) => ({
        ...course,
        options: course.options.map((option) => ({ ...option, is_available: false })),
      })),
    }))
    const card = page({ ...CHOICES_FIXTURE, menu: { ...menu, bundles } }).querySelector(
      '[data-bundle]',
    ) as HTMLElement
    expect(card.classList.contains('is-sold-out')).toBe(true)
    expect(card.textContent).toContain('Agotado')
    expect(card.querySelector<HTMLButtonElement>('button[data-add]')?.disabled).toBe(true)
  })
})

describe('the allergens of a card', () => {
  const NONE = 'Sin alérgenos declarados'
  const gluten = { code: 'gluten', name: 'Gluten', may_contain: false }
  const milk = { code: 'leche', name: 'Lácteos', may_contain: true }

  function cardOf(extra: Partial<Dish>, lang: Lang = 'es'): HTMLElement {
    const items = [dish({ id: 'p-9', ...extra })]
    const box = document.createElement('div')
    const menu = { categories: [{ slug: 'x', name: 'X', items }] }
    box.innerHTML = html('carta', { ...FIXTURE, menu }, lang)
    return box.querySelector('[data-dish="p-9"]') as HTMLElement
  }
  const isHidden = (card: Element, selector: string) =>
    (card.querySelector(selector) as HTMLElement).hidden

  it('keeps what a dish contains apart from its traces', () => {
    const card = cardOf({ allergens: [gluten, { ...gluten, code: 'huevo' }, milk] })
    expect(card.dataset['allergens']).toBe('gluten huevo')
    expect(card.dataset['traces']).toBe('leche')
    expect(isHidden(card, '[data-no-info]')).toBe(true)
  })

  it('starts with the traces note hidden and its text ready', () => {
    const note = cardOf({ allergens: [milk] }).querySelector('[data-traces-note]') as HTMLElement
    expect(note.hidden).toBe(true)
    expect(note.dataset['template']).toContain('{names}')
  })

  it.each([false, undefined])('warns when allergens_confirmed is %s', (confirmed) => {
    const card = cardOf({ allergens: [], allergens_confirmed: confirmed as boolean })
    expect(isHidden(card, '[data-no-info]')).toBe(false)
    expect(card.querySelector('[data-no-info]')?.textContent).toMatch(/sin información/i)
    expect(card.textContent).not.toContain(NONE)
  })

  it('still names the known allergens of an unconfirmed dish', () => {
    const card = cardOf({ allergens: [gluten], allergens_confirmed: false })
    expect(card.dataset['allergens']).toBe('gluten')
    expect(card.textContent).toContain('Gluten')
    expect(isHidden(card, '[data-no-info]')).toBe(false)
  })

  /** The card of a dish with one option for each of these. */
  function optionsOf(options: object[], lang: Lang = 'es'): HTMLElement[] {
    const modifiers = options.map((option, index) => ({
      id: `m-${index}`,
      name: `Salsa ${index}`,
      price_delta_cents: 0,
      ...option,
    }))
    const group = { id: 'g', name: 'Salsa', min_choices: 0, max_choices: 1, modifiers }
    const card = cardOf({ modifier_groups: [group] }, lang)
    return [...card.querySelectorAll<HTMLElement>('[data-option]')]
  }

  it('shows the allergens of each option of a dish, none, or that there is no information', () => {
    const options = optionsOf([
      { allergens: [gluten, milk], allergens_confirmed: true },
      { allergens: [], allergens_confirmed: true },
      { allergens: [], allergens_confirmed: false },
      {},
    ])
    expect(options.map((option) => option.dataset['option'])).toEqual(['m-0', 'm-1', 'm-2', 'm-3'])
    expect(options.map((option) => option.dataset['allergens'])).toEqual(['gluten', '', '', ''])
    expect(options.map((option) => option.dataset['traces'])).toEqual(['leche', '', '', ''])
    expect(options[0]?.textContent).toContain('Lácteos (trazas)')
    expect(options[1]?.textContent).toContain(NONE)
    expect(options.map((option) => isHidden(option, '.dish-allergens'))).toEqual([
      false,
      false,
      true,
      true,
    ])
    expect(options.map((option) => isHidden(option, '[data-no-info]'))).toEqual([
      true,
      true,
      false,
      false,
    ])
  })

  it.each(LANGS)('has no general note about the options any more, in %s', (lang) => {
    const page = html('carta', CHOICES_FIXTURE, lang)
    expect(page).not.toContain('data-options-no-info')
    expect(TEXTS[lang].carta).not.toHaveProperty('optionsNoInfo')
  })

  it('marks each option of a combo in the same way', () => {
    const { menu } = CHOICES_FIXTURE
    const bundles = menu.bundles?.map((bundle) => ({
      ...bundle,
      courses: bundle.courses.map((course) => ({
        ...course,
        options: course.options.map((option) => ({
          ...option,
          allergens: [gluten, milk],
          allergens_confirmed: option.id !== 'o-raxo',
        })),
      })),
    }))
    const box = document.createElement('div')
    box.innerHTML = html('carta', { ...CHOICES_FIXTURE, menu: { ...menu, bundles } })
    const options = [...box.querySelectorAll<HTMLElement>('[data-bundle] [data-option]')]
    expect(options.map((option) => option.dataset['option'])).toEqual([
      'o-caldo',
      'o-pulpo',
      'o-raxo',
    ])
    for (const option of options) {
      expect(option.dataset['allergens']).toBe('gluten')
      expect(option.dataset['traces']).toBe('leche')
      expect(option.querySelector('input')?.value).toBe(option.dataset['option'])
      expect(isHidden(option, '[data-traces-note]')).toBe(true)
    }
    expect(options.map((option) => isHidden(option, '[data-no-info]'))).toEqual([true, true, false])
  })

  it.each([
    ['es', 'trazas'],
    ['gl', 'trazas'],
    ['en', 'traces'],
    ['pt', 'vestígios'],
  ] as const)('writes the traces in %s as %s', (lang, word) => {
    expect(cardOf({ allergens: [milk] }, lang).textContent).toContain(`Lácteos (${word})`)
  })

  it.each(LANGS)('shows the names of the 14 allergens in %s', (lang) => {
    const names: Record<string, string> = ACCOUNT_TEXTS[lang].allergenNames
    const allergens = ALLERGENS.map((code) => ({
      code,
      name: names[PROFILE_CODES[code]] as string,
      may_contain: false,
    }))
    const card = cardOf({ allergens }, lang)
    expect(card.querySelectorAll('.allergen')).toHaveLength(14)
    for (const { name } of allergens) {
      expect(name).toBeTruthy()
      expect(card.textContent).toContain(name)
    }
  })

  it('writes names and codes with HTML as text', () => {
    const evil = '"><img src=x onerror=alert(1)>'
    const card = cardOf({ allergens: [{ code: evil, name: evil, may_contain: false }] })
    expect(card.querySelector('.dish-allergens img')).toBeNull()
    expect(card.textContent).toContain(evil)
    expect(card.dataset['allergens']).toContain('onerror')
  })
})

describe('the place of the allergen filter', () => {
  const ISLAND = 'data-island="allergen-filter"'
  const today = { ...FIXTURE.today, plato_del_dia: dish() }

  it.each(LANGS)('is on the carta and on Hoy, in %s', (lang) => {
    for (const route of ['carta', 'hoy'] as const) {
      const box = document.createElement('div')
      box.innerHTML = html(route, FIXTURE, lang)
      const island = box.querySelector<HTMLElement>(`[${ISLAND}]`)
      expect(island?.dataset['lang']).toBe(lang)
    }
  })

  it('is on Inicio only with a dish of the day', () => {
    expect(html('inicio', { ...FIXTURE, today })).toContain(ISLAND)
    expect(html('inicio', FIXTURE)).not.toContain(ISLAND)
    expect(html('visitanos', FIXTURE)).not.toContain(ISLAND)
  })
})

describe('Historia', () => {
  it.each([
    ['es', 'El camarero es la casa.', '/visitanos'],
    ['gl', 'O camareiro é a casa.', '/gl/visitanos'],
    ['en', 'The waiter is the house.', '/en/visitanos'],
    ['pt', 'O empregado é a casa.', '/pt/visitanos'],
  ] as const)('ends with the quote, the values and the way to visit in %s', (lang, quote, href) => {
    const root = document.createElement('div')
    root.innerHTML = renderToStaticMarkup(<PageBody route="historia" lang={lang} data={FIXTURE} />)
    expect(root.querySelector('blockquote')?.textContent).toContain(quote)
    expect(root.querySelectorAll('.house .card-flat')).toHaveLength(3)
    expect(root.querySelector('.house a')?.getAttribute('href')).toBe(href)
  })
})
