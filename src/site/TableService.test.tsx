import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from '../i18n/en.json'
import es from '../i18n/es.json'
import gl from '../i18n/gl.json'
import pt from '../i18n/pt.json'
import { TableService } from './TableService'
import type { Lang } from './types'

const TOKEN = 'a1'.repeat(16)
const BILL_URL = `/api/v1/qr/${TOKEN}/bill`
const CALLS_URL = `/api/v1/qr/${TOKEN}/calls`
const FAILED = 'No hemos podido avisar. Prueba otra vez o llama al camarero.'
const TOO_MANY = 'Ya hemos avisado. Danos un momento.'
const DEAD = 'Este QR ya no es válido. Pide uno nuevo al camarero.'
const KEYS = [
  'order',
  'waiter',
  'bill',
  'sentTitle',
  'sent',
  'billTitle',
  'billTotal',
  'billPay',
  'failed',
  'tooMany',
  'open',
  'opened',
  'paid',
  'total',
  'help',
]

const NO_BILL = { table_label: '4', lines: [], total_cents: 0, paid_cents: 0 }
const OPEN_BILL = {
  table_label: '4',
  lines: [
    { name: 'Estrella Galicia', qty: 2, total_cents: 500 },
    { name: 'Pulpo á feira', qty: 1, total_cents: 1100 },
  ],
  total_cents: 1600,
  paid_cents: 0,
}

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))
const refused = (status: number, code: string) => json(status, { error: { code } })
const sent = () => Promise.resolve(new Response(null, { status: 204 }))

const bill = vi.fn<() => Promise<Response>>()
const send = vi.fn<() => Promise<Response>>()
const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
  url === CALLS_URL ? send() : bill(),
)

beforeEach(() => {
  vi.useFakeTimers()
  fetcher.mockClear()
  bill.mockReset().mockImplementation(() => json(200, NO_BILL))
  send.mockReset().mockImplementation(sent)
})
afterEach(() => vi.useRealTimers())

const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

async function open(lang: Lang = 'es', label = '4') {
  const view = render(
    <TableService
      lang={lang}
      token={TOKEN}
      label={label}
      fetcher={fetcher as unknown as typeof fetch}
    />,
  )
  await tick()
  return view
}

const button = (name: string) => screen.getByRole('button', { name })
async function press(name: string) {
  fireEvent.click(button(name))
  await tick()
}

describe('what a table can ask for', () => {
  it.each([
    ['es', '/carta'],
    ['gl', '/gl/carta'],
  ] as const)('links to the carta in %s', async (lang, href) => {
    await open(lang)
    expect(screen.getByRole('link')).toHaveAttribute('href', href)
  })

  it('offers to order, to call the waiter and to ask for the bill', async () => {
    const { container } = await open()
    expect(screen.getByRole('link', { name: 'Pedir a la mesa' })).toBeInTheDocument()
    expect(button('Llamar al camarero')).toBeEnabled()
    expect(button('Pedir la cuenta')).toBeEnabled()
    expect(container).toHaveTextContent('Este enlace es solo para la mesa 4.')
    expect(container).not.toHaveTextContent('caduca')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('calls the waiter', async () => {
    await open()
    await press('Llamar al camarero')
    const [, init] = fetcher.mock.calls.find(([url]) => url === CALLS_URL) ?? []
    expect(init).toMatchObject({ method: 'POST', body: JSON.stringify({ kind: 'waiter' }) })
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
    const toast = screen.getByRole('status')
    expect(toast).toHaveClass('toast', 'toast-ok')
    expect(toast).toHaveTextContent('Aviso enviado')
    expect(toast).toHaveTextContent('Alguien del equipo pasa por la mesa 4 enseguida.')
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('shows a label with special characters as it is', async () => {
    await open('es', '<b>$&</b>')
    await press('Llamar al camarero')
    expect(screen.getByRole('status')).toHaveTextContent('pasa por la mesa <b>$&</b> enseguida.')
  })

  it('asks for the bill, reads it again and says the total', async () => {
    await open()
    bill.mockImplementation(() => json(200, OPEN_BILL))
    await press('Pedir la cuenta')
    const [, init] = fetcher.mock.calls.find(([url]) => url === CALLS_URL) ?? []
    expect(init?.body).toBe(JSON.stringify({ kind: 'bill' }))
    expect(bill).toHaveBeenCalledTimes(2)
    const toast = screen.getByRole('status')
    expect(toast).toHaveClass('toast', 'toast-info')
    expect(toast).toHaveTextContent('Te traemos la cuenta')
    expect(toast).toHaveTextContent(
      /Total en mesa: 16,00\s€\. Puedes pagar con tarjeta o efectivo\./,
    )
  })

  it('says what is left to pay when a part is paid', async () => {
    bill.mockImplementation(() => json(200, { ...OPEN_BILL, paid_cents: 600 }))
    await open()
    await press('Pedir la cuenta')
    expect(screen.getByRole('status')).toHaveTextContent(/Total en mesa: 10,00\s€/)
  })

  it('leaves the total out while the bill is unknown', async () => {
    bill.mockImplementation(() => Promise.reject(new Error('down')))
    await open()
    await press('Pedir la cuenta')
    const toast = screen.getByRole('status')
    expect(toast).toHaveTextContent('Puedes pagar con tarjeta o efectivo.')
    expect(toast).not.toHaveTextContent('Total en mesa')
  })

  it('disables both buttons while a call is on its way', async () => {
    let answer: (response: Response) => void = () => undefined
    send.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    await open()
    await press('Llamar al camarero')
    expect(button('Llamar al camarero')).toBeDisabled()
    expect(button('Pedir la cuenta')).toBeDisabled()
    await press('Pedir la cuenta')
    expect(send).toHaveBeenCalledTimes(1)
    answer(new Response(null, { status: 204 }))
    await tick()
    expect(button('Llamar al camarero')).toBeEnabled()
    expect(button('Pedir la cuenta')).toBeEnabled()
  })
})

describe('a call that fails', () => {
  it.each([
    ['no connection', () => Promise.reject(new Error('down')), FAILED],
    ['a service that is down', () => refused(503, 'booking_unavailable'), FAILED],
    [
      'an answer that is not JSON',
      () => Promise.resolve(new Response('<html>', { status: 502 })),
      FAILED,
    ],
    ['too many calls', () => refused(429, 'rate_limited'), TOO_MANY],
    ['an unknown QR', () => refused(404, 'not_found'), DEAD],
    ['a replaced QR', () => refused(410, 'qr_rotated'), DEAD],
  ])('explains %s and lets the table try again', async (_name, answer, text) => {
    send.mockImplementationOnce(answer)
    await open()
    await press('Llamar al camarero')
    expect(screen.getByRole('alert')).toHaveTextContent(text)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await press('Llamar al camarero')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Aviso enviado')
  })

  it('takes the message of an earlier call away', async () => {
    await open()
    await press('Llamar al camarero')
    send.mockImplementation(() => Promise.reject(new Error('down')))
    await press('Pedir la cuenta')
    expect(screen.getByRole('alert')).toHaveClass('err')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('the running bill', () => {
  it('lists what the table has', async () => {
    bill.mockImplementation(() => json(200, OPEN_BILL))
    const { container } = await open()
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(BILL_URL, { cache: 'no-store' })
    expect(screen.getByText('Ya en la mesa')).toBeInTheDocument()
    expect(screen.getByText('Abierta')).toBeInTheDocument()
    expect(container).toHaveTextContent(/2× Estrella Galicia\s*5,00\s€/)
    expect(container).toHaveTextContent(/1× Pulpo á feira\s*11,00\s€/)
    expect(container).toHaveTextContent(/Total\s*16,00\s€/)
    expect(screen.queryByText('Pagado')).not.toBeInTheDocument()
  })

  it('takes what is paid off the total', async () => {
    bill.mockImplementation(() => json(200, { ...OPEN_BILL, paid_cents: 600 }))
    const { container } = await open()
    expect(container).toHaveTextContent(/Pagado\s*-?\s*6,00\s€/)
    expect(container).toHaveTextContent(/Total\s*10,00\s€/)
  })

  it('is hidden while there are no lines', async () => {
    await open()
    expect(screen.queryByText('Ya en la mesa')).not.toBeInTheDocument()
  })

  it('shows the name of a dish with HTML as plain text', async () => {
    const lines = [{ name: '<img src=x>', qty: 1, total_cents: 100 }]
    bill.mockImplementation(() => json(200, { ...OPEN_BILL, lines }))
    const { container } = await open()
    expect(container).toHaveTextContent('1× <img src=x>')
    expect(container.querySelector('img')).toBeNull()
  })

  it.each([
    ['after 30 seconds', () => tick(30_000)],
    [
      'when the page gets the focus',
      () => act(() => void window.dispatchEvent(new Event('focus'))),
    ],
    ['when the table changes', () => act(() => void window.dispatchEvent(new Event('bp-table')))],
  ])('is read again %s', async (_name, happen) => {
    await open()
    bill.mockImplementation(() => json(200, OPEN_BILL))
    await happen()
    await tick()
    expect(bill).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Ya en la mesa')).toBeInTheDocument()
  })

  it.each([
    ['no connection', () => Promise.reject(new Error('down'))],
    ['too many reads', () => refused(429, 'rate_limited')],
    ['a service that is down', () => refused(503, 'booking_unavailable')],
  ])('stays as it was after %s', async (_name, answer) => {
    bill.mockImplementation(() => json(200, OPEN_BILL))
    await open()
    bill.mockImplementation(answer)
    await tick(30_000)
    expect(bill).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Ya en la mesa')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('goes away when the bill is paid', async () => {
    bill.mockImplementation(() => json(200, OPEN_BILL))
    await open()
    bill.mockImplementation(() => json(200, NO_BILL))
    await tick(30_000)
    expect(screen.queryByText('Ya en la mesa')).not.toBeInTheDocument()
  })

  it('is no longer read once the table is left', async () => {
    const { unmount } = await open()
    unmount()
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('bp-table'))
    await tick(60_000)
    expect(bill).toHaveBeenCalledTimes(1)
  })
})

describe('the texts of the table service', () => {
  it.each(Object.entries({ es, gl, en, pt }))('are complete in %s', (_lang, copy) => {
    const texts = (copy.table as { service?: Record<string, string> }).service ?? {}
    expect(Object.keys(texts).sort()).toEqual([...KEYS].sort())
    for (const key of KEYS) expect(texts[key]?.trim(), key).toBeTruthy()
    for (const key of ['sent', 'help']) expect(texts[key]).toContain('{label}')
    expect(texts['billTotal']).toContain('{total}')
  })

  it.each([
    ['gl', gl],
    ['en', en],
    ['pt', pt],
  ] as const)('are the ones shown in %s', async (lang, copy) => {
    const texts = (copy.table as unknown as { service: Record<string, string> }).service
    await open(lang)
    expect(screen.getByRole('link', { name: texts['order'] })).toBeInTheDocument()
    await press(String(texts['waiter']))
    expect(screen.getByRole('status')).toHaveTextContent(String(texts['sentTitle']))
    expect(button(String(texts['bill']))).toBeEnabled()
  })
})
