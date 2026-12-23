import { describe, expect, it } from 'vitest'
import en from './en.json'
import es from './es.json'
import gl from './gl.json'
import pt from './pt.json'

type Tree = { [key: string]: string | string[] | Tree | Tree[] }

function keys(tree: Tree | Tree[] | string[] | string, prefix = ''): string[] {
  if (typeof tree === 'string') return [prefix]
  const entries: [string, Tree | Tree[] | string[] | string][] = Array.isArray(tree)
    ? tree.map((item, index) => [String(index), item])
    : Object.entries(tree)
  return entries.flatMap(([name, value]) => keys(value, prefix === '' ? name : `${prefix}.${name}`))
}

function texts(tree: Tree | Tree[] | string[] | string): string[] {
  if (typeof tree === 'string') return [tree]
  return Object.values(tree).flatMap((value) => texts(value))
}

const placeholders = (text: string) => (text.match(/\{[a-z]+\}/g) ?? []).sort()

const LOCALES = { es, gl, en, pt }

describe('the copy of the four languages', () => {
  it.each(Object.entries(LOCALES))('has the keys of the Spanish copy in %s', (_lang, locale) => {
    expect(keys(locale as Tree)).toEqual(keys(es as Tree))
  })

  it('has no empty text', () => {
    for (const locale of Object.values(LOCALES)) {
      for (const text of texts(locale as Tree)) expect(text.trim()).not.toBe('')
    }
  })

  it.each(Object.entries(LOCALES))('keeps the same placeholders in %s', (_lang, locale) => {
    const spanish = Object.fromEntries(keys(es as Tree).map((key) => [key, get(es as Tree, key)]))
    for (const [key, text] of Object.entries(spanish)) {
      expect(placeholders(get(locale as Tree, key))).toEqual(placeholders(text))
    }
  })

  it('has a message for every state of the public flows', () => {
    for (const locale of Object.values(LOCALES)) {
      expect(locale.site.carta.empty).not.toBe('')
      expect(locale.site.carta.soldOut).not.toBe('')
      expect(locale.site.carta.banners.paused).toContain('{time}')
      expect(locale.site.carta.banners.closed).toContain('{time}')
      expect(locale.tracking.loading).not.toBe('')
      expect(locale.tracking.loadError).not.toBe('')
      expect(locale.account.loading).not.toBe('')
      for (const code of [
        'saga_failed',
        'payment_failed',
        'not_confirmed',
        'modifier_unavailable',
        'modifier_choices',
        'bundle_not_served',
      ]) {
        expect(Object.keys(locale.checkout.errors)).toContain(code)
      }
    }
  })

  it('has the texts of the allergen filter with their placeholders', () => {
    for (const locale of Object.values(LOCALES)) {
      const { filter } = locale.site.carta
      expect(filter.show).toContain('{n}')
      expect(filter.count).toContain('{shown}')
      expect(filter.count).toContain('{hidden}')
      for (const text of [filter.open, filter.title, filter.clear, filter.saveError]) {
        expect(text).not.toBe('')
      }
    }
  })

  it('names the same 14 allergens in every language, each with its own name', () => {
    for (const locale of Object.values(LOCALES)) {
      expect(new Set(Object.values(locale.account.allergenNames)).size).toBe(14)
    }
  })

  it('does not use the formal form in Spanish', () => {
    const formal = /\b(usted|ustedes|su pedido|sus datos|podemos ayudarle)\b/i
    for (const text of texts(es as Tree)) expect(text).not.toMatch(formal)
  })
})

function get(tree: Tree | Tree[], key: string): string {
  let node: Tree | Tree[] | string = tree
  for (const part of key.split('.')) node = (node as Tree)[part] as Tree | string
  return node as string
}
