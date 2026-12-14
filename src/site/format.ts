/** 1250 cents as "12,50 €". */
export function formatPrice(cents: number): string {
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`
}

/** The prices of a dish: one for a dish with one size, "Media 11,00 € · Ración 19,00 €" for several. */
export function formatPrices(variants: { name: string; price_cents: number }[]): string {
  if (variants.length === 1)
    return formatPrice((variants[0] as { price_cents: number }).price_cents)
  return variants
    .map((variant) => `${variant.name} ${formatPrice(variant.price_cents)}`)
    .join(' · ')
}
