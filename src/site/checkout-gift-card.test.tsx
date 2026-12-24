import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { redeemGiftCard } from './checkout'
import { CheckoutForm } from './CheckoutForm'

const SLOT = '2026-12-17T12:00:00.000Z'
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const failure = (status: number, code: string) => json(status, { error: { code } })

const balance = vi.fn()
const redeem = vi.fn()
const go = vi.fn()
const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) => {
  const answers: Record<string, () => Response> = {
    '/api/v1/pickup-slots': () => json(200, { asap: { starts_at: SLOT, remaining: 3 }, slots: [] }),
    '/api/v1/venue/public-status': () => json(200, { online_payment_enabled: true }),
    '/api/v1/orders/quote': () =>
      json(200, {
        items: [],
        subtotal_cents: 3000,
        discount_cents: 0,
        total_cents: 3000,
        pickup_at: SLOT,
        warnings: [],
      }),
    '/api/v1/orders': () =>
      json(201, {
        id: 'o-1',
        number: '7',
        pickup_at: SLOT,
        total_cents: 3000,
        tracking_token: 'tok',
      }),
    '/api/v1/gift-cards/balance': balance,
    '/api/v1/gift-cards/redeem': redeem,
  }
  return Promise.resolve(answers[url]?.() ?? json(401, {}))
})
const bodyOf = (path: string) =>
  JSON.parse(fetcher.mock.calls.find(([url]) => url === path)?.[1]?.body as string) as Record<
    string,
    unknown
  >

const card = (cents: number) =>
  json(200, { last4: '2M9X', balance_cents: cents, expires_at: '2028-01-01T00:00:00.000Z' })

async function useCard() {
  render(
    <CheckoutForm
      lang="es"
      fetcher={fetcher as unknown as typeof fetch}
      session={sessionStorage}
      local={localStorage}
      newKey={() => 'key'}
      go={go}
    />,
  )
  await screen.findByText('30,00 €')
  await userEvent.click(await screen.findByRole('button', { name: /Pagar ahora/ }))
  await userEvent.type(screen.getByLabelText('Nombre'), 'Lucía')
  await userEvent.type(screen.getByLabelText('Tarjeta regalo'), 'BPRZ-1{Enter}')
}
const place = () => userEvent.click(screen.getByRole('button', { name: 'Hacer el pedido' }))

beforeEach(() => {
  for (const mock of [balance, redeem, go]) mock.mockReset()
  fetcher.mockClear()
  localStorage.clear()
  sessionStorage.setItem(
    'bp-cart',
    '[{"variant_id":"v-1","name":"Pulpo","price_cents":3000,"qty":1}]',
  )
})

describe('a gift card at the checkout', () => {
  it('pays its part of the order and leaves the rest for pickup', async () => {
    balance.mockReturnValue(card(2000))
    redeem.mockReturnValue(json(200, { left_to_pay_cents: 1000 }))
    await useCard()
    expect(
      await screen.findByText('Saldo 20,00 €. Usas 20,00 €. Pagas 10,00 € al recoger.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pagar ahora/ })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Tarjeta regalo'), '{Enter}')
    expect(balance).toHaveBeenCalledTimes(1)
    await place()
    await waitFor(() => expect(go).toHaveBeenCalledWith('/pedido?id=o-1#tok'))
    expect(bodyOf('/api/v1/orders')['payment_mode']).toBe('at_pickup')
    expect(bodyOf('/api/v1/gift-cards/redeem')).toEqual({ code: 'BPRZ-1', order_id: 'o-1' })
  })

  it('says when it covers the whole order, and can be taken off', async () => {
    balance.mockReturnValue(card(5000))
    await useCard()
    expect(
      await screen.findByText('Saldo 50,00 €. Usas 30,00 €. No te queda nada por pagar.'),
    ).toBeInTheDocument()
    const quit = screen.getAllByRole('button', { name: 'Quitar' })
    await userEvent.click(quit[0] as HTMLElement)
    await place()
    await waitFor(() => expect(go).toHaveBeenCalled())
    expect(redeem).not.toHaveBeenCalled()
  })

  it.each([
    [() => card(0), 'Esta tarjeta no tiene saldo.'],
    [() => failure(404, 'gift_card_invalid'), 'Esta tarjeta no existe o ha caducado.'],
    [() => failure(422, 'validation_error'), 'Esta tarjeta no existe o ha caducado.'],
    [() => failure(500, 'boom'), 'Algo no ha ido bien'],
  ])('explains why a card cannot be used', async (answer, message) => {
    balance.mockReturnValueOnce(answer()).mockReturnValueOnce(card(1000))
    await useCard()
    expect(await screen.findByText(new RegExp(message))).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Usar' }))
    expect(await screen.findByText(/^Saldo 10,00 €/)).toBeInTheDocument()
  })

  it('keeps the order and says so when the card fails after placing it', async () => {
    balance.mockReturnValue(card(2000))
    redeem.mockReturnValue(failure(409, 'gift_card_spent'))
    await useCard()
    await screen.findByText(/^Saldo/)
    await place()
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu pedido está hecho')
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
  })
})

describe('redeeming', () => {
  const run = (tries?: number) => {
    const pause = vi.fn(() => Promise.resolve())
    const answer = redeemGiftCard(fetcher as unknown as typeof fetch, 'C', 'o-1', tries, pause)
    return { pause, answer }
  }

  it('waits for an order that has not reached payments yet', async () => {
    redeem
      .mockReturnValueOnce(failure(404, 'not_found'))
      .mockReturnValueOnce(json(200, { left_to_pay_cents: 0 }))
    const { pause, answer } = run()
    expect(await answer).toEqual({ ok: true, value: { left_to_pay_cents: 0 } })
    expect(pause).toHaveBeenCalledTimes(1)
  })

  it('gives up after its tries, and at once on any other answer', async () => {
    redeem.mockImplementation(() => failure(503, 'payments_unavailable'))
    const first = run(3)
    expect(await first.answer).toEqual({ ok: false, code: 'payments_unavailable' })
    expect(first.pause).toHaveBeenCalledTimes(2)
    redeem.mockImplementation(() => failure(409, 'nothing_to_pay'))
    const second = run()
    expect(await second.answer).toEqual({ ok: false, code: 'nothing_to_pay' })
    expect(second.pause).not.toHaveBeenCalled()
  })
})
