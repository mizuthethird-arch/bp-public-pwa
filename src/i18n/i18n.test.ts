import { describe, expect, it } from 'vitest'
import es from './es.json'
import gl from './gl.json'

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

describe('the Spanish and Galician copy', () => {
  it('has the same keys in both languages', () => {
    expect(keys(gl as Tree)).toEqual(keys(es as Tree))
  })

  it('has no empty text', () => {
    for (const locale of [es, gl]) {
      for (const text of texts(locale as Tree)) expect(text.trim()).not.toBe('')
    }
  })

  it('keeps the same placeholders in both languages', () => {
    const spanish = Object.fromEntries(keys(es as Tree).map((key) => [key, get(es as Tree, key)]))
    for (const [key, text] of Object.entries(spanish)) {
      expect(placeholders(get(gl as Tree, key))).toEqual(placeholders(text))
    }
  })

  it('has a message for every state of the public flows', () => {
    for (const locale of [es, gl]) {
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
