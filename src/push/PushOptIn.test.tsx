import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../i18n/es.json'
import { PushOptIn } from './PushOptIn'
import type { Lang } from '../site/types'
import type { PushDeps, PushEnv } from './push'

const texts = es.push
const ready: PushEnv = {
  userAgent: 'Android Chrome',
  maxTouchPoints: 5,
  standalone: false,
  serviceWorker: true,
  pushManager: true,
  notification: true,
}
const guest = { kind: 'guest', order_id: 'o-1', tracking_token: 'a'.repeat(32) } as const

function deps(permission: NotificationPermission, subscribeStatus = 201): PushDeps {
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(null),
    subscribe: vi.fn().mockResolvedValue({
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/x',
        keys: { p256dh: 'p', auth: 'a' },
      }),
    }),
  }
  return {
    fetcher: vi.fn((url: string, init?: RequestInit) =>
      Promise.resolve(
        url.endsWith('/vapid-key')
          ? Response.json({ public_key: 'AQID' })
          : init?.method === 'DELETE'
            ? new Response(null, { status: 204 })
            : Response.json({ id: 'sub-1' }, { status: subscribeStatus }),
      ),
    ) as unknown as typeof fetch,
    requestPermission: vi.fn().mockResolvedValue(permission),
    serviceWorker: {
      register: vi.fn().mockResolvedValue({ pushManager }),
      ready: Promise.resolve({ pushManager }),
    } as unknown as ServiceWorkerContainer,
    sleep: vi.fn().mockResolvedValue(undefined),
  }
}

function view(overrides: { deps?: PushDeps; env?: PushEnv; lang?: Lang } = {}) {
  return render(
    <PushOptIn
      texts={texts}
      lang={overrides.lang ?? 'es'}
      target={guest}
      label="optInOrder"
      scope="order-o-1"
      deps={overrides.deps ?? deps('granted')}
      env={overrides.env ?? ready}
    />,
  )
}

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('PushOptIn', () => {
  it('shows the button and asks nothing until it is tapped', () => {
    const d = deps('granted')
    view({ deps: d })
    expect(
      screen.getByRole('button', { name: 'Avisarme cuando el pedido esté listo' }),
    ).toBeEnabled()
    expect(d.requestPermission).not.toHaveBeenCalled()
  })

  it('subscribes on a tap, remembers it and shows it as on', async () => {
    const d = deps('granted')
    view({ deps: d })
    await userEvent.click(screen.getByRole('button', { name: texts.optInOrder }))
    expect(await screen.findByText(texts.on)).toBeInTheDocument()
    expect(localStorage.getItem('bp_push_order-o-1')).toBe('sub-1')
  })

  it.each(['en', 'pt'] as const)('asks for Spanish messages from the %s page', async (lang) => {
    const d = deps('granted')
    view({ deps: d, lang })
    await userEvent.click(screen.getByRole('button', { name: texts.optInOrder }))
    await screen.findByText(texts.on)
    const bodies = vi.mocked(d.fetcher).mock.calls.flatMap(([, init]) => init?.body ?? [])
    expect(JSON.parse(bodies[0] as string)).toMatchObject({ locale: 'es' })
  })

  it('shows the device label for the account and the staff label for the console', () => {
    view()
    cleanup()
    render(
      <PushOptIn
        texts={texts}
        lang="es"
        target={{ kind: 'customer' }}
        label="optInDevice"
        scope="customer"
        env={ready}
        deps={deps('granted')}
      />,
    )
    expect(screen.getByRole('button', { name: texts.optInDevice })).toBeInTheDocument()
    cleanup()
    render(
      <PushOptIn
        texts={texts}
        lang="es"
        target={{ kind: 'staff' }}
        label="optInStaff"
        scope="staff"
        env={ready}
        deps={deps('granted')}
      />,
    )
    expect(screen.getByRole('button', { name: texts.optInStaff })).toBeInTheDocument()
  })

  it('stays on after a reload and turns off with the stored id', async () => {
    localStorage.setItem('bp_push_order-o-1', 'sub-9')
    const d = deps('granted')
    view({ deps: d })
    expect(screen.getByText(texts.on)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: texts.turnOff }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: texts.optInOrder })).toBeInTheDocument(),
    )
    expect(d.fetcher).toHaveBeenCalledWith('/api/v1/push/subscriptions/sub-9', { method: 'DELETE' })
    expect(localStorage.getItem('bp_push_order-o-1')).toBeNull()
  })

  it('stays on when turning off fails', async () => {
    localStorage.setItem('bp_push_order-o-1', 'sub-9')
    const d = deps('granted')
    d.fetcher = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 })) as unknown as typeof fetch
    view({ deps: d })
    await userEvent.click(screen.getByRole('button', { name: texts.turnOff }))
    await waitFor(() => expect(d.fetcher).toHaveBeenCalled())
    expect(screen.getByText(texts.on)).toBeInTheDocument()
    expect(localStorage.getItem('bp_push_order-o-1')).toBe('sub-9')
  })

  it('explains the email fallback when the permission is denied', async () => {
    view({ deps: deps('denied') })
    await userEvent.click(screen.getByRole('button', { name: texts.optInOrder }))
    expect(await screen.findByText(texts.denied)).toBeInTheDocument()
    expect(localStorage.getItem('bp_push_order-o-1')).toBeNull()
  })

  it('shows an error and lets the person try again when the subscription fails', async () => {
    view({ deps: deps('granted', 500) })
    await userEvent.click(screen.getByRole('button', { name: texts.optInOrder }))
    expect(await screen.findByRole('alert')).toHaveTextContent(texts.failed)
    expect(screen.getByRole('button', { name: texts.optInOrder })).toBeEnabled()
  })

  it('shows the working label while the subscription is being made', async () => {
    const d = deps('granted')
    let release: (value: NotificationPermission) => void = () => undefined
    d.requestPermission = () => new Promise((resolve) => (release = resolve))
    view({ deps: d })
    await userEvent.click(screen.getByRole('button', { name: texts.optInOrder }))
    expect(screen.getByRole('button', { name: texts.working })).toBeDisabled()
    release('denied')
    await screen.findByText(texts.denied)
  })

  it('explains the home screen install instead of asking on an iPhone Safari tab', () => {
    const d = deps('granted')
    view({
      deps: d,
      env: { ...ready, userAgent: 'iPhone', pushManager: false, notification: false },
    })
    expect(screen.getByText(texts.installTitle)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
    expect(d.requestPermission).not.toHaveBeenCalled()
  })

  it('tells a browser without push that the email still arrives', () => {
    view({ env: { ...ready, pushManager: false } })
    expect(screen.getByText(texts.unsupported)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('uses the browser pieces when none are given', () => {
    render(
      <PushOptIn
        texts={texts}
        lang="gl"
        target={{ kind: 'customer' }}
        label="optInDevice"
        scope="c"
      />,
    )
    expect(document.querySelector('[data-push]')).not.toBeNull()
  })
})
