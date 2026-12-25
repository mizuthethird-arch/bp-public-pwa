import { useCallback, useEffect, useState } from 'react'
import { TABLE_TEXTS } from './checkout-texts'
import { TableService } from './TableService'
import { clearTable, fetchTable, readTable, saveTable, tokenOf } from './table'
import type { Lang } from './types'

const DEAD_CODES = ['not_found', 'qr_rotated']

/** Reads the QR of a table from the address and shows where the guests are sitting. */
export function TableBanner({
  lang,
  hash,
  fetcher,
  session,
  clearHash,
}: {
  lang: Lang
  hash: string
  fetcher: typeof fetch
  session: Storage
  clearHash: () => void
}) {
  const texts = TABLE_TEXTS[lang]
  const [token] = useState(() => tokenOf(hash))
  const [table, setTable] = useState(() => (token === null ? readTable(session) : null))
  const [problem, setProblem] = useState<'dead' | 'failed' | null>(null)

  useEffect(() => {
    const refresh = (): void => setTable(readTable(session))
    window.addEventListener('bp-table', refresh)
    return () => window.removeEventListener('bp-table', refresh)
  }, [session])

  const lookUp = useCallback((): void => {
    if (token === null) return
    void fetchTable(fetcher, token).then((answer) => {
      if (answer.ok) {
        const { table_label: label, zone_name: zone } = answer.value
        saveTable(session, { token, label, zone, at: Date.now() })
        setProblem(null)
      } else {
        clearTable(session)
        setProblem(DEAD_CODES.includes(answer.code) ? 'dead' : 'failed')
      }
      window.dispatchEvent(new Event('bp-table'))
    })
  }, [fetcher, session, token])

  useEffect(() => {
    if (token === null) return
    clearHash()
    lookUp()
  }, [token, clearHash, lookUp])

  const leave = (): void => {
    clearTable(session)
    window.dispatchEvent(new Event('bp-table'))
  }

  if (problem !== null) {
    return (
      <div className="banner banner-err" role="alert">
        <p>{problem === 'dead' ? texts.dead : texts.failed}</p>
        {problem === 'failed' && (
          <button type="button" className="btn" onClick={lookUp}>
            {texts.retry}
          </button>
        )}
      </div>
    )
  }
  if (table === null) return null
  return (
    <section className="table-band">
      <p>{table.zone}</p>
      <p className="table-name">{texts.name.replace('{label}', () => table.label)}</p>
      <p>{texts.welcome}</p>
      <TableService
        key={table.token}
        lang={lang}
        token={table.token}
        label={table.label}
        fetcher={fetcher}
      />
      <button type="button" className="btn" onClick={leave}>
        {texts.leave}
      </button>
    </section>
  )
}
