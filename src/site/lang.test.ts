import { describe, expect, it } from 'vitest'
import { accountUrl, safeReturn, signInUrl } from '../account/session'
import { ACCOUNT_TEXTS } from '../account/texts'
import { dateTile } from '../content/dates'
import { TEXTS as PAGE_TEXTS } from '../i18n'
import { trackingUrl } from './checkout'
import { CHECKOUT_TEXTS, TABLE_TEXTS } from './checkout-texts'
import { apiLang, LANGS, langOf, prefixOf } from './lang'
import { privacyPath } from './legal'
import { TEXTS } from './texts'

describe('the languages of the site', () => {
  it('are Spanish, Galician, English and Portuguese, each with its texts', () => {
    expect(LANGS).toEqual(['es', 'gl', 'en', 'pt'])
    for (const texts of [PAGE_TEXTS, TEXTS, ACCOUNT_TEXTS, CHECKOUT_TEXTS, TABLE_TEXTS]) {
      expect(Object.keys(texts).sort()).toEqual([...LANGS].sort())
    }
  })

  it('have a path prefix, but for Spanish', () => {
    expect(LANGS.map(prefixOf)).toEqual(['', '/gl', '/en', '/pt'])
  })

  it('are read from the page, and anything else is Spanish', () => {
    expect(LANGS.map(langOf)).toEqual(LANGS)
    for (const value of [undefined, '', 'fr', 'EN', 'constructor', '<b>']) {
      expect(langOf(value)).toBe('es')
    }
  })

  it('go to the APIs as Spanish or Galician', () => {
    expect(LANGS.map(apiLang)).toEqual(['es', 'gl', 'es', 'es'])
  })
})

describe.each(['en', 'pt'] as const)('the links in %s', (lang) => {
  it('stay in the language', () => {
    expect(accountUrl(lang)).toBe(`/${lang}/cuenta`)
    expect(privacyPath(lang)).toBe(`/${lang}/privacidad`)
    expect(trackingUrl('o-1', 'tok', lang)).toBe(`/${lang}/pedido?id=o-1#tok`)
    expect(signInUrl(lang, `/${lang}/cuenta`)).toBe(`/${lang}/entrar?next=%2F${lang}%2Fcuenta`)
  })

  it('never return to another site', () => {
    expect(safeReturn(`/${lang}/cuenta?v=pedidos`, lang)).toBe(`/${lang}/cuenta?v=pedidos`)
    for (const value of [null, 'https://evil.test/', '//evil.test', '/\\evil.test']) {
      expect(safeReturn(value, lang)).toBe(`/${lang}/cuenta`)
    }
  })
})

describe('the date of an event', () => {
  it.each([
    ['en', /^Sun/, /^Dec/],
    ['pt', /^dom/, /^dez/],
  ] as const)('is written in %s', (lang, weekday, month) => {
    const tile = dateTile('2026-12-20T20:00:00.000Z', lang)
    expect(tile.weekday).toMatch(weekday)
    expect(tile.day).toBe('20')
    expect(tile.month).toMatch(month)
  })
})
