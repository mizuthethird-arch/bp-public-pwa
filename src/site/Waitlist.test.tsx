import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyVenueStatus } from './islands'
import { Waitlist } from './Waitlist'

const joinWaitlist = vi.fn()
const show = () => render(<Waitlist lang="es" doc={document} api={{ joinWaitlist }} />)
const venue = (open_now: boolean, accepting_orders: boolean) =>
  applyVenueStatus(document, {
    open_now,
    accepting_orders,
    paused_until: null,
    opens_at: null,
    demo_mode: false,
    closed_reason: null,
  })

async function join() {
  await userEvent.type(screen.getByLabelText('Teléfono o email'), ' a@b.es ')
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(screen.getByRole('button', { name: 'Avisarme' }))
}

afterEach(() => {
  joinWaitlist.mockReset()
  delete document.documentElement.dataset['ordersBlocked']
  delete document.documentElement.dataset['venueOpen']
  document.body.innerHTML = ''
})

describe('the waitlist', () => {
  it('appears only while the bar takes no orders, and says why', () => {
    document.body.innerHTML = '<div data-island="venue-status"></div>'
    show()
    expect(screen.queryByRole('textbox')).toBeNull()
    act(() => venue(false, true))
    expect(screen.getByText('Avísame cuando abráis')).toBeInTheDocument()
    act(() => venue(true, false))
    expect(screen.getByText('Avísame cuando vuelvan los pedidos')).toBeInTheDocument()
    act(() => venue(true, true))
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('leaves the contact once the person agrees', async () => {
    document.documentElement.dataset['ordersBlocked'] = 'true'
    joinWaitlist.mockResolvedValue({ ok: true, value: {} })
    show()
    await userEvent.type(screen.getByLabelText('Teléfono o email'), 'x')
    expect(screen.getByRole('button', { name: 'Avisarme' })).toBeDisabled()
    await userEvent.clear(screen.getByLabelText('Teléfono o email'))
    await join()
    expect(await screen.findByRole('status')).toHaveTextContent('Te avisaremos una sola vez')
    expect(joinWaitlist).toHaveBeenCalledWith('a@b.es', 'es')
  })

  it.each([
    [409, 'orders_open', 'Ya estamos aceptando pedidos'],
    [429, 'error', 'Demasiados intentos'],
    [500, 'boom', 'Algo no ha ido bien'],
  ])('explains the answer %i %s', async (status, code, message) => {
    document.documentElement.dataset['ordersBlocked'] = 'true'
    joinWaitlist.mockResolvedValue({ ok: false, status, code })
    show()
    await join()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })
})
