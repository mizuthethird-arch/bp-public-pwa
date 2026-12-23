import { MAX_QTY } from './checkout'
import { formatPrice } from './format'

/** Keeps the add button of a dish page on the size, the options and the quantity chosen, and says when the dish was added. */
export function attachDishOrder(root: HTMLElement, win: Window): void {
  const button = root.querySelector('button[data-add]') as HTMLButtonElement
  const quantity = root.querySelector('[data-quantity]') as HTMLElement
  const total = root.querySelector('[data-total]') as HTMLElement
  const added = root.querySelector('[data-added]') as HTMLElement

  const refresh = (): void => {
    const size = root.querySelector<HTMLInputElement>('input[data-size]:checked')
    if (size !== null) {
      button.dataset['add'] = size.value
      button.dataset['name'] = size.dataset['name']
      button.dataset['price'] = size.dataset['price']
    }
    const options = [...root.querySelectorAll<HTMLInputElement>('[data-group] input:checked')]
    const extra = options.reduce((sum, option) => sum + Number(option.dataset['price']), 0)
    const count = Number(button.dataset['count'])
    quantity.textContent = String(count)
    total.textContent = formatPrice((Number(button.dataset['price']) + extra) * count)
  }

  root.addEventListener('change', refresh)
  root.addEventListener('click', (event) => {
    const step = (event.target as Element).closest<HTMLElement>('button[data-step]')
    if (step === null) return
    const count = Number(button.dataset['count']) + Number(step.dataset['step'])
    button.dataset['count'] = String(Math.min(MAX_QTY, Math.max(1, count)))
    refresh()
  })
  root.ownerDocument.addEventListener('bp-menu', refresh)
  win.addEventListener('bp-cart', () => {
    added.hidden = false
  })
}
