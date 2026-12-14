import { describe, expect, it } from 'vitest'
import { formatPrice, formatPrices } from './format'

describe('prices', () => {
  it('writes cents as euros with a comma', () => {
    expect(formatPrice(1250)).toBe('12,50 €')
    expect(formatPrice(300)).toBe('3,00 €')
    expect(formatPrice(5)).toBe('0,05 €')
  })

  it('writes one price for one size and every size for several', () => {
    expect(formatPrices([{ name: 'Única', price_cents: 650 }])).toBe('6,50 €')
    expect(
      formatPrices([
        { name: 'Media', price_cents: 1100 },
        { name: 'Ración', price_cents: 1900 },
      ]),
    ).toBe('Media 11,00 € · Ración 19,00 €')
  })
})
