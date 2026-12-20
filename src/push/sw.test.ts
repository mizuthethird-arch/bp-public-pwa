import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

type Handler = (event: Record<string, unknown>) => void

function loadWorker(windows: { url: string; focus: () => unknown }[] = []) {
  const handlers: Record<string, Handler> = {}
  const showNotification = vi.fn().mockResolvedValue(undefined)
  const openWindow = vi.fn().mockResolvedValue(undefined)
  const self = {
    addEventListener: (type: string, handler: Handler) => (handlers[type] = handler),
    registration: { showNotification },
    location: { origin: 'https://bp.localhost' },
    clients: { matchAll: vi.fn().mockResolvedValue(windows), openWindow },
  }
  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, URL })
  return { handlers, showNotification, openWindow }
}

describe('service worker', () => {
  it('shows the pushed text with the order link', () => {
    const { handlers, showNotification } = loadWorker()
    const waitUntil = vi.fn()
    const payload = {
      title: 'Bar Praza',
      body: 'Tu pedido #45 está listo',
      tag: 'order-1',
      url: '/pedido?id=1',
    }
    handlers['push']?.({ data: { json: () => payload }, waitUntil })
    expect(showNotification).toHaveBeenCalledWith('Bar Praza', {
      body: 'Tu pedido #45 está listo',
      tag: 'order-1',
      icon: '/brand/logo-praza.png',
      data: { url: '/pedido?id=1' },
    })
    expect(waitUntil).toHaveBeenCalledOnce()
  })

  it('shows a plain notice when the push has no data', () => {
    const { handlers, showNotification } = loadWorker()
    handlers['push']?.({ data: null, waitUntil: vi.fn() })
    expect(showNotification).toHaveBeenCalledWith(
      'Bar Praza',
      expect.objectContaining({ body: '', data: { url: '/' } }),
    )
  })

  it('opens the order on click, or focuses the tab that already shows it', async () => {
    const closed = vi.fn()
    const first = loadWorker()
    const waits: Promise<unknown>[] = []
    first.handlers['notificationclick']?.({
      notification: { close: closed, data: { url: '/pedido?id=1' } },
      waitUntil: (promise: Promise<unknown>) => waits.push(promise),
    })
    await Promise.all(waits)
    expect(closed).toHaveBeenCalled()
    expect(first.openWindow).toHaveBeenCalledWith('https://bp.localhost/pedido?id=1')

    const focus = vi.fn()
    const second = loadWorker([{ url: 'https://bp.localhost/pedido?id=1', focus }])
    const more: Promise<unknown>[] = []
    second.handlers['notificationclick']?.({
      notification: { close: vi.fn(), data: { url: '/pedido?id=1' } },
      waitUntil: (promise: Promise<unknown>) => more.push(promise),
    })
    await Promise.all(more)
    expect(focus).toHaveBeenCalled()
    expect(second.openWindow).not.toHaveBeenCalled()
  })
})
