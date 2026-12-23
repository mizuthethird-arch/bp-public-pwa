import { Fragment } from 'react'
import { formatPrice } from './format'
import type { Size } from './types'

/** The price of one size. The page script writes it again while a price by time runs. */
export function Price({ size }: { size: Size }) {
  return <span data-price-of={size.id}>{formatPrice(size.price_cents)}</span>
}

/** The prices of a dish: one for a dish with one size, "Media 11,00 € · Ración 19,00 €" for several. */
export function Prices({ sizes }: { sizes: Size[] }) {
  return sizes.map((size, index) => (
    <Fragment key={size.id}>
      {index > 0 && ' · '}
      {sizes.length > 1 && `${size.name} `}
      <Price size={size} />
    </Fragment>
  ))
}
