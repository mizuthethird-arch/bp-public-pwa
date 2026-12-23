/** Lower case without accents, so "polbo" finds "Pólbo" and "albarino" finds "Albariño". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** Hides the dishes that the allergen filter excludes or the search does not find, and the empty categories. */
export function refreshCards(doc: Document): void {
  const form = doc.querySelector<HTMLElement>('[data-island="search"]')
  const wanted = normalize(form?.querySelector('input')?.value.trim() ?? '')
  for (const card of doc.querySelectorAll<HTMLElement>('[data-dish]')) {
    const isFound = normalize(card.textContent).includes(wanted)
    card.hidden = card.hasAttribute('data-excluded') || !isFound
  }
  for (const category of doc.querySelectorAll<HTMLElement>('[data-category]')) {
    category.hidden = category.querySelector('[data-dish]:not([hidden])') === null
  }
  doc.querySelector('[data-no-results]')?.remove()
  if (form === null || wanted === '') return
  if (doc.querySelector('[data-dish]:not([hidden])') !== null) return
  const none = doc.createElement('p')
  none.className = 'empty'
  none.setAttribute('data-no-results', '')
  none.textContent = form.dataset['empty'] as string
  form.after(none)
}
