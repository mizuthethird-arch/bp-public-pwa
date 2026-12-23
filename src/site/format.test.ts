import { describe, expect, it } from 'vitest'
import { formatPrice } from './format'

describe('prices', () => {
  it('writes cents as euros with a comma', () => {
    expect(formatPrice(1250)).toBe('12,50 €')
    expect(formatPrice(300)).toBe('3,00 €')
    expect(formatPrice(5)).toBe('0,05 €')
  })
})
