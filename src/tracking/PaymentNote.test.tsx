import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TEXTS } from '../i18n'
import type { Lang } from '../site/types'
import { PaymentNote } from './PaymentNote'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const session = (status: string) => json(200, { status, redirect_url: 'https://pay.test/s/1' })

function show(fetcher: ReturnType<typeof vi.fn>, lang: Lang = 'es') {
  return render(
    <PaymentNote
      orderId="o-1"
      texts={TEXTS[lang]}
      lang={lang}
      fetcher={fetcher as unknown as typeof fetch}
      session={sessionStorage}
    />,
  )
}

beforeEach(() => {
  sessionStorage.setItem(
    'bp-cart',
    JSON.stringify([{ variant_id: 'v', name: 'Pulpo', price_cents: 100, qty: 1 }]),
  )
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the online payment on the tracking page', () => {
  it('shows nothing for an order paid at pickup', async () => {
    const fetcher = vi.fn(() => Promise.resolve(json(404, { error: { code: 'not_found' } })))
    const { container } = show(fetcher)
    await act(() => Promise.resolve())
    expect(container).toBeEmptyDOMElement()
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/orders/o-1/payment-intent',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('waits for the provider, then says paid and empties the cart', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(session('open'))
      .mockResolvedValueOnce(session('succeeded'))
    show(fetcher)
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Esperando la confirmación del pago',
    )
    expect(sessionStorage.getItem('bp-cart')).not.toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(await screen.findByText('Pagado online')).toBeInTheDocument()
    expect(screen.getByText('Pagado')).toBeInTheDocument()
    expect(sessionStorage.getItem('bp-cart')).toBeNull()
  })

  it('says the payment failed and links back to the cart to pay at pickup, in Galician', async () => {
    show(
      vi.fn(() => Promise.resolve(session('failed'))),
      'gl',
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('O pagamento non se completou')
    expect(screen.getByRole('link', { name: 'Volver pedir e pagar ao recoller' })).toHaveAttribute(
      'href',
      '/gl/pedir',
    )
    expect(sessionStorage.getItem('bp-cart')).not.toBeNull()
  })

  it.each(['en', 'pt'] as const)('links to the %s cart', async (lang) => {
    show(
      vi.fn(() => Promise.resolve(session('failed'))),
      lang,
    )
    const name = TEXTS[lang].payAtPickupInstead
    expect(await screen.findByRole('link', { name })).toHaveAttribute('href', `/${lang}/pedir`)
  })

  it('links to the Spanish cart in Spanish', async () => {
    show(vi.fn(() => Promise.resolve(session('failed'))))
    expect(
      await screen.findByRole('link', { name: 'Volver a pedir y pagar al recoger' }),
    ).toHaveAttribute('href', '/pedir')
  })

  it('stops asking once the page is closed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetcher = vi.fn(() => Promise.resolve(session('open')))
    const { unmount } = show(fetcher)
    await screen.findByRole('status')
    unmount()
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('ignores an answer that arrives after the page is closed', async () => {
    let answer: (value: Response) => void = () => undefined
    const fetcher = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)))
    const { unmount } = show(fetcher)
    unmount()
    await act(async () => answer(session('succeeded')))
    expect(sessionStorage.getItem('bp-cart')).not.toBeNull()
  })
})
