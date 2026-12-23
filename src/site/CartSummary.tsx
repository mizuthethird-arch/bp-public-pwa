import { useEffect, useState } from 'react'
import { lineKey, lineLabel, readCart } from './checkout'
import { CHECKOUT_TEXTS } from './checkout-texts'
import { formatPrice } from './format'
import type { Lang } from './types'

/** The order of this visit beside the carta, kept up to date when a dish is added. Nothing while it is empty. */
export function CartSummary({
  lang,
  href,
  storage,
}: {
  lang: Lang
  href: string
  storage: Pick<Storage, 'getItem'>
}) {
  const texts = CHECKOUT_TEXTS[lang]
  const [lines, setLines] = useState(() => readCart(storage))
  useEffect(() => {
    const refresh = (): void => setLines(readCart(storage))
    window.addEventListener('bp-cart', refresh)
    return () => window.removeEventListener('bp-cart', refresh)
  }, [storage])
  if (lines.length === 0) return null
  const total = lines.reduce((sum, line) => sum + line.price_cents * line.qty, 0)
  return (
    <section className="card col" aria-labelledby="cart-summary">
      <h2 id="cart-summary" className="t-sh">
        {texts.heading}
      </h2>
      {lines.map((line) => (
        <p key={lineKey(line)} className="sum">
          <span>{`${String(line.qty)}× ${lineLabel(line)}`}</span>
          <span>{formatPrice(line.price_cents * line.qty)}</span>
        </p>
      ))}
      <p className="sum tot">
        <span>{texts.total}</span>
        <span>{formatPrice(total)}</span>
      </p>
      <a className="btn btn-primary btn-lg" href={href}>
        {texts.place}
      </a>
    </section>
  )
}
