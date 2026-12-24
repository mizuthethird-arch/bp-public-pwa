import { afterEach, describe, expect, it, vi } from 'vitest'
import { attachAnalytics, pageOf, reachStep, stepsOf } from './analytics'

const CART = '[{"variant_id":"v-1","name":"Pulpo","price_cents":100,"qty":1}]'

/** A window of its own, so no listener outlives its test. */
function visit(path = '/carta', cart: string | null = null) {
  const listeners = new EventTarget()
  const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(new Response()),
  )
  const win = {
    location: { pathname: path },
    document: { documentElement: { lang: 'gl' } },
    sessionStorage: { getItem: () => cart },
    fetch: fetcher,
    Error,
    addEventListener: listeners.addEventListener.bind(listeners),
    dispatchEvent: listeners.dispatchEvent.bind(listeners),
  } as unknown as Window & typeof globalThis
  const sent = () =>
    fetcher.mock.calls.map(([url, init]) => ({
      url,
      body: JSON.parse(init.body as string) as Record<string, string>,
    }))
  return { win, fetcher, sent }
}

const raise = (win: Window, type: string, fields: object) =>
  win.dispatchEvent(Object.assign(new Event(type), fields))

afterEach(() => vi.restoreAllMocks())

describe('the steps of a page', () => {
  it.each([
    ['/', false, ['page_view']],
    ['/gl/', false, ['page_view']],
    ['/carta', false, ['page_view', 'menu_view']],
    ['/en/carta/', false, ['page_view', 'menu_view']],
    ['/pt/carta/p-1', false, ['page_view', 'product_view']],
    ['/pedir', true, ['page_view', 'checkout_start']],
    ['/pedir', false, ['page_view']],
  ])('%s with a cart %s counts %j', (path, hasCart, steps) => {
    expect(stepsOf(path, hasCart)).toEqual(steps)
  })

  it('keeps only what the counter accepts in a path', () => {
    expect(pageOf('/Carta/index.html')).toBe('/carta/')
    expect(pageOf('/x?email=a@b.c')).toBe('/xemailabc')
    expect(pageOf(`/${'a'.repeat(200)}`)).toHaveLength(100)
  })
})

describe('the page counter', () => {
  it('sends the steps of the page and those it hears, without cookies', () => {
    const { win, fetcher, sent } = visit('/pedir', CART)
    attachAnalytics(win)
    reachStep(win, 'order_placed')
    expect(sent().map(({ url, body }) => [url, body['name']])).toEqual([
      ['/api/v1/analytics/events', 'page_view'],
      ['/api/v1/analytics/events', 'checkout_start'],
      ['/api/v1/analytics/events', 'order_placed'],
    ])
    expect(sent()[0]?.body).toEqual({ name: 'page_view', page: '/pedir', lang: 'gl' })
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ credentials: 'omit', keepalive: true })
  })

  it('goes on when the counter does not answer', async () => {
    const { win, fetcher } = visit()
    fetcher.mockRejectedValue(new Error('offline'))
    expect(() => attachAnalytics(win)).not.toThrow()
    await Promise.resolve()
  })

  it('reports the errors of the page, cut to size, and at most five', () => {
    const { win, sent } = visit()
    attachAnalytics(win)
    const long = new Error('x'.repeat(400))
    long.stack = 's'.repeat(4000)
    raise(win, 'error', { error: long })
    raise(win, 'error', { error: null, message: 'Script error.' })
    raise(win, 'unhandledrejection', { reason: 'rejected' })
    const bare = new Error('')
    Object.defineProperty(bare, 'stack', { value: undefined })
    raise(win, 'error', { error: bare })
    for (let count = 0; count < 5; count += 1) raise(win, 'error', { error: new Error('again') })

    const errors = sent().filter(({ url }) => url === '/api/v1/analytics/errors')
    expect(errors).toHaveLength(5)
    expect(errors[0]?.body).toEqual({
      app: 'public',
      message: 'x'.repeat(300),
      stack: 's'.repeat(3000),
      page: '/carta',
    })
    expect(errors.slice(1, 4).map(({ body }) => body['message'])).toEqual([
      'Script error.',
      'rejected',
      'error',
    ])
    expect(errors[3]?.body['stack']).toBe('')
  })
})
