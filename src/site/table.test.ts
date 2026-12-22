import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearTable,
  fetchTable,
  readTable,
  saveTable,
  TABLE_KEY,
  tokenOf,
  type Table,
} from './table'

const TOKEN = 'a1'.repeat(16)
const NOW = Date.parse('2026-12-17T13:00:00.000Z')
const FOUR_HOURS = 4 * 60 * 60 * 1000
const table: Table = { token: TOKEN, label: '4', zone: 'Terraza', at: NOW }

const answer = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))

beforeEach(() => sessionStorage.clear())

describe('tokenOf', () => {
  it('reads the token of a table QR', () => {
    expect(tokenOf(`#mesa=${TOKEN}`)).toBe(TOKEN)
  })

  it.each([
    ['no hash', ''],
    ['an empty hash', '#'],
    ['no token', '#mesa='],
    ['another key', `#token=${TOKEN}`],
    ['no hash sign', `mesa=${TOKEN}`],
    ['a short token', `#mesa=${TOKEN.slice(1)}`],
    ['a long token', `#mesa=${TOKEN}a`],
    ['upper case', `#mesa=${TOKEN.toUpperCase()}`],
    ['letters that are not hexadecimal', `#mesa=${'g'.repeat(32)}`],
    ['text after the token', `#mesa=${TOKEN}&x=1`],
    ['text before the key', `#x=1&mesa=${TOKEN}`],
    ['a line break after the token', `#mesa=${TOKEN}\n`],
    ['a path instead of a token', '#mesa=../../orders'],
  ])('answers null for %s', (_case, hash) => {
    expect(tokenOf(hash)).toBeNull()
  })
})

describe('the table of this visit', () => {
  it('is kept under its own key, read back and cleared', () => {
    expect(TABLE_KEY).toBe('bp-table')
    saveTable(sessionStorage, table)
    expect(JSON.parse(sessionStorage.getItem(TABLE_KEY) as string)).toEqual(table)
    expect(readTable(sessionStorage, NOW)).toEqual(table)
    clearTable(sessionStorage)
    expect(sessionStorage.getItem(TABLE_KEY)).toBeNull()
    expect(readTable(sessionStorage, NOW)).toBeNull()
  })

  it('is replaced by the last table saved', () => {
    saveTable(sessionStorage, table)
    saveTable(sessionStorage, { ...table, label: '7' })
    expect(readTable(sessionStorage, NOW)?.label).toBe('7')
  })

  it('lasts four hours', () => {
    saveTable(sessionStorage, table)
    expect(readTable(sessionStorage, NOW + FOUR_HOURS)).toEqual(table)
    expect(readTable(sessionStorage, NOW + FOUR_HOURS + 1)).toBeNull()
  })

  it('uses the clock of the device by default', () => {
    saveTable(sessionStorage, { ...table, at: Date.now() })
    expect(readTable(sessionStorage)?.label).toBe('4')
    saveTable(sessionStorage, { ...table, at: Date.now() - FOUR_HOURS - 1000 })
    expect(readTable(sessionStorage)).toBeNull()
  })

  it.each([
    ['broken JSON', '{'],
    ['null', 'null'],
    ['a text', '"4"'],
    ['a list', '[]'],
    ['an object without fields', '{}'],
    ['a label that is not a text', JSON.stringify({ ...table, label: 4 })],
    ['a zone that is missing', JSON.stringify({ ...table, zone: undefined })],
    ['a time that is not a number', JSON.stringify({ ...table, at: 'now' })],
    ['a token that is not a token', JSON.stringify({ ...table, token: '../orders' })],
  ])('is null for %s', (_case, saved) => {
    sessionStorage.setItem('bp-table', saved)
    expect(readTable(sessionStorage, NOW)).toBeNull()
  })

  it('is null when the storage cannot be read', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
    } as unknown as Storage
    expect(readTable(blocked, NOW)).toBeNull()
  })
})

describe('fetchTable', () => {
  it('asks for the table of a token without cache', async () => {
    const value = { table_label: '4', zone_name: 'Terraza' }
    const fetcher = answer(200, value)
    expect(await fetchTable(fetcher, TOKEN)).toEqual({ ok: true, value })
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(`/api/v1/qr/${TOKEN}`, { cache: 'no-store' })
  })

  it.each([
    [404, 'not_found', 'not_found'],
    [410, 'qr_rotated', 'qr_rotated'],
    [429, 'too_many_requests', 'rate_limited'],
    [503, 'venue_unavailable', 'venue_unavailable'],
  ])('answers the code of a %i', async (status, sent, code) => {
    expect(await fetchTable(answer(status, { error: { code: sent } }), TOKEN)).toEqual({
      ok: false,
      code,
    })
  })

  it('answers network when the site cannot be reached or the answer cannot be read', async () => {
    const failed = { ok: false, code: 'network' }
    expect(await fetchTable(vi.fn().mockRejectedValue(new Error('down')), TOKEN)).toEqual(failed)
    const page = vi.fn().mockResolvedValue(new Response('<html>', { status: 502 }))
    expect(await fetchTable(page, TOKEN)).toEqual(failed)
  })
})
