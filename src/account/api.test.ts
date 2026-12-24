import { describe, expect, it, vi } from 'vitest'
import { createApi, csrfToken, POLICY_VERSION } from './api'
import { accountUrl, clearCustomerData, safeReturn, signInUrl } from './session'
import { ACCOUNT_TEXTS, errorText } from './texts'

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status })

function setup(cookie = '__Host-bp_csrf=tok-1', answer: Response = json(200, {})) {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(answer)
  const doc = { cookie }
  return { fetcher, doc, api: createApi(fetcher, doc) }
}

const sent = (fetcher: ReturnType<typeof vi.fn>, call = 0) => {
  const [url, init] = fetcher.mock.calls[call] as [string, RequestInit]
  return {
    url,
    method: init.method,
    headers: init.headers as Record<string, string>,
    body: init.body === undefined ? undefined : (JSON.parse(init.body as string) as unknown),
  }
}

describe('csrfToken', () => {
  it('reads the cookie whatever its prefix, keeps an equals sign and answers empty without it', () => {
    expect(csrfToken('a=1; __Host-bp_csrf=x=y')).toBe('x=y')
    expect(csrfToken('bp_csrf=z')).toBe('z')
    expect(csrfToken('other=1')).toBe('')
    expect(csrfToken('')).toBe('')
  })
})

describe('createApi', () => {
  it('reads without the CSRF header and without cache', async () => {
    const { fetcher, api } = setup('', json(200, { id: 'u1', email: 'a@b.es' }))
    expect(await api.me()).toEqual({ ok: true, value: { id: 'u1', email: 'a@b.es' } })
    expect(fetcher).toHaveBeenCalledTimes(1)
    const call = sent(fetcher)
    expect(call).toMatchObject({ url: '/api/v1/me', method: 'GET', headers: {} })
    expect((fetcher.mock.calls[0]?.[1] as RequestInit).cache).toBe('no-store')
  })

  it('sends the CSRF pair on a write with the body as JSON', async () => {
    const { fetcher, api } = setup()
    await api.login('a@b.es', 'secret-123')
    expect(sent(fetcher)).toEqual({
      url: '/api/v1/auth/login',
      method: 'POST',
      headers: { 'X-CSRF-Token': 'tok-1', 'Content-Type': 'application/json' },
      body: { email: 'a@b.es', password: 'secret-123' },
    })
  })

  it('asks for the CSRF cookie first when the browser has none', async () => {
    const doc = { cookie: '' }
    const fetcher = vi.fn<typeof fetch>().mockImplementation((url) => {
      if (url === '/api/v1/staff/auth/csrf') doc.cookie = 'bp_csrf=fresh'
      return Promise.resolve(json(204, undefined))
    })
    const answer = await createApi(fetcher, doc).logout()
    expect(answer).toEqual({ ok: true, value: {} })
    expect(fetcher.mock.calls[0]?.[0]).toBe('/api/v1/staff/auth/csrf')
    expect(sent(fetcher, 1).headers).toEqual({ 'X-CSRF-Token': 'fresh' })
  })

  it('answers the status and code of a refusal, a general code without one and network on a throw', async () => {
    expect(
      await setup(undefined, json(401, { error: { code: 'invalid_credentials' } })).api.login(
        'a',
        'b',
      ),
    ).toEqual({ ok: false, status: 401, code: 'invalid_credentials' })
    expect(await setup(undefined, json(500, {})).api.me()).toEqual({
      ok: false,
      status: 500,
      code: 'error',
    })
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'))
    expect(await createApi(fetcher, { cookie: '' }).me()).toEqual({
      ok: false,
      status: 0,
      code: 'network',
    })
  })

  it('calls every account route with its method and body', async () => {
    const { fetcher, api } = setup()
    await api.register('a@b.es', 'pw', 'Ana', true, 'gl')
    await api.forgot('a@b.es')
    await api.reset('t', 'new-pw')
    await api.updateMe({ display_name: 'Ana' })
    await api.preferences()
    await api.updatePreferences({ notify_ready: true })
    await api.consents()
    await api.setConsent('marketing', false)
    await api.orders()
    await api.repeat('o/1')
    await api.requestExport()
    await api.deleteAccount()
    await api.joinWaitlist('a@b.es', 'gl')
    await api.cards()
    await api.addCard()
    await api.removeCard('c/1')
    const calls = fetcher.mock.calls.map((_, index) => sent(fetcher, index))
    expect(calls.map((call) => `${String(call.method)} ${call.url}`)).toEqual([
      'POST /api/v1/auth/register',
      'POST /api/v1/auth/password/forgot',
      'POST /api/v1/auth/password/reset',
      'PATCH /api/v1/me',
      'GET /api/v1/me/preferences',
      'PATCH /api/v1/me/preferences',
      'GET /api/v1/me/consents',
      'POST /api/v1/me/consents',
      'GET /api/v1/me/orders',
      'POST /api/v1/me/orders/o%2F1/repeat',
      'POST /api/v1/me/data-export',
      'DELETE /api/v1/me',
      'POST /api/v1/waitlist',
      'GET /api/v1/me/payment-methods',
      'POST /api/v1/me/payment-methods/setup',
      'DELETE /api/v1/me/payment-methods/c%2F1',
    ])
    expect(calls[0]?.body).toEqual({
      email: 'a@b.es',
      password: 'pw',
      display_name: 'Ana',
      consents: { terms: true, marketing: true },
      locale: 'gl',
    })
    expect(calls[2]?.body).toEqual({ token: 't', password: 'new-pw' })
    expect(calls[7]?.body).toEqual({
      kind: 'marketing',
      granted: false,
      policy_version: POLICY_VERSION,
      source: 'account',
    })
  })
})

describe('the session helpers', () => {
  it('keeps a return path on this site only', () => {
    expect(safeReturn('/cuenta?v=pedidos', 'es')).toBe('/cuenta?v=pedidos')
    expect(safeReturn(null, 'es')).toBe('/cuenta')
    expect(safeReturn('https://evil.test/', 'gl')).toBe('/gl/cuenta')
    expect(safeReturn('//evil.test', 'es')).toBe('/cuenta')
    expect(safeReturn('/\\evil.test', 'es')).toBe('/cuenta')
  })

  it('builds the sign-in and account addresses in each language', () => {
    expect(signInUrl('es', '/cuenta?v=datos')).toBe('/entrar?next=%2Fcuenta%3Fv%3Ddatos')
    expect(signInUrl('gl', '/gl/cuenta')).toBe('/gl/entrar?next=%2Fgl%2Fcuenta')
    expect(accountUrl('es')).toBe('/cuenta')
    expect(accountUrl('gl')).toBe('/gl/cuenta')
  })

  it('leaves nothing of the customer in either storage', () => {
    sessionStorage.setItem('bp-cart', '[]')
    localStorage.setItem('bp-last-order', '{}')
    clearCustomerData(sessionStorage, localStorage)
    expect(sessionStorage.length).toBe(0)
    expect(localStorage.length).toBe(0)
  })
})

describe('errorText', () => {
  it('answers the message of a known code and the general one otherwise', () => {
    expect(errorText(ACCOUNT_TEXTS.es, 'invalid_credentials')).toBe(
      'Correo o contraseña incorrectos.',
    )
    expect(errorText(ACCOUNT_TEXTS.gl, 'something_new')).toBe('Algo fallou. Proba outra vez.')
  })
})
