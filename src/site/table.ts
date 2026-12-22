import { call, type Answer } from './checkout'

export const TABLE_KEY = 'bp-table'
const MAX_AGE_MS = 4 * 60 * 60 * 1000
const TOKEN = /^[0-9a-f]{32}$/

export interface Table {
  token: string
  label: string
  zone: string
  /** When the QR was scanned. */
  at: number
}

const isTable = (value: unknown): value is Table => {
  const table = value as Table
  return (
    TOKEN.test(table.token) &&
    typeof table.label === 'string' &&
    typeof table.zone === 'string' &&
    typeof table.at === 'number'
  )
}

/** The table scanned in this visit; null when there is none, it cannot be read or it is older than four hours. */
export function readTable(
  storage: Pick<Storage, 'getItem'>,
  now: number = Date.now(),
): Table | null {
  try {
    const table = JSON.parse(storage.getItem(TABLE_KEY) ?? 'null') as unknown
    return isTable(table) && now - table.at <= MAX_AGE_MS ? table : null
  } catch {
    return null
  }
}

export function saveTable(storage: Pick<Storage, 'setItem'>, table: Table): void {
  storage.setItem(TABLE_KEY, JSON.stringify(table))
}

export function clearTable(storage: Pick<Storage, 'removeItem'>): void {
  storage.removeItem(TABLE_KEY)
}

/** The token of a table QR, from the hash of its address. */
export function tokenOf(hash: string): string | null {
  const token = hash.startsWith('#mesa=') ? hash.slice('#mesa='.length) : ''
  return TOKEN.test(token) ? token : null
}

export function fetchTable(
  fetcher: typeof fetch,
  token: string,
): Promise<Answer<{ table_label: string; zone_name: string }>> {
  return call(fetcher, `/api/v1/qr/${token}`, { cache: 'no-store' })
}
