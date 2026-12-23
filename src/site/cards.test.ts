import { beforeEach, describe, expect, it } from 'vitest'
import { applyFilter } from './allergen-filter'
import { refreshCards } from './cards'
import { attachSearch } from './islands'

const NAMES = { gluten: 'Gluten', leche: 'Lácteos' }

const hiddenIds = () =>
  [...document.querySelectorAll<HTMLElement>('[id^="p-"]')]
    .filter((card) => card.hidden)
    .map((card) => card.id)
const isHidden = (id: string) => (document.getElementById(id) as HTMLElement).hidden
const noResults = () => document.querySelector('[data-no-results]')

function type(value: string): void {
  const input = document.querySelector('input') as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input'))
}

beforeEach(() => {
  document.body.innerHTML = `
    <form data-island="search" data-empty="No hay platos con esa búsqueda."><input type="search" /></form>
    <section data-category id="raciones">
      <article id="p-1" data-dish="p-1" data-allergens="gluten" data-traces="">Croquetas</article>
      <article id="p-2" data-dish="p-2" data-allergens="" data-traces="">Pimientos</article>
    </section>
    <section data-category id="postres">
      <article id="p-3" data-dish="p-3" data-allergens="leche" data-traces="">Crema</article>
    </section>`
  attachSearch(document)
})

describe('refreshCards', () => {
  it('hides the excluded cards and the categories left empty, without a search message', () => {
    document.getElementById('p-3')?.setAttribute('data-excluded', '')
    refreshCards(document)
    expect(hiddenIds()).toEqual(['p-3'])
    expect(isHidden('postres')).toBe(true)
    expect(isHidden('raciones')).toBe(false)
    expect(noResults()).toBeNull()
    document.getElementById('p-3')?.removeAttribute('data-excluded')
    refreshCards(document)
    expect(document.querySelectorAll('[hidden]')).toHaveLength(0)
  })

  it('hides the cards that do not match the search box', () => {
    ;(document.querySelector('input') as HTMLInputElement).value = ' CRÓQ '
    refreshCards(document)
    expect(hiddenIds()).toEqual(['p-2', 'p-3'])
  })

  it('says there are no results once, and only for a search', () => {
    applyFilter(document, ['gluten'], NAMES)
    type('croquetas')
    type('croqueta')
    expect(document.querySelectorAll('[data-no-results]')).toHaveLength(1)
    expect(noResults()?.textContent).toBe('No hay platos con esa búsqueda.')
    type('')
    expect(noResults()).toBeNull()
    for (const card of document.querySelectorAll('[data-dish]'))
      card.toggleAttribute('data-excluded', true)
    refreshCards(document)
    expect(noResults()).toBeNull()
  })

  it('works on a page without a search box', () => {
    document.querySelector('form')?.remove()
    document.getElementById('p-1')?.setAttribute('data-excluded', '')
    refreshCards(document)
    expect(hiddenIds()).toEqual(['p-1'])
  })
})

describe('the search with the allergen filter', () => {
  const filter = (...codes: string[]) => applyFilter(document, codes, NAMES)

  it('gives the same cards in any order', () => {
    type('cr')
    filter('gluten')
    expect(hiddenIds()).toEqual(['p-1', 'p-2'])
    type('')
    filter()
    filter('gluten')
    type('cr')
    expect(hiddenIds()).toEqual(['p-1', 'p-2'])
  })

  it('never brings back an excluded dish when the search is cleared', () => {
    filter('gluten')
    type('zzz')
    type('')
    expect(hiddenIds()).toEqual(['p-1'])
  })

  it('keeps the search when the filter is cleared', () => {
    type('crema')
    filter('leche')
    expect(noResults()).not.toBeNull()
    filter()
    expect(hiddenIds()).toEqual(['p-1', 'p-2'])
    expect(noResults()).toBeNull()
  })
})
