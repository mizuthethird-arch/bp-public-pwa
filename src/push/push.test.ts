import { describe, expect, it, vi } from 'vitest'
import {
  browserDeps,
  currentEnv,
  disablePush,
  enablePush,
  supportOf,
  urlBase64ToBytes,
  type PushDeps,
  type PushEnv,
} from './push'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'

const full: PushEnv = {
  userAgent: ANDROID,
  maxTouchPoints: 5,
  standalone: false,
  serviceWorker: true,
  pushManager: true,
  notification: true,
}

describe('supportOf', () => {
  it('is ready on Android Chrome', () => {
    expect(supportOf(full)).toBe('ready')
  })

  it('asks an iPhone Safari tab that is not installed to add the page to the home screen', () => {
    expect(supportOf({ ...full, userAgent: IPHONE, pushManager: false, notification: false })).toBe(
      'needs_install',
    )
  })

  it('treats an iPad that looks like a Mac the same way', () => {
    expect(supportOf({ ...full, userAgent: IPAD_AS_MAC, maxTouchPoints: 5 })).toBe('needs_install')
  })

  it('is ready on an installed iPhone app', () => {
    expect(supportOf({ ...full, userAgent: IPHONE, standalone: true })).toBe('ready')
  })

  it('keeps a Mac desktop with no touch as a normal browser', () => {
    expect(supportOf({ ...full, userAgent: IPAD_AS_MAC, maxTouchPoints: 0 })).toBe('ready')
  })

  it.each(['serviceWorker', 'pushManager', 'notification'] as const)(
    'is unsupported without %s',
    (missing) => {
      expect(supportOf({ ...full, [missing]: false })).toBe('unsupported')
    },
  )
})

describe('currentEnv and browserDeps', () => {
  it('reads what the browser offers', () => {
    const env = currentEnv()
    expect(env.userAgent).toBe(navigator.userAgent)
    expect(env.standalone).toBe(false)
    expect(typeof env.serviceWorker).toBe('boolean')
  })

  it('reads the iOS standalone flag', () => {
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
    expect(currentEnv().standalone).toBe(true)
    Reflect.deleteProperty(navigator, 'standalone')
  })

  it('wires the browser fetch, permission prompt and service worker', async () => {
    vi.stubGlobal('Notification', { requestPermission: () => Promise.resolve('granted') })
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: 1 }, configurable: true })
    const deps = browserDeps()
    expect(await deps.requestPermission()).toBe('granted')
    expect(deps.serviceWorker).toBe(navigator.serviceWorker)
    await deps.sleep(0)
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)
    await deps.fetcher('/x', { method: 'GET' })
    expect(fetchMock).toHaveBeenCalledWith('/x', { method: 'GET' })
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'serviceWorker')
  })
})

describe('urlBase64ToBytes', () => {
  it('decodes url-safe base64 without padding', () => {
    expect([...urlBase64ToBytes('AQID')]).toEqual([1, 2, 3])
    expect([...urlBase64ToBytes('-_8')]).toEqual([251, 255])
  })
})

function makeDeps(overrides: Partial<PushDeps> = {}, answers: Response[] = []) {
  const subscription = {
    toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }),
  }
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(null),
    subscribe: vi.fn().mockResolvedValue(subscription),
  }
  const queue = [...answers]
  const fetcher = vi.fn((url: string) =>
    Promise.resolve(
      url.endsWith('/vapid-key')
        ? Response.json({ public_key: 'AQID' })
        : (queue.shift() ?? Response.json({ id: 'sub-1', expires_at: null }, { status: 201 })),
    ),
  )
  const deps: PushDeps = {
    fetcher: fetcher as unknown as typeof fetch,
    requestPermission: vi.fn().mockResolvedValue('granted'),
    serviceWorker: {
      register: vi.fn().mockResolvedValue({ pushManager }),
      ready: Promise.resolve({ pushManager }),
    } as unknown as ServiceWorkerContainer,
    sleep: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
  return { deps, fetcher, pushManager }
}

const guest = { kind: 'guest', order_id: 'o-1', tracking_token: 'a'.repeat(32) } as const

describe('enablePush', () => {
  it('asks permission first, registers the worker, subscribes and sends the subscription with the order proof', async () => {
    const { deps, fetcher, pushManager } = makeDeps()
    const outcome = await enablePush(deps, guest, 'gl')
    expect(outcome).toEqual({ ok: true, id: 'sub-1' })
    expect(deps.requestPermission).toHaveBeenCalledOnce()
    expect(deps.serviceWorker.register).toHaveBeenCalledWith('/sw.js')
    expect([
      ...(pushManager.subscribe.mock.calls[0]?.[0].applicationServerKey as Uint8Array),
    ]).toEqual([1, 2, 3])
    const call = fetcher.mock.calls.find(
      ([url]) => url === '/api/v1/push/subscriptions',
    ) as unknown as [string, RequestInit]
    const init = call[1]
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({
      ...guest,
      locale: 'gl',
      subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } },
    })
  })

  it('reuses a browser subscription that already exists', async () => {
    const { deps, pushManager } = makeDeps()
    pushManager.getSubscription.mockResolvedValue({
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/old',
        keys: { p256dh: 'p', auth: 'a' },
      }),
    })
    expect(await enablePush(deps, { kind: 'customer' }, 'es')).toEqual({ ok: true, id: 'sub-1' })
    expect(pushManager.subscribe).not.toHaveBeenCalled()
  })

  it.each(['denied', 'default'] as const)(
    'does nothing more when the permission is %s',
    async (permission) => {
      const { deps, fetcher } = makeDeps({
        requestPermission: vi.fn().mockResolvedValue(permission),
      })
      expect(await enablePush(deps, { kind: 'staff' }, 'es')).toEqual({
        ok: false,
        reason: 'denied',
      })
      expect(fetcher).not.toHaveBeenCalled()
    },
  )

  it('retries a guest subscribe that answers 404 while notify learns the order', async () => {
    const notFound = () => Response.json({ error: { code: 'not_found' } }, { status: 404 })
    const { deps, fetcher } = makeDeps({}, [notFound(), notFound()])
    expect(await enablePush(deps, guest, 'es')).toEqual({ ok: true, id: 'sub-1' })
    expect(deps.sleep).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/v1/push/subscriptions')).toHaveLength(
      3,
    )
  })

  it('gives up after the retries when the order stays unknown', async () => {
    const answers = Array.from({ length: 10 }, () => Response.json({}, { status: 404 }))
    const { deps } = makeDeps({}, answers)
    expect(await enablePush(deps, guest, 'es')).toEqual({ ok: false, reason: 'failed' })
  })

  it('does not retry a customer or staff 404, nor another error', async () => {
    const { deps, fetcher } = makeDeps({}, [Response.json({}, { status: 403 })])
    expect(await enablePush(deps, { kind: 'staff' }, 'es')).toEqual({ ok: false, reason: 'failed' })
    expect(deps.sleep).not.toHaveBeenCalled()
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/v1/push/subscriptions')).toHaveLength(
      1,
    )
  })

  it('fails when the key cannot be read, the worker cannot register or the network is down', async () => {
    const noKey = makeDeps()
    noKey.fetcher.mockResolvedValueOnce(Response.json({}, { status: 500 }))
    expect(await enablePush(noKey.deps, { kind: 'staff' }, 'es')).toEqual({
      ok: false,
      reason: 'failed',
    })

    const noWorker = makeDeps()
    vi.mocked(noWorker.deps.serviceWorker.register).mockRejectedValue(new Error('x'))
    expect(await enablePush(noWorker.deps, { kind: 'staff' }, 'es')).toEqual({
      ok: false,
      reason: 'failed',
    })

    const offline = makeDeps()
    offline.fetcher.mockRejectedValue(new Error('offline'))
    expect(await enablePush(offline.deps, { kind: 'staff' }, 'es')).toEqual({
      ok: false,
      reason: 'failed',
    })
  })

  it('fails when the answer has no id', async () => {
    const { deps } = makeDeps({}, [Response.json({}, { status: 201 })])
    expect(await enablePush(deps, { kind: 'staff' }, 'es')).toEqual({ ok: false, reason: 'failed' })
  })
})

describe('disablePush', () => {
  it('deletes the subscription and says whether it worked', async () => {
    const { deps, fetcher } = makeDeps({}, [new Response(null, { status: 204 })])
    expect(await disablePush(deps, 'sub-1')).toBe(true)
    expect(fetcher).toHaveBeenCalledWith('/api/v1/push/subscriptions/sub-1', { method: 'DELETE' })
  })

  it('treats a 404 as already gone and any other failure as not done', async () => {
    expect(await disablePush(makeDeps({}, [new Response(null, { status: 404 })]).deps, 'x')).toBe(
      true,
    )
    expect(await disablePush(makeDeps({}, [new Response(null, { status: 500 })]).deps, 'x')).toBe(
      false,
    )
    const offline = makeDeps()
    offline.fetcher.mockRejectedValue(new Error('offline'))
    expect(await disablePush(offline.deps, 'x')).toBe(false)
  })
})
