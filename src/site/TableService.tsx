import { useCallback, useEffect, useState } from 'react'
import { call, post } from './checkout'
import { TABLE_TEXTS } from './checkout-texts'
import { formatPrice } from './format'
import { keepFresh } from './live'
import { pathOf } from './pages'
import type { Lang } from './types'

type Kind = 'waiter' | 'bill'

interface Bill {
  lines: { name: string; qty: number; total_cents: number }[]
  total_cents: number
  paid_cents: number
}

const DEAD_CODES = ['not_found', 'qr_rotated']

/** What a table can ask for: more dishes, the waiter or the bill, with what it has ordered so far. */
export function TableService({
  lang,
  token,
  label,
  fetcher,
}: {
  lang: Lang
  token: string
  label: string
  fetcher: typeof fetch
}) {
  const { dead, service: texts } = TABLE_TEXTS[lang]
  const [bill, setBill] = useState<Bill | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [sent, setSent] = useState<Kind | null>(null)
  const [problem, setProblem] = useState('')
  const url = `/api/v1/qr/${token}`

  const readBill = useCallback(async (): Promise<void> => {
    const answer = await call<Bill>(fetcher, `${url}/bill`, { cache: 'no-store' })
    if (answer.ok) setBill(answer.value)
  }, [fetcher, url])

  useEffect(() => {
    const refresh = (): void => void readBill()
    const stop = keepFresh(document, refresh)
    window.addEventListener('bp-table', refresh)
    return () => {
      stop()
      window.removeEventListener('bp-table', refresh)
    }
  }, [readBill])

  const ask = async (kind: Kind): Promise<void> => {
    setIsSending(true)
    setSent(null)
    setProblem('')
    const answer = await call(fetcher, `${url}/calls`, post({ kind }))
    if (answer.ok) {
      if (kind === 'bill') await readBill()
      setSent(kind)
    } else if (DEAD_CODES.includes(answer.code)) setProblem(dead)
    else setProblem(answer.code === 'rate_limited' ? texts.tooMany : texts.failed)
    setIsSending(false)
  }

  const withLabel = (text: string) => text.replace('{label}', () => label)
  const left = bill === null ? null : formatPrice(bill.total_cents - bill.paid_cents)

  return (
    <div className="table-service">
      <a className="btn btn-primary" href={pathOf('carta', lang)}>
        {texts.order}
      </a>
      <button type="button" className="btn" disabled={isSending} onClick={() => void ask('waiter')}>
        {texts.waiter}
      </button>
      <button type="button" className="btn" disabled={isSending} onClick={() => void ask('bill')}>
        {texts.bill}
      </button>
      {sent === 'waiter' && (
        <div className="toast toast-ok" role="status">
          <div>
            <div className="tt">{texts.sentTitle}</div>
            {withLabel(texts.sent)}
          </div>
        </div>
      )}
      {sent === 'bill' && (
        <div className="toast toast-info" role="status">
          <div>
            <div className="tt">{texts.billTitle}</div>
            {left !== null && `${texts.billTotal.replace('{total}', left)} `}
            {texts.billPay}
          </div>
        </div>
      )}
      {problem !== '' && (
        <p className="err" role="alert">
          {problem}
        </p>
      )}
      {bill !== null && bill.lines.length > 0 && (
        <div className="card-flat col">
          <div className="row between">
            <b>{texts.open}</b>
            <span className="tag st-ok">{texts.opened}</span>
          </div>
          {bill.lines.map((line, index) => (
            <div key={index} className="sum">
              <span>{`${String(line.qty)}× ${line.name}`}</span>
              <span>{formatPrice(line.total_cents)}</span>
            </div>
          ))}
          {bill.paid_cents > 0 && (
            <div className="sum">
              <span>{texts.paid}</span>
              <span>-{formatPrice(bill.paid_cents)}</span>
            </div>
          )}
          <div className="sum tot">
            <span>{texts.total}</span>
            <span>{left}</span>
          </div>
        </div>
      )}
      <p className="help">{withLabel(texts.help)}</p>
    </div>
  )
}
