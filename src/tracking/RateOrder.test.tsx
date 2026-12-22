import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TEXTS } from '../i18n'
import { RateOrder } from './RateOrder'

const TOKEN = 'a'.repeat(32)
const THANKS = '¡Gracias por tu valoración!'
const ERROR = 'No pudimos enviar tu valoración. Inténtalo de nuevo.'
const LOW_CHIPS = ['Tardó mucho', 'Llegó frío', 'Faltaba algo', 'Precio']
const HIGH_CHIPS = ['La comida', 'Rapidez', 'El trato']

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const refused = (status: number, code: string) => json(status, { error: { code, message: code } })

function show(fetcher = vi.fn(() => Promise.resolve(json(201, {})))) {
  const view = render(
    <RateOrder
      orderId="o-1"
      token={TOKEN}
      texts={TEXTS.es.rating}
      fetcher={fetcher as unknown as typeof fetch}
      storage={localStorage}
    />,
  )
  return { ...view, fetcher }
}

const star = (count: number) => screen.getByRole('radio', { name: `${String(count)} de 5` })
const chip = (name: string) => screen.getByRole('button', { name })
const comment = () => screen.getByRole('textbox', { name: 'Comentario · opcional' })
const send = () => screen.getByRole('button', { name: 'Enviar valoración' })
const sentBody = (fetcher: ReturnType<typeof vi.fn>) =>
  JSON.parse((fetcher.mock.calls[0]?.[1] as RequestInit).body as string) as unknown

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('the rating form', () => {
  it('asks with five empty stars and keeps send disabled', () => {
    show()
    expect(screen.getByRole('heading', { name: '¿Qué tal estaba?' })).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Valoración' })).toBeInTheDocument()
    const stars = screen.getAllByRole('radio')
    expect(stars).toHaveLength(5)
    for (const each of stars) expect(each).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText('Toca una estrella.')).toBeInTheDocument()
    expect(send()).toBeDisabled()
  })

  it('checks only the star that was tapped last', async () => {
    show()
    await userEvent.click(star(2))
    await userEvent.click(star(4))
    expect(star(4)).toHaveAttribute('aria-checked', 'true')
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1)
    expect(send()).toBeEnabled()
  })

  it.each([
    [1, '¿Qué podemos mejorar?', LOW_CHIPS, HIGH_CHIPS],
    [3, '¿Qué podemos mejorar?', LOW_CHIPS, HIGH_CHIPS],
    [4, '¿Qué te gustó más?', HIGH_CHIPS, LOW_CHIPS],
    [5, '¿Qué te gustó más?', HIGH_CHIPS, LOW_CHIPS],
  ])('asks the right question for %i stars', async (count, question, shown, hidden) => {
    show()
    await userEvent.click(star(count))
    expect(screen.getByText(question)).toBeInTheDocument()
    for (const name of shown) expect(chip(name)).toHaveAttribute('aria-pressed', 'false')
    for (const name of hidden) expect(screen.queryByRole('button', { name })).toBeNull()
  })

  it('has a short comment box that says who reads it', async () => {
    show()
    await userEvent.click(star(5))
    expect(comment()).toHaveAttribute('maxLength', '400')
    expect(comment()).toHaveAttribute('placeholder', 'Lo lee el equipo, no se publica.')
  })

  it('hides with "Ahora no" and sends nothing', async () => {
    const { container, fetcher } = show()
    await userEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
    expect(container).toBeEmptyDOMElement()
    expect(fetcher).not.toHaveBeenCalled()
  })
})

describe('sending the rating', () => {
  it('sends only the stars with the tracking token, says thanks and remembers it', async () => {
    const { fetcher } = show()
    await userEvent.click(star(5))
    await userEvent.click(send())
    expect(await screen.findByText(THANKS)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/orders/o-1/feedback',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Tracking-Token': TOKEN },
      }),
    )
    expect(sentBody(fetcher)).toEqual({ rating: 5, comment: null })
    expect(localStorage.getItem('bp_rated_o-1')).toBe('1')
  })

  it('puts the chosen chips before the typed comment', async () => {
    const { fetcher } = show()
    await userEvent.click(star(2))
    await userEvent.click(chip('Tardó mucho'))
    await userEvent.click(chip('Llegó frío'))
    await userEvent.click(chip('Precio'))
    await userEvent.click(chip('Precio'))
    expect(chip('Llegó frío')).toHaveAttribute('aria-pressed', 'true')
    expect(chip('Precio')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.type(comment(), 'Volveremos')
    await userEvent.click(send())
    await screen.findByText(THANKS)
    expect(sentBody(fetcher)).toEqual({
      rating: 2,
      comment: 'Tardó mucho. Llegó frío. Volveremos',
    })
  })

  it('sends only the typed comment when no chip is chosen', async () => {
    const { fetcher } = show()
    await userEvent.click(star(4))
    await userEvent.type(comment(), 'Muy rico')
    await userEvent.click(send())
    await screen.findByText(THANKS)
    expect(sentBody(fetcher)).toEqual({ rating: 4, comment: 'Muy rico' })
  })

  it('clears the chips when the rating moves between low and high', async () => {
    const { fetcher } = show()
    await userEvent.click(star(1))
    await userEvent.click(chip('Precio'))
    await userEvent.click(star(3))
    expect(chip('Precio')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(star(4))
    await userEvent.click(star(3))
    expect(chip('Precio')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(send())
    await screen.findByText(THANKS)
    expect(sentBody(fetcher)).toEqual({ rating: 3, comment: null })
  })

  it('keeps send disabled while the rating is on its way', async () => {
    let answer: (response: Response) => void = () => {}
    const { fetcher } = show(vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))))
    await userEvent.click(star(5))
    await userEvent.click(send())
    expect(send()).toBeDisabled()
    await userEvent.click(send())
    expect(fetcher).toHaveBeenCalledTimes(1)
    answer(json(201, {}))
    expect(await screen.findByText(THANKS)).toBeInTheDocument()
  })

  it('says thanks when the order was already rated', async () => {
    show(vi.fn(() => Promise.resolve(refused(409, 'already_rated'))))
    await userEvent.click(star(5))
    await userEvent.click(send())
    expect(await screen.findByText(THANKS)).toBeInTheDocument()
    expect(localStorage.getItem('bp_rated_o-1')).toBe('1')
  })

  it('shows thanks and no form after a reload', () => {
    localStorage.setItem('bp_rated_o-1', '1')
    show()
    expect(screen.getByText(THANKS)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it('still asks when another order was rated', () => {
    localStorage.setItem('bp_rated_o-2', '1')
    show()
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
  })

  it.each([
    ['the network is down', () => Promise.reject(new TypeError('offline'))],
    ['the order is not collected', () => Promise.resolve(refused(409, 'not_collected'))],
    ['there are too many tries', () => Promise.resolve(refused(429, 'rate_limited'))],
    ['the token does not match', () => Promise.resolve(refused(404, 'not_found'))],
    ['the answer is not JSON', () => Promise.resolve(new Response('oops', { status: 502 }))],
  ])('shows an error and keeps the choice when %s', async (_name, answer) => {
    show(vi.fn(answer))
    await userEvent.click(star(2))
    await userEvent.click(chip('Llegó frío'))
    await userEvent.type(comment(), 'Una pena')
    await userEvent.click(send())
    expect(await screen.findByRole('alert')).toHaveTextContent(ERROR)
    expect(star(2)).toHaveAttribute('aria-checked', 'true')
    expect(chip('Llegó frío')).toHaveAttribute('aria-pressed', 'true')
    expect(comment()).toHaveValue('Una pena')
    await waitFor(() => expect(send()).toBeEnabled())
    expect(localStorage.getItem('bp_rated_o-1')).toBeNull()
  })

  it('sends again after an error and clears it', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(json(201, {}))
    show(fetcher)
    await userEvent.click(star(5))
    await userEvent.click(send())
    await screen.findByRole('alert')
    await userEvent.click(send())
    expect(await screen.findByText(THANKS)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
