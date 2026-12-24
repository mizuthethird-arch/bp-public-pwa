export type Result<T> = { ok: true; value: T } | { ok: false; status: number; code: string }

export interface Profile {
  id: string
  email: string
  display_name: string | null
  phone?: string | null
}

export interface Preferences {
  notify_ready: boolean
  preferred_payment: 'at_pickup' | 'card'
  language: ApiLang
  allergen_filter: string[]
}

export interface Consent {
  kind: 'privacy' | 'marketing' | 'push'
  granted: boolean
}

export interface OrderSummary {
  id: string
  number: string
  status: string
  placed_at: string
  total_cents: number
  items_summary: string
}

export interface RepeatAnswer {
  items: {
    variant_id: string
    name: string
    qty: number
    unit_price_cents: number
    modifiers?: { id: string; name: string }[]
  }[]
  dropped: { variant_id: string; name: string; reason: string }[]
}

import type { ApiLang } from '../site/lang'
import { POLICY_VERSION } from '../site/legal'

export interface SavedCard {
  id: string
  brand: string
  last4: string
  created_at: string
}

export { POLICY_VERSION }

const CSRF_URL = '/api/v1/staff/auth/csrf'
const UNSAFE = new Set(['POST', 'PATCH', 'DELETE'])

/** The value of the double-submit cookie, whatever prefix the stack gives its name. */
export function csrfToken(cookies: string): string {
  return /(?:^|;\s*)[^=;]*bp_csrf=([^;]*)/.exec(cookies)?.[1] ?? ''
}

/** Calls the account API through the gateway with the CSRF pair on writes, and never throws. */
export function createApi(fetcher: typeof fetch, doc: Pick<Document, 'cookie'>) {
  async function call<T>(method: string, url: string, body?: unknown): Promise<Result<T>> {
    try {
      const headers: Record<string, string> = {}
      if (UNSAFE.has(method)) {
        if (csrfToken(doc.cookie) === '') await fetcher(CSRF_URL, { cache: 'no-store' })
        headers['X-CSRF-Token'] = csrfToken(doc.cookie)
      }
      if (body !== undefined) headers['Content-Type'] = 'application/json'
      const response = await fetcher(url, {
        method,
        cache: 'no-store',
        credentials: 'same-origin',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const text = await response.text()
      const json = (text === '' ? {} : JSON.parse(text)) as T & { error?: { code?: string } }
      if (response.ok) return { ok: true, value: json }
      return { ok: false, status: response.status, code: json.error?.code ?? 'error' }
    } catch {
      return { ok: false, status: 0, code: 'network' }
    }
  }

  return {
    register: (email: string, password: string, name: string, marketing: boolean, locale: string) =>
      call<{ user: Profile }>('POST', '/api/v1/auth/register', {
        email,
        password,
        display_name: name,
        consents: { terms: true, marketing },
        locale,
      }),
    login: (email: string, password: string) =>
      call<{ user: Profile }>('POST', '/api/v1/auth/login', { email, password }),
    forgot: (email: string) => call<object>('POST', '/api/v1/auth/password/forgot', { email }),
    reset: (token: string, password: string) =>
      call<object>('POST', '/api/v1/auth/password/reset', { token, password }),
    logout: () => call<object>('POST', '/api/v1/auth/logout'),
    me: () => call<Profile>('GET', '/api/v1/me'),
    updateMe: (changes: { display_name?: string; phone?: string | null; email?: string }) =>
      call<Profile | { status: string; pending_email: string }>('PATCH', '/api/v1/me', changes),
    preferences: () => call<Preferences>('GET', '/api/v1/me/preferences'),
    updatePreferences: (changes: Partial<Preferences>) =>
      call<Preferences>('PATCH', '/api/v1/me/preferences', changes),
    consents: () => call<{ consents: Consent[] }>('GET', '/api/v1/me/consents'),
    setConsent: (kind: Consent['kind'], granted: boolean) =>
      call<Consent>('POST', '/api/v1/me/consents', {
        kind,
        granted,
        policy_version: POLICY_VERSION,
        source: 'account',
      }),
    orders: () => call<{ data: OrderSummary[] }>('GET', '/api/v1/me/orders'),
    repeat: (id: string) =>
      call<RepeatAnswer>('POST', `/api/v1/me/orders/${encodeURIComponent(id)}/repeat`),
    requestExport: () => call<object>('POST', '/api/v1/me/data-export'),
    deleteAccount: () => call<object>('DELETE', '/api/v1/me'),
    joinWaitlist: (contact: string, locale: ApiLang) =>
      call<object>('POST', '/api/v1/waitlist', { contact, locale, consent: true }),
    cards: () => call<{ payment_methods: SavedCard[] }>('GET', '/api/v1/me/payment-methods'),
    addCard: () =>
      call<{ setup_id: string; redirect_url: string }>('POST', '/api/v1/me/payment-methods/setup'),
    removeCard: (id: string) =>
      call<object>('DELETE', `/api/v1/me/payment-methods/${encodeURIComponent(id)}`),
  }
}

export type AccountApi = ReturnType<typeof createApi>
