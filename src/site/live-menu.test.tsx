import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DishPage } from './DishPage'
import { CHOICES_FIXTURE, FIXTURE } from './fixtures'
import { createLiveMenu } from './live-menu'
import { dishesOf, PageBody } from './pages'
import type { Bundle, Dish, Lang, Menu, ModifierGroup, SiteData } from './types'

const HTML = '<img src=x onerror=alert(1)>'
const { menu } = CHOICES_FIXTURE
const lunch = menu.bundles?.[0] as Bundle
const raxo = dishesOf(CHOICES_FIXTURE).find((dish) => dish.id === 'p-3') as Dish
const [sauce, extras] = raxo.modifier_groups as [ModifierGroup, ModifierGroup]

const combo = (id: string, change: Partial<Bundle> = {}): Bundle => ({
  ...lunch,
  id,
  name: `Combo ${id}`,
  ...change,
})
const withBundles = (...bundles: Bundle[]): Menu => ({ ...menu, bundles })
const withDish = (id: string, change: Partial<Dish>): Menu => ({
  ...menu,
  categories: menu.categories.map((category) => ({
    ...category,
    items: category.items.map((dish) => (dish.id === id ? { ...dish, ...change } : dish)),
  })),
})
const withOption = (change: object): Bundle['courses'] =>
  lunch.courses.map((course) => ({
    ...course,
    options: course.options.map((option) =>
      option.id === 'o-caldo' ? { ...option, ...change } : option,
    ),
  }))
const withoutKey = (): Menu => ({ categories: menu.categories })

function openCarta(data: SiteData = CHOICES_FIXTURE, lang: Lang = 'es') {
  document.body.innerHTML = renderToStaticMarkup(<PageBody route="carta" lang={lang} data={data} />)
  return createLiveMenu(document, lang)
}

function openDish(id: string) {
  const dish = dishesOf(CHOICES_FIXTURE).find((item) => item.id === id) as Dish
  document.body.innerHTML = renderToStaticMarkup(
    <DishPage dish={dish} lang="es" data={CHOICES_FIXTURE} />,
  )
  return createLiveMenu(document, 'es')
}

const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)]
const find = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T
const cardOf = (id: string) => find(`[data-dish="${id}"]`)
const section = () => find('[data-bundles]')
const tab = () => find('a[href="#carta-menus"]')
const count = () => tab().querySelector('small')?.textContent
const comboIds = () =>
  all('[data-bundles] .dgrid [data-bundle]').map((card) => card.dataset['dish'])
const groupsOf = (id: string) =>
  all(`[data-dish="${id}"]`).map((card) =>
    [...card.querySelectorAll<HTMLElement>('[data-choices] [data-group]')].map(
      (group) => group.dataset['label'],
    ),
  )
const nodes = () => all('[data-bundle], [data-bundle] *, [data-choices] *')
const input = (id: string) => find<HTMLInputElement>(`input[value="${id}"]`)

function tick(...ids: string[]): void {
  for (const id of ids) input(id).checked = true
}

beforeEach(() => {
  document.body.innerHTML = ''
})
afterEach(() => {
  document.body.innerHTML = ''
})

describe('the combos of the live menu', () => {
  it('shows a new combo as the page draws it', () => {
    const update = openCarta()
    update(withBundles(lunch, combo('b-2', { price_cents: 990 })))
    expect(comboIds()).toEqual(['b-1', 'b-2'])
    const card = cardOf('b-2')
    expect(card.querySelector('h3')?.textContent).toBe('Combo b-2')
    expect(card.textContent).toContain('9,90 €')
    expect(card.textContent).toContain('Lun–Vie · 13:00–16:00')
    expect(card.querySelectorAll('[data-group]')).toHaveLength(2)
    expect(card.querySelector<HTMLElement>('[data-add]')?.dataset['price']).toBe('990')
    expect(count()).toBe('2')
  })

  it.each<[string, Partial<Bundle>, string]>([
    ['name', { name: 'Menú de la casa' }, 'Menú de la casa'],
    ['description', { description: 'Con postre.' }, 'Con postre.'],
    ['price', { price_cents: 1500 }, '15,00 €'],
    ['days', { days: [6, 7] }, 'Sáb–Dom · 13:00–16:00'],
    ['start', { starts_at: '12:30' }, '12:30–16:00'],
    ['end', { ends_at: '17:00' }, '13:00–17:00'],
    ['last day', { ends_on: '2026-12-31' }, 'Hasta el 31 dic'],
    ['name of an option', { courses: withOption({ name: 'Sopa' }) }, 'Sopa'],
    ['price of an option', { courses: withOption({ price_delta_cents: 120 }) }, '+1,20 €'],
    ['courses', { courses: [...lunch.courses, { name: 'Postre', options: [] }] }, 'Postre'],
  ])('draws a combo again when its %s changes', (_, change, text) => {
    const update = openCarta()
    update(menu)
    expect(cardOf('b-1').textContent).not.toContain(text)
    update(withBundles({ ...lunch, ...change }))
    expect(cardOf('b-1').textContent).toContain(text)
    expect(comboIds()).toEqual(['b-1'])
  })

  it('draws a ticked combo of the page again when the first live menu changes it', () => {
    const update = openCarta()
    tick('o-caldo')
    update(withBundles({ ...lunch, price_cents: 1500 }))
    expect(cardOf('b-1').textContent).toContain('15,00 €')
    expect(find('[data-add="b-1"]').dataset['price']).toBe('1500')
  })

  it('takes out an option and a description that are gone', () => {
    const update = openCarta()
    const courses = lunch.courses.map((course) => ({
      ...course,
      options: course.options.filter((option) => option.id !== 'o-pulpo'),
    }))
    update(withBundles({ ...lunch, description: null, courses }))
    expect(input('o-pulpo')).toBeNull()
    expect(input('o-caldo')).not.toBeNull()
    expect(cardOf('b-1').textContent).not.toContain('Con pan y café.')
  })

  it('takes out a combo that is gone and follows the order of the menu', () => {
    const update = openCarta()
    const [second, third] = [combo('b-2'), combo('b-3')]
    update(withBundles(lunch, second, third))
    update(withBundles(third, lunch, second))
    expect(comboIds()).toEqual(['b-3', 'b-1', 'b-2'])
    update(withBundles(second, third))
    expect(comboIds()).toEqual(['b-2', 'b-3'])
    expect(count()).toBe('2')
  })

  it('hides the section and the tab without combos, and shows them again', () => {
    const update = openCarta()
    update(withBundles())
    expect(comboIds()).toEqual([])
    expect([section().hidden, tab().hidden]).toEqual([true, true])
    update(withBundles(combo('b-2')))
    expect(comboIds()).toEqual(['b-2'])
    expect([section().hidden, tab().hidden]).toEqual([false, false])
    expect(count()).toBe('1')
  })

  it('shows the section and the tab of a page that had no combos', () => {
    const update = openCarta(FIXTURE)
    expect([section().hidden, tab().hidden]).toEqual([true, true])
    update(withBundles(lunch))
    expect([section().hidden, tab().hidden]).toEqual([false, false])
    expect(comboIds()).toEqual(['b-1'])
  })

  it('changes nothing with a menu without the key of the combos', () => {
    const update = openCarta()
    update(withoutKey())
    expect(comboIds()).toEqual(['b-1'])
    update(withBundles(lunch, combo('b-2')))
    const before = all('[data-bundle], [data-bundle] *')
    update(withoutKey())
    expect(all('[data-bundle], [data-bundle] *')).toEqual(before)
    expect(count()).toBe('2')
    expect([section().hidden, tab().hidden]).toEqual([false, false])
  })

  it('writes a new combo in the language of the page', () => {
    const update = openCarta(FIXTURE, 'gl')
    update(withBundles(lunch))
    expect(cardOf('b-1').textContent).toContain('Lun–Ven · 13:00–16:00')
  })
})

describe('the options of the dishes of the live menu', () => {
  it('adds the groups of a dish that had none', () => {
    const update = openCarta()
    update(withDish('p-1', { modifier_groups: [sauce] }))
    expect(groupsOf('p-1')).toEqual([['Salsa']])
    expect(groupsOf('p-2')).toEqual([[]])
  })

  it.each<[string, ModifierGroup[], string[]]>([
    [
      'a new group',
      [sauce, extras, { ...sauce, id: 'g-pan', name: 'Pan' }],
      ['Salsa', 'Extras', 'Pan'],
    ],
    ['a new name', [{ ...sauce, name: 'Mojo' }, extras], ['Mojo', 'Extras']],
    ['another order', [extras, sauce], ['Extras', 'Salsa']],
    ['a group less', [extras], ['Extras']],
    ['no groups', [], []],
  ])('draws %s in both places of a dish shown twice', (_, groups, labels) => {
    const update = openCarta()
    update(menu)
    update(withDish('p-3', { modifier_groups: groups }))
    expect(groupsOf('p-3')).toEqual([labels, labels])
  })

  it('draws the new rule, name and price of the options', () => {
    const update = openCarta()
    const cheese = { id: 'm-queso', name: 'Queso curado', price_delta_cents: 250 }
    update(
      withDish('p-3', {
        modifier_groups: [{ ...extras, min_choices: 1, max_choices: 3, modifiers: [cheese] }],
      }),
    )
    const group = find('[data-dish="p-3"] [data-group]')
    expect([group.dataset['min'], group.dataset['max']]).toEqual(['1', '3'])
    expect(group.textContent).toContain('Queso curado')
    expect(group.textContent).toContain('+2,50 €')
    expect(input('m-queso').dataset['price']).toBe('250')
    expect(input('m-bacon')).toBeNull()
  })

  it('draws only the options of the dish again', () => {
    const update = openCarta()
    update(menu)
    const button = find('[data-dish="p-3"] [data-add]')
    const card = cardOf('p-3')
    const others = all('[data-bundle], [data-bundle] *')
    update(withDish('p-3', { modifier_groups: [sauce] }))
    expect(cardOf('p-3')).toBe(card)
    expect(find('[data-dish="p-3"] [data-add]')).toBe(button)
    expect(all('[data-bundle], [data-bundle] *').every((node, at) => node === others[at])).toBe(
      true,
    )
  })

  it('changes nothing with a dish without the key of the groups, or that is not in the menu', () => {
    const update = openCarta()
    const plain = { ...raxo }
    delete plain.modifier_groups
    const labels = [
      ['Salsa', 'Extras'],
      ['Salsa', 'Extras'],
    ]
    update({ ...menu, categories: [{ slug: 'carnes', name: 'Carnes', items: [plain] }] })
    expect(groupsOf('p-3')).toEqual(labels)
    update({ ...menu, categories: [] })
    expect(groupsOf('p-3')).toEqual(labels)
  })

  it('changes the options on the page of a dish, which has no combos', () => {
    const update = openDish('p-3')
    update(withDish('p-3', { modifier_groups: [extras] }))
    expect(groupsOf('p-3')).toEqual([['Extras']])
    update(withDish('p-3', { modifier_groups: [] }))
    expect(groupsOf('p-3')).toEqual([[]])
    expect(document.querySelector('[data-bundle]')).toBeNull()
  })

  it('adds the options on the page of a dish that had none and keeps the size chosen', () => {
    const update = openDish('p-1')
    tick('v-2')
    update(withDish('p-1', { modifier_groups: [sauce] }))
    expect(groupsOf('p-1')).toEqual([['Salsa']])
    expect(input('v-2').checked).toBe(true)
  })
})

describe('what did not change in the live menu', () => {
  it('is not drawn again by a second equal menu', () => {
    const update = openCarta()
    const live = withBundles(lunch, combo('b-2'))
    update(live)
    const before = nodes()
    update(structuredClone(live))
    const after = nodes()
    expect(after).toHaveLength(before.length)
    expect(after.every((node, at) => node === before[at])).toBe(true)
  })

  it('keeps the ticked options of the page with the first live menu', () => {
    const update = openCarta()
    tick('o-caldo', 'm-picante', 'm-queso')
    const ticked = all('input:checked')
    update(structuredClone(menu))
    expect(all('input:checked')).toHaveLength(3)
    expect(all('input:checked').every((node, at) => node === ticked[at])).toBe(true)
  })

  it('keeps the ticked options of the page of a dish', () => {
    const update = openDish('p-3')
    tick('m-picante', 'm-queso')
    update(structuredClone(menu))
    update(structuredClone(menu))
    expect([input('m-picante').checked, input('m-queso').checked]).toEqual([true, true])
  })

  it('keeps the ticked options when other combos come, move and go', () => {
    const update = openCarta()
    update(withBundles(lunch, combo('b-2')))
    tick('o-caldo', 'm-queso')
    const card = cardOf('b-1')
    update(withBundles(combo('b-3'), combo('b-2', { name: 'Otro' }), lunch))
    update(withBundles(combo('b-3'), lunch))
    expect(cardOf('b-1')).toBe(card)
    expect(card.querySelector<HTMLInputElement>('[value="o-caldo"]')?.checked).toBe(true)
    expect(input('m-queso').checked).toBe(true)
  })

  it.each([
    ['the first', false],
    ['a later', true],
  ])('is not drawn again when only availability and allergens change in %s menu', (_, isLater) => {
    const update = openCarta()
    if (isLater) update(menu)
    tick('o-caldo', 'm-queso')
    const before = [cardOf('b-1'), input('o-caldo'), input('m-queso')]
    const change = {
      is_available: false,
      allergens: [{ code: 'gluten', name: 'Gluten', may_contain: true }],
      allergens_confirmed: false,
    }
    const groups = [sauce, extras].map((group) => ({
      ...group,
      modifiers: group.modifiers.map((option) => ({
        ...option,
        allergens: change.allergens,
        allergens_confirmed: true,
      })),
    }))
    update({
      ...withDish('p-3', { ...change, modifier_groups: groups }),
      bundles: [{ ...lunch, courses: withOption(change) }],
    })
    const after = [cardOf('b-1'), input('o-caldo'), input('m-queso')]
    expect(after.every((node, at) => node === before[at])).toBe(true)
    expect([input('o-caldo').checked, input('m-queso').checked]).toEqual([true, true])
  })
})

describe('the cards drawn from the live menu', () => {
  it('never share the name of a group of radios', () => {
    const update = openCarta()
    update(withBundles(lunch, combo('b-2')))
    update({
      ...withDish('p-1', { modifier_groups: [sauce] }),
      bundles: [combo('b-3'), lunch, combo('b-2', { price_cents: 1 })],
    })
    update({
      ...withDish('p-3', { modifier_groups: [sauce] }),
      bundles: [combo('b-3'), lunch, combo('b-2'), combo('b-4')],
    })
    const names = all('[data-group]').map((group) => [
      ...new Set([...group.querySelectorAll('input')].map((option) => option.name)),
    ])
    expect(names.length).toBeGreaterThan(8)
    expect(names.every((own) => own.length === 1 && own[0] !== '')).toBe(true)
    expect(new Set(names.flat()).size).toBe(names.length)
  })

  it('show text with HTML as text', () => {
    const update = openCarta()
    const options = withOption({ name: HTML })
    const courses = options.map((course) => ({ ...course, name: `${course.name} ${HTML}` }))
    const modifiers = [{ id: 'm-x', name: HTML, price_delta_cents: 0 }]
    update({
      ...withDish('p-3', { modifier_groups: [{ ...extras, name: HTML, modifiers }] }),
      bundles: [combo('b-2', { name: HTML, description: HTML, courses })],
    })
    expect(cardOf('b-2').querySelector('h3')?.textContent).toBe(HTML)
    expect(cardOf('b-2').querySelector('legend')?.textContent).toContain(HTML)
    expect(input('m-x').dataset['name']).toBe(HTML)
    expect(all('[data-choices] legend')[0]?.textContent).toContain(HTML)
    expect(document.querySelector('[onerror]')).toBeNull()
  })
})
