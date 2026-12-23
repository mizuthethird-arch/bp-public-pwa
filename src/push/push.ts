import type { ApiLang } from '../site/lang'

export type Support = 'ready' | 'needs_install' | 'unsupported'

export interface PushEnv {
  userAgent: string
  maxTouchPoints: number
  standalone: boolean
  serviceWorker: boolean
  pushManager: boolean
  notification: boolean
}

export type PushTarget =
  | { kind: 'guest'; order_id: string; tracking_token: string }
  | { kind: 'customer' }
  | { kind: 'staff' }

export type Outcome = { ok: true; id: string } | { ok: false; reason: 'denied' | 'failed' }

export interface PushDeps {
  fetcher: typeof fetch
  requestPermission: () => Promise<NotificationPermission>
  serviceWorker: ServiceWorkerContainer
  sleep: (ms: number) => Promise<void>
}

const SUBSCRIPTIONS = '/api/v1/push/subscriptions'
const KEY_URL = '/api/v1/push/vapid-key'
const RETRIES = 6
const RETRY_MS = 1000

/** Whether this browser can get a push now, needs the app installed first (iPhone and iPad Safari), or cannot. */
export function supportOf(env: PushEnv): Support {
  const ios =
    /iPhone|iPad|iPod/.test(env.userAgent) ||
    (/Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1)
  if (ios && !env.standalone) return 'needs_install'
  return env.serviceWorker && env.pushManager && env.notification ? 'ready' : 'unsupported'
}

/** What this browser offers for push. */
export function currentEnv(): PushEnv {
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    serviceWorker: 'serviceWorker' in navigator,
    pushManager: 'PushManager' in window,
    notification: 'Notification' in window,
  }
}

/** The real browser pieces the push client needs. */
export function browserDeps(): PushDeps {
  return {
    fetcher: (input, init) => fetch(input, init),
    requestPermission: () => Notification.requestPermission(),
    serviceWorker: navigator.serviceWorker,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }
}

/** Decodes the url-safe base64 key the browser needs to subscribe. */
export function urlBase64ToBytes(value: string): Uint8Array {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/')
  const raw = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

async function browserSubscription(deps: PushDeps): Promise<PushSubscriptionJSON> {
  const key = (await (await deps.fetcher(KEY_URL)).json()) as { public_key?: string }
  if (key.public_key === undefined) throw new Error('no key')
  await deps.serviceWorker.register('/sw.js')
  const registration = await deps.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToBytes(key.public_key) as BufferSource,
    }))
  return subscription.toJSON()
}

async function sendToNotify(deps: PushDeps, body: string, retry: boolean): Promise<string | null> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await deps.fetcher(SUBSCRIPTIONS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    if (response.status === 404 && retry && attempt < RETRIES) {
      await deps.sleep(RETRY_MS)
      continue
    }
    if (!response.ok) return null
    return ((await response.json()) as { id?: string }).id ?? null
  }
}

/**
 * Asks permission (call it straight from a tap), subscribes this browser and registers it with notify.
 * A guest order may be unknown to notify for a moment after checkout, so a 404 is retried.
 */
export async function enablePush(
  deps: PushDeps,
  target: PushTarget,
  locale: ApiLang,
): Promise<Outcome> {
  if ((await deps.requestPermission()) !== 'granted') return { ok: false, reason: 'denied' }
  try {
    const subscription = await browserSubscription(deps)
    const body = JSON.stringify({ ...target, locale, subscription })
    const id = await sendToNotify(deps, body, target.kind === 'guest')
    return id === null ? { ok: false, reason: 'failed' } : { ok: true, id }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}

/** Removes this device from notify. A subscription that is already gone counts as removed. */
export async function disablePush(deps: PushDeps, id: string): Promise<boolean> {
  try {
    const response = await deps.fetcher(`${SUBSCRIPTIONS}/${id}`, { method: 'DELETE' })
    return response.ok || response.status === 404
  } catch {
    return false
  }
}
