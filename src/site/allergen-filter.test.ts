import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../i18n/es.json'
import {
  ALLERGENS,
  applyFilter,
  applyLiveAllergens,
  loadFilter,
  PROFILE_CODES,
  readFilter,
  saveFilter,
  writeFilter,
  type AllergenCode,
} from './allergen-filter'
import { DishPage } from './DishPage'
import { CHOICES_FIXTURE } from './fixtures'
import { dishesOf, PageBody } from './pages'
import type { Dish, ModifierGroup } from './types'

const KEY = 'bp-allergens'
const NAMES: Record<string, string> = {
  gluten: 'Gluten',
  leche: 'Lácteos',
  apio: 'Apio',
  moluscos: 'Moluscos',
}
const blocked = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

const cards = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-dish="${id}"]`)]
const card = (id: string) => cards(id)[0] as HTMLElement
const option = (id: string) => document.querySelector(`[data-option="${id}"]`) as HTMLElement
const part = (root: HTMLElement, name: string) => root.querySelector(`[${name}]`) as HTMLElement

/** The text a person can read: without the parts that are hidden. */
function visibleText(root: HTMLElement): string {
  const copy = root.cloneNode(true) as HTMLElement
  for (const hidden of copy.querySelectorAll('[hidden]')) hidden.remove()
  return copy.textContent
}

beforeEach(() => {
  localStorage.clear()
  const page = createElement(PageBody, { route: 'carta', lang: 'es', data: CHOICES_FIXTURE })
  document.body.innerHTML = renderToStaticMarkup(page)
})

describe('the allergen codes', () => {
  it('are the 14 of the catalog, each with its code in the customer profile', () => {
    expect(ALLERGENS.map((code) => [code, PROFILE_CODES[code]])).toEqual([
      ['gluten', 'gluten'],
      ['crustaceos', 'crustaceans'],
      ['huevo', 'eggs'],
      ['pescado', 'fish'],
      ['cacahuetes', 'peanuts'],
      ['soja', 'soy'],
      ['leche', 'milk'],
      ['frutos_secos', 'nuts'],
      ['apio', 'celery'],
      ['mostaza', 'mustard'],
      ['sesamo', 'sesame'],
      ['sulfitos', 'sulphites'],
      ['altramuces', 'lupin'],
      ['moluscos', 'molluscs'],
    ])
    expect(Object.keys(es.account.allergenNames)).toEqual(Object.values(PROFILE_CODES))
  })
})

describe('the filter kept in the browser', () => {
  it('is read as it was written', () => {
    writeFilter(localStorage, { codes: ['gluten', 'leche'], saved: true })
    expect(readFilter(localStorage)).toEqual({ codes: ['gluten', 'leche'], saved: true })
  })

  it.each([
    null,
    'not json',
    'null',
    '5',
    '[]',
    '{}',
    '{"codes":"gluten"}',
    '{"codes":{"length":1}}',
    '{"codes":[null,1,{},["gluten"]]}',
    '{"codes":["<img src=x onerror=alert(1)>","milk","__proto__","constructor"]}',
  ])('is empty for the stored value %s', (value) => {
    if (value !== null) localStorage.setItem(KEY, value)
    expect(readFilter(localStorage)).toEqual({ codes: [], saved: false })
  })

  it('keeps the good codes of a tampered value and does not trust its saved mark', () => {
    localStorage.setItem(KEY, '{"codes":["gluten","evil"],"saved":"yes"}')
    expect(readFilter(localStorage)).toEqual({ codes: ['gluten'], saved: false })
  })

  it('never throws when the browser blocks the storage', () => {
    expect(readFilter(blocked)).toEqual({ codes: [], saved: false })
    expect(() => writeFilter(blocked, { codes: ['gluten'], saved: false })).not.toThrow()
  })
})

describe('applyFilter', () => {
  it('hides every copy of a dish that contains the allergen and counts each dish once', () => {
    for (const copy of cards('p-3')) copy.dataset['allergens'] = 'gluten huevo'
    expect(cards('p-3')).toHaveLength(2)
    expect(applyFilter(document, ['gluten'], NAMES)).toEqual({ shown: 3, hidden: 1 })
    for (const copy of cards('p-3')) {
      expect(copy.hidden).toBe(true)
      expect(copy.hasAttribute('data-excluded')).toBe(true)
    }
    expect(card('p-1').hidden).toBe(false)
  })

  it('compares whole codes', () => {
    card('p-1').dataset['allergens'] = 'gluten_free'
    applyFilter(document, ['gluten'], NAMES)
    expect(card('p-1').hidden).toBe(false)
  })

  it('keeps a dish with traces and names only the traces that were excluded', () => {
    const dish = card('p-1')
    dish.dataset['traces'] = 'leche gluten apio'
    const note = part(dish, 'data-traces-note')
    note.dataset['template'] = 'Puede tener trazas de {names}.'
    applyFilter(document, ['gluten', 'leche'], NAMES)
    expect(dish.hidden).toBe(false)
    expect(note.hidden).toBe(false)
    expect(note.textContent).toMatch(/^Puede tener trazas de .+\.$/)
    expect(note.textContent).toContain('Gluten')
    expect(note.textContent).toContain('Lácteos')
    expect(note.textContent).not.toContain('Apio')
    applyFilter(document, [], NAMES)
    expect(note.hidden).toBe(true)
  })

  it('keeps the warning on an unconfirmed dish that stays on the page', () => {
    part(card('p-1'), 'data-no-info').hidden = false
    applyFilter(document, ['gluten'], NAMES)
    expect(card('p-1').hidden).toBe(false)
    expect(part(card('p-1'), 'data-no-info').hidden).toBe(false)
  })

  it('hides and unticks an excluded option, and keeps a combo with another one in its course', () => {
    const input = option('o-caldo').querySelector('input') as HTMLInputElement
    input.checked = true
    applyFilter(document, ['apio'], NAMES)
    expect(option('o-caldo').hidden).toBe(true)
    expect(option('o-caldo').hasAttribute('data-excluded')).toBe(true)
    expect(input.checked).toBe(false)
    expect(option('o-pulpo').hidden).toBe(false)
    expect(card('b-1').hidden).toBe(false)
  })

  it('shows the traces of an option', () => {
    option('o-caldo').dataset['traces'] = 'leche'
    applyFilter(document, ['leche'], NAMES)
    expect(option('o-caldo').hidden).toBe(false)
    expect(part(option('o-caldo'), 'data-traces-note').hidden).toBe(false)
    expect(part(option('o-caldo'), 'data-traces-note').textContent).toContain('Lácteos')
  })

  it('excludes a combo when one course has no option left', () => {
    option('o-raxo').dataset['allergens'] = 'gluten'
    expect(applyFilter(document, ['gluten'], NAMES)).toEqual({ shown: 3, hidden: 1 })
    expect(card('b-1').hidden).toBe(true)
  })

  it('does not exclude a dish whose options have no allergen information', () => {
    applyFilter(document, ['gluten'], NAMES)
    expect(card('p-3').querySelector('[data-group]')).not.toBeNull()
    expect(card('p-3').hidden).toBe(false)
  })

  it('brings everything back when it is cleared', () => {
    option('o-raxo').dataset['allergens'] = 'gluten'
    applyFilter(document, ['gluten', 'moluscos', 'apio'], NAMES)
    expect(applyFilter(document, [], NAMES)).toEqual({ shown: 4, hidden: 0 })
    expect(document.querySelectorAll('[data-excluded]')).toHaveLength(0)
    for (const element of document.querySelectorAll<HTMLElement>('[data-dish], [data-option]')) {
      expect(element.hidden).toBe(false)
    }
  })

  it('names a trace by its code when it has no name', () => {
    card('p-1').dataset['traces'] = 'gluten'
    applyFilter(document, ['gluten'], {})
    expect(part(card('p-1'), 'data-traces-note').textContent).toContain('gluten')
  })

  it('writes a name with HTML or replacement signs as text', () => {
    const evil = '<img src=x onerror=alert(1)> $& $1'
    card('p-1').dataset['traces'] = 'gluten'
    applyFilter(document, ['gluten'], { gluten: evil })
    const note = part(card('p-1'), 'data-traces-note')
    expect(note.textContent).toContain(evil)
    expect(note.querySelector('img')).toBeNull()
  })
})

const contains = (code: string) => ({ code, name: code, may_contain: false })
const traces = (code: string) => ({ code, name: code, may_contain: true })
const choice = (id: string, allergens: object[] = []) => ({
  id,
  name: id,
  price_delta_cents: 0,
  allergens,
  allergens_confirmed: true,
})
const groupOf = (min: number, ...modifiers: object[]) =>
  ({
    id: `g-${min}`,
    name: 'Salsa',
    min_choices: min,
    max_choices: modifiers.length,
    modifiers,
  }) as ModifierGroup

/** Opens the carta or the page of the dish p-3 with these groups. */
function openRaxo(place: 'carta' | 'page', groups: ModifierGroup[], change: Partial<Dish> = {}) {
  const raxo = dishesOf(CHOICES_FIXTURE).find((dish) => dish.id === 'p-3') as Dish
  const dish = { ...raxo, modifier_groups: groups, ...change }
  const data = {
    ...CHOICES_FIXTURE,
    menu: { categories: [{ slug: 'carnes', name: 'Carnes', items: [dish] }] },
    today: { ...CHOICES_FIXTURE.today, plato_del_dia: null },
  }
  document.body.innerHTML = renderToStaticMarkup(
    place === 'page'
      ? createElement(DishPage, { dish, lang: 'es', data })
      : createElement(PageBody, { route: 'carta', lang: 'es', data }),
  )
}

/** A part of the dish itself, never the one of an option. */
const ownPart = (selector: string) =>
  [...card('p-3').querySelectorAll<HTMLElement>(selector)].find(
    (element) => element.closest('[data-option]') === null,
  ) as HTMLElement

describe.each(['carta', 'page'] as const)('the options of a dish on the %s', (place) => {
  it('hides and unticks an option that contains the allergen, and keeps the others', () => {
    openRaxo(place, [groupOf(1, choice('m-1', [contains('huevo')]), choice('m-2'))])
    const inputs = [...document.querySelectorAll<HTMLInputElement>('[data-group] input')]
    for (const input of inputs) {
      input.type = 'checkbox'
      input.checked = true
    }
    expect(applyFilter(document, ['huevo'], NAMES)).toEqual({ shown: 1, hidden: 0 })
    expect([option('m-1').hidden, option('m-2').hidden]).toEqual([true, false])
    expect(inputs.map((input) => input.checked)).toEqual([false, true])
    expect(card('p-3').hidden).toBe(false)
  })

  it('tells the page when it unticks an option, so the total follows', () => {
    openRaxo(place, [groupOf(0, choice('m-1', [contains('huevo')]), choice('m-2'))])
    const inputs = [...document.querySelectorAll<HTMLInputElement>('[data-group] input')]
    const changed: string[] = []
    const note = (event: Event) => changed.push((event.target as HTMLInputElement).value)
    document.body.addEventListener('change', note)
    for (const input of inputs) input.checked = true
    applyFilter(document, ['huevo'], NAMES)
    applyFilter(document, ['huevo'], NAMES)
    document.body.removeEventListener('change', note)
    expect(changed).toEqual(['m-1'])
  })

  it('keeps an option with traces and shows the note only on it', () => {
    openRaxo(place, [groupOf(1, choice('m-1', [traces('leche')]), choice('m-2'))])
    applyFilter(document, ['leche'], NAMES)
    expect(option('m-1').hidden).toBe(false)
    expect(part(option('m-1'), 'data-traces-note').hidden).toBe(false)
    expect(part(option('m-1'), 'data-traces-note').textContent).toContain('Lácteos')
    expect(part(option('m-2'), 'data-traces-note').hidden).toBe(true)
    expect(ownPart('[data-traces-note]').hidden).toBe(true)
    expect(card('p-3').hidden).toBe(false)
  })

  it('shows the traces of the dish on the dish, not on its options', () => {
    openRaxo(place, [groupOf(1, choice('m-1'))], { allergens: [traces('leche')] })
    applyFilter(document, ['leche'], NAMES)
    expect(ownPart('[data-traces-note]').hidden).toBe(false)
    expect(ownPart('[data-traces-note]').textContent).toContain('Lácteos')
    expect(part(option('m-1'), 'data-traces-note').hidden).toBe(true)
    expect(part(option('m-1'), 'data-traces-note').textContent).toBe('')
  })

  it.each([
    [0, 0, false],
    [1, 0, true],
    [1, 1, false],
    [2, 1, true],
    [2, 2, false],
  ])('with a minimum of %i and %i safe options, is excluded: %s', (min, safe, isExcluded) => {
    const options = Array.from({ length: safe }, (_, index) => choice(`m-safe-${index}`))
    openRaxo(place, [groupOf(min, choice('m-1', [contains('huevo')]), ...options)])
    applyFilter(document, ['huevo'], NAMES)
    expect(option('m-1').hidden).toBe(true)
    expect(card('p-3').hidden).toBe(isExcluded)
    expect(card('p-3').hasAttribute('data-excluded')).toBe(isExcluded)
  })

  it('is excluded when only one of its groups falls short', () => {
    openRaxo(place, [groupOf(0, choice('m-1')), groupOf(1, choice('m-2', [contains('huevo')]))])
    expect(applyFilter(document, ['huevo'], NAMES)).toEqual({ shown: 0, hidden: 1 })
  })

  it('is excluded when the dish itself has the allergen, whatever its options are', () => {
    openRaxo(place, [groupOf(1, choice('m-1'))], { allergens: [contains('huevo')] })
    applyFilter(document, ['huevo'], NAMES)
    expect(card('p-3').hidden).toBe(true)
    expect(option('m-1').hidden).toBe(false)
  })

  it('brings its options and itself back when the filter is cleared', () => {
    openRaxo(place, [
      groupOf(1, choice('m-1', [contains('huevo')]), choice('m-2', [traces('leche')])),
      groupOf(2, choice('m-3', [contains('leche')]), choice('m-4')),
    ])
    applyFilter(document, ['huevo', 'leche'], NAMES)
    expect(card('p-3').hidden).toBe(true)
    expect(applyFilter(document, [], NAMES)).toEqual({ shown: 1, hidden: 0 })
    expect(card('p-3').hidden).toBe(false)
    expect(document.querySelectorAll('[data-excluded], [data-option][hidden]')).toHaveLength(0)
    for (const note of document.querySelectorAll<HTMLElement>('[data-traces-note]'))
      expect(note.hidden).toBe(true)
  })

  const liveMenu = (dish: object, modifiers?: object[]) =>
    ({
      categories: [
        { items: [{ id: 'p-3', ...dish, ...(modifiers && { modifier_groups: [{ modifiers }] }) }] },
      ],
    }) as never

  it('gets the live allergens of its options, each on its own option', () => {
    openRaxo(place, [groupOf(1, choice('m-1'), choice('m-2'))])
    const own = { allergens: [], allergens_confirmed: true }
    const modifiers = [
      { id: 'm-1', allergens: [contains('huevo'), traces('leche')], allergens_confirmed: true },
      { id: 'm-2', allergens: [], allergens_confirmed: false },
    ]
    applyLiveAllergens(document, liveMenu(own, modifiers))
    expect(option('m-1').dataset['allergens']).toBe('huevo')
    expect(option('m-1').dataset['traces']).toBe('leche')
    expect(visibleText(option('m-1'))).toContain('(trazas)')
    expect(part(option('m-1'), 'data-no-info').hidden).toBe(true)
    expect(part(option('m-2'), 'data-no-info').hidden).toBe(false)
    expect(visibleText(option('m-2'))).not.toContain('Sin alérgenos declarados')
    expect(ownPart('[data-no-info]').hidden).toBe(true)
    expect(ownPart('.dish-allergens').textContent).toContain('Sin alérgenos declarados')
    applyFilter(document, ['huevo'], NAMES)
    expect(option('m-1').hidden).toBe(true)
  })

  it('gets its own live allergens without touching those of its options', () => {
    openRaxo(place, [groupOf(1, choice('m-1'))])
    const before = option('m-1').outerHTML
    applyLiveAllergens(
      document,
      liveMenu({ allergens: [contains('huevo')], allergens_confirmed: false }),
    )
    expect(option('m-1').outerHTML).toBe(before)
    expect(card('p-3').dataset['allergens']).toBe('huevo')
    expect(ownPart('.dish-allergens').querySelectorAll('.allergen')).toHaveLength(1)
    expect(ownPart('[data-no-info]').hidden).toBe(false)
  })
})

describe('applyLiveAllergens', () => {
  const live = (dish: object, choice: object = {}) => ({
    categories: [{ items: [{ id: 'p-3', is_available: true, ...dish }] }],
    bundles: [
      { id: 'b-1', courses: [{ options: [{ id: 'o-raxo', is_available: true, ...choice }] }] },
    ],
  })
  const update = (menu: object) => applyLiveAllergens(document, menu as never)

  it('updates every copy of a dish and the options of a combo', () => {
    const allergens = [contains('gluten'), contains('huevo'), traces('leche')]
    update(
      live(
        { allergens, allergens_confirmed: true },
        { allergens: [contains('apio')], allergens_confirmed: true },
      ),
    )
    for (const copy of cards('p-3')) {
      expect(copy.dataset['allergens']).toBe('gluten huevo')
      expect(copy.dataset['traces']).toBe('leche')
      expect(part(copy, 'data-no-info').hidden).toBe(true)
    }
    expect(option('o-raxo').dataset['allergens']).toBe('apio')
    applyFilter(document, ['gluten'], NAMES)
    expect(card('p-3').hidden).toBe(true)
  })

  it.each([[{ allergens_confirmed: false }], [{ allergens_confirmed: 'true' }], [{}]])(
    'warns when the answer has %j, and no longer says there are no allergens',
    (confirmed) => {
      expect(visibleText(card('p-3'))).toContain('Sin alérgenos declarados')
      update(live({ allergens: [], ...confirmed }, { allergens: [], ...confirmed }))
      for (const root of [...cards('p-3'), option('o-raxo')]) {
        expect(part(root, 'data-no-info').hidden).toBe(false)
        expect(visibleText(root)).not.toContain('Sin alérgenos declarados')
      }
    },
  )

  it('no longer says there are no allergens when a dish gets one', () => {
    update(live({ allergens: [contains('gluten')], allergens_confirmed: true }))
    expect(visibleText(card('p-3'))).not.toContain('Sin alérgenos declarados')
  })

  it('keeps the known allergens when the answer has none for the dish', () => {
    card('p-3').dataset['allergens'] = 'gluten'
    update(live({}))
    expect(card('p-3').dataset['allergens']).toBe('gluten')
    expect(part(card('p-3'), 'data-no-info').hidden).toBe(false)
  })

  it('writes the new allergens in the language of the page, and says again when there are none', () => {
    const line = () => card('p-3').querySelector('.dish-allergens') as HTMLElement
    document.documentElement.lang = 'en'
    const other = { code: 'nuevo', name: '<b>Nuevo</b>', may_contain: false }
    update(
      live({ allergens: [contains('huevo'), traces('leche'), other], allergens_confirmed: true }),
    )
    const labels = [...line().querySelectorAll('.allergen')].map((label) => label.textContent)
    expect(labels).toEqual(['Eggs', 'Milk (trazas)', '<b>Nuevo</b>'])
    expect(line().querySelector('b')).toBeNull()
    update(live({ allergens: [], allergens_confirmed: true }))
    expect(line().hidden).toBe(false)
    expect(line().textContent).toContain('Sin alérgenos declarados')
    document.documentElement.lang = ''
  })

  it('leaves a dish that is not in the answer as it is', () => {
    update({ categories: [] })
    expect(card('p-1').dataset['allergens']).toBe('moluscos')
    expect(part(card('p-1'), 'data-no-info').hidden).toBe(true)
    expect(option('o-caldo').dataset['allergens']).toBe('apio')
  })
})

describe('the filter of a customer', () => {
  const api = (filter: string[] | null, isSaved = true) => ({
    preferences: vi.fn(() =>
      Promise.resolve(
        filter === null
          ? { ok: false as const, status: 401, code: 'session_expired' }
          : {
              ok: true as const,
              value: {
                notify_ready: false,
                preferred_payment: 'at_pickup' as const,
                language: 'es' as const,
                allergen_filter: filter,
              },
            },
      ),
    ),
    updatePreferences: vi.fn(() =>
      Promise.resolve(
        isSaved ? { ok: true as const, value: {} } : { ok: false as const, status: 0, code: 'x' },
      ),
    ),
  })
  type Api = Parameters<typeof loadFilter>[0]
  const load = async (fake: ReturnType<typeof api>, signedIn = true) =>
    (await loadFilter(fake as unknown as Api, localStorage, signedIn)).sort()
  const save = (fake: ReturnType<typeof api>, codes: AllergenCode[], signedIn = true) =>
    saveFilter(fake as unknown as Api, localStorage, codes, signedIn)

  it('is the local one for a guest, without a call', async () => {
    writeFilter(localStorage, { codes: ['leche'], saved: false })
    const fake = api(['gluten'])
    expect(await load(fake, false)).toEqual(['leche'])
    expect(fake.preferences).not.toHaveBeenCalled()
    expect(fake.updatePreferences).not.toHaveBeenCalled()
  })

  it('is the local one when the profile cannot be read', async () => {
    writeFilter(localStorage, { codes: ['leche'], saved: true })
    const fake = api(null)
    expect(await load(fake)).toEqual(['leche'])
    expect(readFilter(localStorage).codes).toEqual(['leche'])
    expect(fake.updatePreferences).not.toHaveBeenCalled()
  })

  it('is the one of the profile when the local one was saved, and is kept in the browser', async () => {
    writeFilter(localStorage, { codes: ['leche'], saved: true })
    const fake = api(['molluscs', 'gluten', 'kryptonite'])
    expect(await load(fake)).toEqual(['gluten', 'moluscos'])
    const local = readFilter(localStorage)
    expect([...local.codes].sort()).toEqual(['gluten', 'moluscos'])
    expect(local.saved).toBe(true)
    expect(fake.updatePreferences).not.toHaveBeenCalled()
  })

  it('is the one of the profile on a new device', async () => {
    expect(await load(api(['milk']))).toEqual(['leche'])
  })

  it('joins what a guest chose with the profile and saves both', async () => {
    writeFilter(localStorage, { codes: ['leche', 'gluten'], saved: false })
    const fake = api(['gluten', 'molluscs'])
    expect(await load(fake)).toEqual(['gluten', 'leche', 'moluscos'])
    const [changes] = fake.updatePreferences.mock.calls[0] as unknown as [
      { allergen_filter: string[] },
    ]
    expect([...changes.allergen_filter].sort()).toEqual(['gluten', 'milk', 'molluscs'])
    expect(readFilter(localStorage).saved).toBe(true)
  })

  it('keeps what was chosen while the profile was being read', async () => {
    writeFilter(localStorage, { codes: ['leche'], saved: true })
    const fake = api(['milk'])
    const loading = load(fake)
    writeFilter(localStorage, { codes: ['gluten', 'leche'], saved: false })
    expect(await loading).toEqual(['gluten', 'leche'])
    expect(fake.updatePreferences).toHaveBeenCalledWith({ allergen_filter: ['gluten', 'milk'] })
  })

  it('stays unsaved when another choice was made while it was being saved', async () => {
    const saving = save(api([]), ['gluten'])
    writeFilter(localStorage, { codes: ['gluten', 'leche'], saved: false })
    expect(await saving).toBe(true)
    expect(readFilter(localStorage)).toEqual({ codes: ['gluten', 'leche'], saved: false })
  })

  it('stays unsaved when the joined filter cannot be saved, and still applies', async () => {
    writeFilter(localStorage, { codes: ['leche'], saved: false })
    expect(await load(api(['gluten'], false))).toEqual(['gluten', 'leche'])
    expect(readFilter(localStorage).saved).toBe(false)
    expect(readFilter(localStorage).codes).toContain('leche')
  })

  it('is saved in the browser only for a guest', async () => {
    const fake = api([])
    expect(await save(fake, ['gluten'], false)).toBe(true)
    expect(readFilter(localStorage)).toEqual({ codes: ['gluten'], saved: false })
    expect(fake.updatePreferences).not.toHaveBeenCalled()
  })

  it('is saved in the profile with the codes of the profile', async () => {
    const fake = api([])
    expect(await save(fake, ['huevo', 'frutos_secos'])).toBe(true)
    expect(fake.updatePreferences).toHaveBeenCalledWith({ allergen_filter: ['eggs', 'nuts'] })
    expect(readFilter(localStorage)).toEqual({ codes: ['huevo', 'frutos_secos'], saved: true })
  })

  it('says when the profile was not saved and keeps the choice unsaved', async () => {
    expect(await save(api([], false), ['gluten'])).toBe(false)
    expect(readFilter(localStorage)).toEqual({ codes: ['gluten'], saved: false })
  })
})
