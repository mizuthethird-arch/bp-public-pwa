import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { BundleCard } from './BundleCard'
import { DishChoices } from './Choices'
import { TEXTS } from './texts'
import type { Bundle, Lang, Menu } from './types'
import { versionOf } from './version'

let drawn = 0

/** Draws a part of the page. The prefix keeps the names of its radio groups apart from the others. */
function draw(doc: Document, part: ReactNode): Element {
  drawn += 1
  const box = doc.createElement('div')
  const root = createRoot(box, { identifierPrefix: `live-${String(drawn)}-` })
  flushSync(() => root.render(part))
  return box.firstElementChild as Element
}

/** Puts the combos and the options of the live menu on the page. What did not change is not drawn again. */
export function createLiveMenu(doc: Document, lang: Lang): (menu: Menu) => void {
  const texts = TEXTS[lang]

  const showBundles = (bundles: Bundle[]): void => {
    const section = doc.querySelector<HTMLElement>('[data-bundles]')
    const tab = doc.querySelector<HTMLElement>('a[href="#carta-menus"]')
    if (section === null || tab === null) return
    const grid = section.querySelector('.dgrid') as HTMLElement
    const old = new Map([...grid.children].map((card) => [card.getAttribute('data-dish'), card]))
    const cards = bundles.map((bundle) => {
      const card = old.get(bundle.id)
      const isSame = card?.getAttribute('data-version') === versionOf(bundle)
      return card !== undefined && isSame
        ? card
        : draw(doc, <BundleCard bundle={bundle} lang={lang} texts={texts} />)
    })
    const isSameList =
      cards.length === grid.children.length && cards.every((card, at) => card === grid.children[at])
    if (!isSameList) grid.replaceChildren(...cards)
    const count = tab.querySelector('small') as HTMLElement
    count.textContent = String(bundles.length)
    section.hidden = bundles.length === 0
    tab.hidden = bundles.length === 0
  }

  return ({ categories, bundles }) => {
    if (bundles !== undefined) showBundles(bundles)
    const dishes = new Map(
      categories.flatMap((category) => category.items).map((dish) => [dish.id, dish]),
    )
    for (const place of doc.querySelectorAll<HTMLElement>('[data-choices]')) {
      const card = place.closest<HTMLElement>('[data-dish]')
      const groups = dishes.get(card?.dataset['dish'] ?? '')?.modifier_groups
      if (groups === undefined || place.dataset['version'] === versionOf(groups)) continue
      place.replaceWith(draw(doc, <DishChoices groups={groups} texts={texts} />))
    }
  }
}
