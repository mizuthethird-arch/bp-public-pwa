import type { AccountApi } from '../account/api'
import { ACCOUNT_TEXTS } from '../account/texts'
import { refreshCards } from './cards'
import { langOf } from './lang'
import type { Allergen, Lang } from './types'

const KEY = 'bp-allergens'

/** The code of each allergen in the customer profile, by its code in the catalog. */
export const PROFILE_CODES = {
  gluten: 'gluten',
  crustaceos: 'crustaceans',
  huevo: 'eggs',
  pescado: 'fish',
  cacahuetes: 'peanuts',
  soja: 'soy',
  leche: 'milk',
  frutos_secos: 'nuts',
  apio: 'celery',
  mostaza: 'mustard',
  sesamo: 'sesame',
  sulfitos: 'sulphites',
  altramuces: 'lupin',
  moluscos: 'molluscs',
} as const

export type AllergenCode = keyof typeof PROFILE_CODES

export const ALLERGENS = Object.keys(PROFILE_CODES) as AllergenCode[]

/** The names of the 14 allergens in a language, by their code in the catalog. */
export function namesIn(lang: Lang): Record<string, string> {
  const names = ACCOUNT_TEXTS[lang].allergenNames
  return Object.fromEntries(ALLERGENS.map((code) => [code, names[PROFILE_CODES[code]] as string]))
}

export interface SavedFilter {
  codes: AllergenCode[]
  /** True when the profile of the customer has the same filter. */
  saved: boolean
}

/** The filter kept in this browser; empty when there is none or it cannot be read. */
export function readFilter(storage: Pick<Storage, 'getItem'>): SavedFilter {
  try {
    const value = JSON.parse(storage.getItem(KEY) as string) as { codes: unknown; saved: unknown }
    const stored = value.codes as unknown[]
    if (!Array.isArray(stored)) return { codes: [], saved: false }
    return { codes: ALLERGENS.filter((code) => stored.includes(code)), saved: value.saved === true }
  } catch {
    return { codes: [], saved: false }
  }
}

export function writeFilter(storage: Pick<Storage, 'setItem'>, filter: SavedFilter): void {
  try {
    storage.setItem(KEY, JSON.stringify(filter))
  } catch {
    return
  }
}

/** The codes of one group of allergens as the data attributes of a card keep them. */
export const codesOf = (allergens: Allergen[], mayContain: boolean): string =>
  allergens
    .filter((allergen) => allergen.may_contain === mayContain)
    .map((allergen) => allergen.code)
    .join(' ')

/** The part of a dish or an option that is its own: a dish also holds the parts of its options. */
const partOf = (element: HTMLElement, selector: string): HTMLElement | undefined =>
  [...element.querySelectorAll<HTMLElement>(selector)].find(
    (part) => part.closest('[data-option], [data-dish]') === element,
  )

/** Marks a dish or an option that contains an excluded allergen, and names its excluded traces. */
function markOne(element: HTMLElement, codes: string[], names: Record<string, string>): boolean {
  const chosen = (value = '') => value.split(' ').filter((code) => codes.includes(code))
  const isExcluded = chosen(element.dataset['allergens']).length > 0
  element.toggleAttribute('data-excluded', isExcluded)
  const note = partOf(element, '[data-traces-note]')
  if (note !== undefined) {
    const traces = chosen(element.dataset['traces']).map((code) => names[code] ?? code)
    note.hidden = traces.length === 0
    note.textContent = note.hidden
      ? ''
      : (note.dataset['template'] as string).replace('{names}', () => traces.join(', '))
  }
  return isExcluded
}

/** Marks a dish or a combo and its options. It is excluded when a group keeps fewer options than it asks for. */
function markCard(card: HTMLElement, codes: string[], names: Record<string, string>): void {
  for (const option of card.querySelectorAll<HTMLElement>('[data-option]')) {
    option.hidden = markOne(option, codes, names)
    const input = option.querySelector('input')
    if (option.hidden && input?.checked === true) {
      input.checked = false
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }
  const isMissingOptions = [...card.querySelectorAll<HTMLElement>('[data-group]')].some(
    (group) =>
      group.querySelectorAll('[data-option]:not([hidden])').length < Number(group.dataset['min']),
  )
  card.toggleAttribute('data-excluded', markOne(card, codes, names) || isMissingOptions)
}

/** Hides what contains the chosen allergens. Answers how many different dishes stay and how many go. */
export function applyFilter(
  doc: Document,
  codes: string[],
  names: Record<string, string>,
): { shown: number; hidden: number } {
  const all = new Set<string>()
  const excluded = new Set<string>()
  for (const card of doc.querySelectorAll<HTMLElement>('[data-dish]')) {
    markCard(card, codes, names)
    const id = card.dataset['dish'] as string
    all.add(id)
    if (card.hasAttribute('data-excluded')) excluded.add(id)
  }
  refreshCards(doc)
  return { shown: all.size - excluded.size, hidden: excluded.size }
}

interface LiveItem {
  id: string
  allergens?: Allergen[]
  allergens_confirmed?: boolean
}

export interface LiveAllergens {
  categories: { items: (LiveItem & { modifier_groups?: { modifiers: LiveItem[] }[] })[] }[]
  bundles?: { courses: { options: LiveItem[] }[] }[]
}

/** Writes the allergens of a dish again, in the language of the page. */
function showAllergens(line: HTMLElement, allergens: Allergen[]): void {
  const doc = line.ownerDocument
  const names = namesIn(langOf(doc.documentElement.lang))
  const labels = allergens.map(({ code, name, may_contain: isTrace }) => {
    const label = doc.createElement('span')
    label.className = 'allergen'
    const text = names[code] ?? name
    label.textContent = isTrace ? `${text} (${line.dataset['tracesWord'] as string})` : text
    return label
  })
  const list = line.querySelector('[data-allergen-list]') as HTMLElement
  if (labels.length > 0) list.replaceChildren(...labels)
  else list.textContent = line.dataset['none'] as string
}

function updateOne(element: HTMLElement, item: LiveItem): void {
  const { allergens } = item
  if (allergens !== undefined) {
    element.dataset['allergens'] = codesOf(allergens, false)
    element.dataset['traces'] = codesOf(allergens, true)
  }
  const line = partOf(element, '.dish-allergens')
  const warning = partOf(element, '[data-no-info]')
  if (line === undefined || warning === undefined) return
  const isEmpty = !element.dataset['allergens'] && !element.dataset['traces']
  warning.hidden = item.allergens_confirmed === true && allergens !== undefined
  line.hidden = isEmpty && !warning.hidden
  if (allergens !== undefined) showAllergens(line, allergens)
}

/** Puts the allergens of the live menu on the dishes and the options of the page. */
export function applyLiveAllergens(doc: Document, menu: LiveAllergens): void {
  const dishes = menu.categories.flatMap((category) => category.items)
  const options = [
    ...(menu.bundles ?? []).flatMap((bundle) => bundle.courses.flatMap((course) => course.options)),
    ...dishes.flatMap((dish) => (dish.modifier_groups ?? []).flatMap((group) => group.modifiers)),
  ]
  const update = (selector: string, name: string, items: LiveItem[]) => {
    const byId = new Map(items.map((item) => [item.id, item]))
    for (const element of doc.querySelectorAll<HTMLElement>(selector)) {
      const item = byId.get(element.dataset[name] as string)
      if (item !== undefined) updateOne(element, item)
    }
  }
  update('[data-dish]:not([data-bundle])', 'dish', dishes)
  update('[data-option]', 'option', options)
}

type PreferencesApi = Pick<AccountApi, 'preferences' | 'updatePreferences'>

/** Keeps the filter in the browser and, for a customer, in the profile. False when the profile was not saved. */
export async function saveFilter(
  api: PreferencesApi,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  codes: AllergenCode[],
  signedIn: boolean,
): Promise<boolean> {
  writeFilter(storage, { codes, saved: false })
  if (!signedIn) return true
  const answer = await api.updatePreferences({
    allergen_filter: codes.map((code) => PROFILE_CODES[code]),
  })
  const isSame = readFilter(storage).codes.join() === codes.join()
  if (answer.ok && isSame) writeFilter(storage, { codes, saved: true })
  return answer.ok
}

/** The filter to use: the profile of the customer, joined with what was chosen in this browser and not saved yet. */
export async function loadFilter(
  api: PreferencesApi,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  signedIn: boolean,
): Promise<AllergenCode[]> {
  const before = readFilter(storage).codes
  if (!signedIn) return before
  const answer = await api.preferences()
  const local = readFilter(storage)
  if (!answer.ok) return local.codes
  const { allergen_filter: filter } = answer.value
  const profile = ALLERGENS.filter((code) => filter.includes(PROFILE_CODES[code]))
  const isUntouched = local.codes.join() === before.join()
  if (isUntouched && (local.saved || local.codes.length === 0)) {
    writeFilter(storage, { codes: profile, saved: true })
    return profile
  }
  const joined = ALLERGENS.filter((code) => profile.includes(code) || local.codes.includes(code))
  await saveFilter(api, storage, joined, true)
  return joined
}
