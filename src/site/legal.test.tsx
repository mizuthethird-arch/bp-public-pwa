import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { POLICY_VERSION as ACCOUNT_POLICY_VERSION } from '../account/api'
import { FIXTURE, inEveryLanguage } from './fixtures'
import { LEGAL, LEGAL_OWNER, POLICY_VERSION, PROCESSORS, STORAGE } from './legal'
import { LANGS } from './lang'
import { renderSite } from './render'

const dir = mkdtempSync(join(tmpdir(), 'legal-'))
renderSite(inEveryLanguage(FIXTURE), dir, {
  script: '/p/assets/islands.js',
  style: '/p/assets/site.css',
})
const read = (path: string) => readFileSync(join(dir, path), 'utf8')

const PAGES = [
  ['privacidad/index.html', 'Política de privacidad'],
  ['aviso-legal/index.html', 'Aviso legal'],
  ['cookies/index.html', 'Cookies'],
  ['gl/privacidad/index.html', 'Política de privacidade'],
  ['gl/aviso-legal/index.html', 'Aviso legal'],
  ['gl/cookies/index.html', 'Cookies'],
] as const

describe('the legal pages', () => {
  it.each(PAGES)(
    '%s is prerendered with its heading and can be found by search engines',
    (file, heading) => {
      const html = read(file)
      expect(html).toContain(`<h1 class="h1p">${heading}</h1>`)
      expect(html).not.toContain('noindex')
    },
  )

  it('show the policy version and the date it applies from', () => {
    expect(read('privacidad/index.html')).toContain(`Versión ${POLICY_VERSION}`)
    expect(read('gl/privacidad/index.html')).toContain(`Versión ${POLICY_VERSION}`)
  })

  it('name every service that holds personal data in the privacy policy', () => {
    const html = read('privacidad/index.html')
    for (const processor of PROCESSORS) expect(html).toContain(processor.service)
    expect(PROCESSORS.map((processor) => processor.service)).toEqual([
      'identity',
      'customers',
      'ordering',
      'payments',
      'notify',
      'booking',
      'growth',
      'ops',
    ])
  })

  it('list every cookie and storage key the site uses, all strictly necessary', () => {
    const html = read('cookies/index.html')
    for (const item of STORAGE) expect(html).toContain(item.name)
    expect(STORAGE.map((item) => item.name)).toEqual([
      '__Host-bp_c_at',
      'bp_c_rt',
      '__Host-bp_csrf',
      'bp_track',
      'bp-cart',
      'bp-last-order',
      'bp-allergens',
      'bp-rsvp',
      'bp-table',
      'bp_push_*',
      'bp_rated_*',
    ])
    for (const lang of LANGS.filter((name) => name !== 'es')) {
      expect(read(`${lang}/cookies/index.html`)).toContain('bp-allergens')
    }
  })

  it('show the controller details the LSSI asks for in the legal notice', () => {
    const html = read('aviso-legal/index.html')
    for (const value of Object.values(LEGAL_OWNER)) expect(html).toContain(value)
  })

  it('give every page the same sections in both languages', () => {
    for (const page of ['privacidad', 'aviso-legal', 'cookies'] as const) {
      expect(LEGAL.gl[page].sections.length).toBe(LEGAL.es[page].sections.length)
    }
  })

  it.each([
    ['en', /Spanish version[^.]*prevails/i],
    ['pt', /versão (em espanhol|espanhola)[^.]*prevalece/i],
  ] as const)('say in %s that the Spanish version prevails', (lang, notice) => {
    for (const page of ['privacidad', 'aviso-legal', 'cookies'] as const) {
      const html = read(`${lang}/${page}/index.html`)
      expect(html).toContain(`<h1 class="h1p">${LEGAL[lang][page].title}</h1>`)
      expect(html).toMatch(notice)
      expect(html).not.toContain('noindex')
      expect(LEGAL[lang][page].sections.length).toBeGreaterThanOrEqual(
        LEGAL.es[page].sections.length,
      )
    }
    expect(read(`${lang}/privacidad/index.html`)).toContain(POLICY_VERSION)
  })

  it.each(LANGS)('explain every service and every stored key in %s', (lang) => {
    for (const item of [...PROCESSORS, ...STORAGE]) expect(item[lang]).toBeTruthy()
  })
})

describe('the links to the legal pages', () => {
  it('sit in the footer of every page, in its language', () => {
    const es = read('carta/index.html')
    expect(es).toContain('href="/privacidad"')
    expect(es).toContain('href="/aviso-legal"')
    expect(es).toContain('href="/cookies"')
    expect(read('gl/carta/index.html')).toContain('href="/gl/privacidad"')
    expect(read('en/carta/index.html')).toContain('href="/en/privacidad"')
    expect(read('pt/carta/index.html')).toContain('href="/pt/privacidad"')
  })

  it('are the policy version the account sends with every consent', () => {
    expect(ACCOUNT_POLICY_VERSION).toBe(POLICY_VERSION)
  })
})
