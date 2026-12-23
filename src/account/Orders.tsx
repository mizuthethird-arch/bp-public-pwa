import { useEffect, useState } from 'react'
import { formatPrice } from '../site/format'
import { lineKey, readCart, saveCart } from '../site/checkout'
import { prefixOf } from '../site/lang'
import type { Lang } from '../site/types'
import type { AccountApi, OrderSummary, Result } from './api'
import { ACCOUNT_TEXTS, errorText } from './texts'

interface Props {
  lang: Lang
  api: AccountApi
  session: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  guard: <T>(answer: Result<T>) => Result<T>
}

/** The orders of the customer, newest first, each one with "Repetir" that fills the cart again. */
export function Orders({ lang, api, session, guard }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [orders, setOrders] = useState<OrderSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [repeated, setRepeated] = useState<string[] | null>(null)

  useEffect(() => {
    void api.orders().then((answer) => {
      const checked = guard(answer)
      if (checked.ok) setOrders(checked.value.data)
      else setError(checked.code)
    })
  }, [api, guard])

  async function repeat(id: string) {
    const answer = guard(await api.repeat(id))
    if (!answer.ok) {
      setError(answer.code)
      return
    }
    const lines = answer.value.items.map((item) => ({
      variant_id: item.variant_id,
      name: item.name,
      price_cents: item.unit_price_cents,
      qty: item.qty,
      ...(item.modifiers !== undefined &&
        item.modifiers.length > 0 && {
          modifiers: item.modifiers.map(({ id, name }) => ({ id, name })),
        }),
    }))
    const cart = readCart(session).filter(
      (line) => !lines.some((added) => lineKey(added) === lineKey(line)),
    )
    saveCart(session, [...cart, ...lines])
    setError(null)
    setRepeated(answer.value.dropped.map((line) => line.name))
  }

  return (
    <section className="col">
      <h2 className="h2p">{texts.orders}</h2>
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {errorText(texts, error)}
        </p>
      )}
      {repeated !== null && (
        <p className="banner banner-info" role="status">
          {texts.repeated}
          {repeated.length > 0 && ` ${texts.dropped}${repeated.join(', ')}.`}{' '}
          <a href={`${prefixOf(lang)}/pedir`}>{texts.goToCart}</a>
        </p>
      )}
      {orders === null && error === null && <p className="muted">{texts.loading}</p>}
      {orders?.length === 0 && <p className="muted">{texts.noOrders}</p>}
      <ul className="list">
        {orders?.map((order) => (
          <li key={order.id} className="line">
            <span className="grow">
              <b>#{order.number}</b> · {texts.status[order.status] ?? order.status}
              <br />
              <small className="muted">{order.items_summary}</small>
            </span>
            <span className="price">{formatPrice(order.total_cents)}</span>
            <button className="btn" type="button" onClick={() => void repeat(order.id)}>
              {texts.repeat}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
