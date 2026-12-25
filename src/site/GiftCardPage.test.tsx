import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GiftCardPage } from './GiftCardPage'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const failure = (status: number, code: string) => json(status, { error: { code } })
const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
const go = vi.fn()

const show = (purchaseId: string | null = null) =>
  render(
    <GiftCardPage
      lang="es"
      purchaseId={purchaseId}
      fetcher={fetcher as unknown as typeof fetch}
      newKey={() => 'key-1'}
      go={go}
    />,
  )
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const sentBody = () => JSON.parse(fetcher.mock.lastCall?.[1]?.body as string) as unknown

beforeEach(() => {
  fetcher.mockReset()
  go.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('buying a gift card', () => {
  it('sends the amount, the email and the message, and opens the payment page', async () => {
    fetcher.mockResolvedValueOnce(json(201, { id: 'g-1', redirect_url: 'https://bank.test/1' }))
    show()
    await click('50 €')
    await userEvent.type(screen.getByLabelText('Para (email)'), 'amiga@correo.es')
    await userEvent.type(screen.getByLabelText(/Mensaje/), '¡A mi salud!')
    await click('Pagar 50,00 € y enviar')
    await waitFor(() => expect(go).toHaveBeenCalledWith('https://bank.test/1'))
    expect(sentBody()).toEqual({
      amount_cents: 5000,
      recipient_email: 'amiga@correo.es',
      message: '¡A mi salud!',
      locale: 'es',
    })
    expect(screen.getByRole('button', { name: 'Abriendo el pago…' })).toBeDisabled()
  })

  it('takes another amount between 5 and 300 euros', async () => {
    fetcher.mockResolvedValueOnce(failure(503, 'online_payments_off'))
    show()
    await userEvent.type(screen.getByLabelText('Para (email)'), 'a@b.es')
    await click('Otro')
    const amount = screen.getByLabelText(/Importe en euros/)
    const pay = () => screen.getByRole('button', { name: /^Pagar/ })
    expect(pay()).toBeDisabled()
    for (const wrong of ['4', '301', 'abc']) {
      await userEvent.clear(amount)
      await userEvent.type(amount, wrong)
      expect(pay()).toBeDisabled()
    }
    await userEvent.clear(amount)
    await userEvent.type(amount, '12,50')
    await click('Pagar 12,50 € y enviar')
    expect(await screen.findByRole('alert')).toHaveTextContent('Pídela en la barra')
    expect(sentBody()).toEqual({ amount_cents: 1250, recipient_email: 'a@b.es', locale: 'es' })
  })

  it('explains an answer it does not know', async () => {
    fetcher.mockResolvedValueOnce(failure(500, 'boom'))
    show()
    await userEvent.type(screen.getByLabelText('Para (email)'), 'a@b.es')
    await click(/^Pagar/)
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo no ha ido bien')
  })
})

describe('the balance of a gift card', () => {
  it('hints how a code starts with a text that fits a phone', () => {
    show()
    expect(screen.getByLabelText('Consultar una tarjeta')).toHaveAttribute('placeholder', 'BPRZ-…')
  })

  it('shows what is left, its last characters and until when it is valid', async () => {
    fetcher.mockResolvedValueOnce(
      json(200, { last4: '2M9X', balance_cents: 2000, expires_at: '2028-12-24T10:00:00.000Z' }),
    )
    show()
    await userEvent.type(screen.getByLabelText('Consultar una tarjeta'), ' BPRZ-7Q4K ')
    await click('Consultar')
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Saldo disponible20,00 €BPRZ-••••-2M9XVálida hasta el 24/12/2028',
    )
    expect(sentBody()).toEqual({ code: 'BPRZ-7Q4K' })
  })

  it.each([
    ['gift_card_invalid', 'Ese código no existe o ha caducado.'],
    ['boom', 'Algo no ha ido bien'],
  ])('explains %s', async (code, message) => {
    fetcher.mockResolvedValueOnce(failure(404, code))
    show()
    await userEvent.type(screen.getByLabelText('Consultar una tarjeta'), 'X')
    await click('Consultar')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })
})

describe('coming back from the payment page', () => {
  it('waits for the bank and then says that the card is on its way', async () => {
    vi.useFakeTimers()
    fetcher
      .mockResolvedValueOnce(failure(500, 'boom'))
      .mockResolvedValueOnce(json(200, { id: 'g 1', status: 'pending', amount_cents: 3000 }))
      .mockResolvedValue(json(200, { id: 'g 1', status: 'active', amount_cents: 3000 }))
    show('g 1')
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(screen.getByRole('status')).toHaveTextContent('Esperando el pago')
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(screen.getByRole('status')).toHaveTextContent('la tarjeta de 30,00 € por email')
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(screen.getByRole('status')).toHaveTextContent('¡Tarjeta enviada!')
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher).toHaveBeenLastCalledWith('/api/v1/gift-cards/g%201', { cache: 'no-store' })
  })

  it('says when there is no such purchase, with the way to buy one', async () => {
    fetcher.mockResolvedValue(failure(404, 'not_found'))
    show('x')
    expect(await screen.findByText('No encontramos esa compra.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Regalar otra' })).toHaveAttribute(
      'href',
      '/tarjeta-regalo',
    )
  })
})
