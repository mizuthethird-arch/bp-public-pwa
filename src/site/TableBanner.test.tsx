import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TableBanner } from './TableBanner'

const TOKEN = 'a1'.repeat(16)
const OTHER = 'b2'.repeat(16)
const HASH = `#mesa=${TOKEN}`
const DEAD = 'Este QR ya no es válido. Pide uno nuevo al camarero.'
const FAILED = 'No hemos podido leer el QR de la mesa.'
const HOUR = 60 * 60 * 1000

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const found = (label = '4') => json(200, { table_label: label, zone_name: 'Terraza' })
const refused = (status: number, code: string) => json(status, { error: { code } })

const NO_BILL = { table_label: '4', lines: [], total_cents: 0, paid_cents: 0 }

const clearHash = vi.fn()
const changed = vi.fn()
const bill = vi.fn()

function show(hash: string, fetcher = vi.fn(), lang: 'es' | 'gl' = 'es') {
  const route = (url: string, init: RequestInit) =>
    url.endsWith('/bill') ? bill(url, init) : fetcher(url, init)
  return render(
    <TableBanner
      lang={lang}
      hash={hash}
      fetcher={route as unknown as typeof fetch}
      session={sessionStorage}
      clearHash={clearHash}
    />,
  )
}

const store = (label = '4', at = Date.now()) =>
  sessionStorage.setItem('bp-table', JSON.stringify({ token: TOKEN, label, zone: 'Terraza', at }))
const stored = () => JSON.parse(sessionStorage.getItem('bp-table') ?? 'null')

beforeEach(() => {
  sessionStorage.clear()
  clearHash.mockReset()
  changed.mockReset()
  bill.mockReset().mockImplementation(() => Promise.resolve(json(200, NO_BILL)))
  window.addEventListener('bp-table', changed)
})
afterEach(() => window.removeEventListener('bp-table', changed))

describe('scanning the QR of a table', () => {
  it('looks the table up, keeps it, cleans the address and welcomes the guests', async () => {
    const fetcher = vi.fn().mockResolvedValue(found())
    show(HASH, fetcher)
    expect(await screen.findByText('Mesa 4')).toBeInTheDocument()
    expect(screen.getByText('Terraza')).toBeInTheDocument()
    expect(
      screen.getByText('¡Bienvenidos! Pide desde aquí y te lo llevamos a la mesa.'),
    ).toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(`/api/v1/qr/${TOKEN}`, { cache: 'no-store' })
    expect(stored()).toEqual({
      token: TOKEN,
      label: '4',
      zone: 'Terraza',
      at: expect.any(Number) as number,
    })
    expect(clearHash).toHaveBeenCalledTimes(1)
    expect(changed).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('has already kept the table when it tells the page', async () => {
    let label = ''
    changed.mockImplementation(() => (label = stored().label))
    show(HASH, vi.fn().mockResolvedValue(found()))
    await screen.findByText('Mesa 4')
    expect(label).toBe('4')
  })

  it('moves to the table scanned last', async () => {
    store('4')
    show(`#mesa=${OTHER}`, vi.fn().mockResolvedValue(found('7')))
    expect(await screen.findByText('Mesa 7')).toBeInTheDocument()
    expect(screen.queryByText('Mesa 4')).not.toBeInTheDocument()
    expect(stored()).toMatchObject({ token: OTHER, label: '7' })
  })

  it('shows a label with HTML as plain text', async () => {
    show(HASH, vi.fn().mockResolvedValue(found('<b>4</b>')))
    expect(await screen.findByText('Mesa <b>4</b>')).toBeInTheDocument()
  })

  it.each([
    [404, 'not_found'],
    [410, 'qr_rotated'],
  ])('says the QR is no longer valid on a %i and leaves any stored table', async (status, code) => {
    store('4')
    show(HASH, vi.fn().mockResolvedValue(refused(status, code)))
    expect(await screen.findByRole('alert')).toHaveTextContent(DEAD)
    expect(stored()).toBeNull()
    expect(changed).toHaveBeenCalled()
    expect(screen.queryByText('Mesa 4')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Volver a probar' })).not.toBeInTheDocument()
  })

  it.each([
    ['too many requests', () => Promise.resolve(refused(429, 'too_many_requests'))],
    ['a service that is down', () => Promise.resolve(refused(503, 'venue_unavailable'))],
    ['no connection', () => Promise.reject(new Error('down'))],
  ])('offers to try again after %s, and stores nothing until it works', async (_case, fail) => {
    const fetcher = vi.fn().mockImplementationOnce(fail).mockResolvedValueOnce(found())
    show(HASH, fetcher)
    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED)
    expect(stored()).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Volver a probar' }))
    expect(await screen.findByText('Mesa 4')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(stored()).toMatchObject({ token: TOKEN, label: '4' })
    expect(clearHash).toHaveBeenCalled()
  })

  it('says the QR is no longer valid when it was replaced before trying again', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(refused(410, 'qr_rotated'))
    show(HASH, fetcher)
    await userEvent.click(await screen.findByRole('button', { name: 'Volver a probar' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(DEAD))
  })
})

describe('coming back without a QR', () => {
  it('shows the stored table and asks nothing', () => {
    store()
    const fetcher = vi.fn()
    show('', fetcher)
    expect(screen.getByText('Mesa 4')).toBeInTheDocument()
    expect(screen.getByText('Terraza')).toBeInTheDocument()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([
    ['there is no table', () => undefined],
    ['the table is older than four hours', () => store('4', Date.now() - 5 * HOUR)],
    ['the stored table is broken', () => sessionStorage.setItem('bp-table', '{')],
  ])('renders nothing when %s', (_case, prepare) => {
    prepare()
    const { container } = show('')
    expect(container).toBeEmptyDOMElement()
  })

  it.each(['#mesa=', `#mesa=${TOKEN.toUpperCase()}`, `#mesa=${TOKEN}a`, '#historia'])(
    'never looks up the hash %s',
    async (hash) => {
      const fetcher = vi.fn()
      const { container } = show(hash, fetcher)
      await act(() => Promise.resolve())
      expect(fetcher).not.toHaveBeenCalled()
      expect(container).toBeEmptyDOMElement()
    },
  )

  it('leaves the table', async () => {
    store()
    const { container } = show('')
    await userEvent.click(screen.getByRole('button', { name: 'Salir de la mesa' }))
    expect(stored()).toBeNull()
    expect(changed).toHaveBeenCalledTimes(1)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('the service of the table', () => {
  it('comes with the table, inside its section', async () => {
    show(HASH, vi.fn().mockResolvedValue(found()))
    const name = await screen.findByText('Mesa 4')
    const waiter = screen.getByRole('button', { name: 'Llamar al camarero' })
    expect(name.closest('section')).toContainElement(waiter)
    expect(bill).toHaveBeenCalledWith(`/api/v1/qr/${TOKEN}/bill`, { cache: 'no-store' })
  })

  it('reads the bill of a stored table, and goes away with it', async () => {
    store()
    show('')
    expect(screen.getByRole('button', { name: 'Pedir la cuenta' })).toBeInTheDocument()
    expect(bill).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Salir de la mesa' }))
    expect(screen.queryByRole('button', { name: 'Pedir la cuenta' })).not.toBeInTheDocument()
  })

  it('is not there with a dead QR', async () => {
    show(HASH, vi.fn().mockResolvedValue(refused(410, 'qr_rotated')))
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: 'Llamar al camarero' })).not.toBeInTheDocument()
    expect(bill).not.toHaveBeenCalled()
  })
})

describe('the banner in Galician', () => {
  it('welcomes the guests and lets them leave', async () => {
    show(HASH, vi.fn().mockResolvedValue(found()), 'gl')
    expect(await screen.findByText('Mesa 4')).toBeInTheDocument()
    expect(screen.getByText(/^Benvidos!/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Saír da mesa' })).toBeInTheDocument()
  })

  it('explains a dead QR', async () => {
    show(HASH, vi.fn().mockResolvedValue(refused(410, 'qr_rotated')), 'gl')
    expect(await screen.findByRole('alert')).toHaveTextContent('Este QR xa non é válido')
  })

  it('explains a failed lookup', async () => {
    show(HASH, vi.fn().mockRejectedValue(new Error('down')), 'gl')
    expect(await screen.findByRole('alert')).toHaveTextContent('Non puidemos ler o QR da mesa.')
    expect(screen.getByRole('button', { name: 'Volver probar' })).toBeInTheDocument()
  })
})
