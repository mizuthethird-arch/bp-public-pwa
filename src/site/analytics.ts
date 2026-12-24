import { readCart } from './checkout'
import { langOf } from './lang'

export type Step =
  'page_view' | 'menu_view' | 'product_view' | 'cart_add' | 'checkout_start' | 'order_placed'

const STEP_EVENT = 'bp-step'
const MAX_ERRORS = 5

/** Tells the page counter that the visitor reached a step of the order. */
export function reachStep(win: Window, step: Step): void {
  win.dispatchEvent(new CustomEvent(STEP_EVENT, { detail: step }))
}

/** The path the counter accepts: lower case, without index.html or other characters. */
export const pageOf = (path: string): string =>
  path
    .toLowerCase()
    .replace(/index\.html$/, '')
    .replace(/[^a-z0-9/-]/g, '')
    .slice(0, 100)

/** The steps a page counts by itself when it opens. */
export function stepsOf(path: string, hasCart: boolean): Step[] {
  const [section, detail] = path
    .replace(/^\/(gl|en|pt)(?=\/|$)/, '')
    .split('/')
    .filter(Boolean)
  if (section === 'carta') return ['page_view', detail === undefined ? 'menu_view' : 'product_view']
  if (section === 'pedir' && hasCart) return ['page_view', 'checkout_start']
  return ['page_view']
}

/** Counts the steps of the visit and sends the errors of the page, without cookies or anything that names the visitor. */
export function attachAnalytics(win: Window & typeof globalThis): void {
  const page = pageOf(win.location.pathname)
  const send = (path: string, body: object): void => {
    win
      .fetch(`/api/v1/analytics/${path}`, {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      .catch(() => undefined)
  }
  const count = (name: Step): void =>
    send('events', { name, page, lang: langOf(win.document.documentElement.lang) })

  let errors = 0
  const report = (error: unknown): void => {
    errors += 1
    if (errors > MAX_ERRORS) return
    const { message, stack } = error instanceof win.Error ? error : new win.Error(String(error))
    send('errors', {
      app: 'public',
      message: (message || 'error').slice(0, 300),
      stack: (stack ?? '').slice(0, 3000),
      page,
    })
  }

  win.addEventListener('error', (event) => report(event.error ?? event.message))
  win.addEventListener('unhandledrejection', (event) => report(event.reason))
  win.addEventListener(STEP_EVENT, (event) => count((event as CustomEvent<Step>).detail))
  for (const step of stepsOf(page, readCart(win.sessionStorage).length > 0)) count(step)
}
