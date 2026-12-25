import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { POLICY_VERSION as ACCOUNT_POLICY_VERSION } from '../account/api'
import { FIXTURE, inEveryLanguage } from './fixtures'
import {
  DEMO_NOTICE,
  LEGAL,
  LEGAL_OWNER,
  POLICY_VERSION,
  PROCESSORS,
  STORAGE,
  type LegalPage,
} from './legal'
import { LANGS } from './lang'
import { renderSite } from './render'
import type { Lang } from './types'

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

const PHONE = /tel[eé]fono|telefone|phone/i

const textOf = (lang: Lang, page: LegalPage) =>
  LEGAL[lang][page].sections
    .flatMap((section) => [...section.paragraphs, ...(section.list ?? [])])
    .join('\n')

const sectionText = (lang: Lang, page: LegalPage, index: number) => {
  const section = LEGAL[lang][page].sections.at(index)
  return [...(section?.paragraphs ?? []), ...(section?.list ?? [])].join('\n')
}

const IN_FORCE: Record<Lang, string> = {
  es: '1 de enero de 2027',
  gl: '1 de xaneiro de 2027',
  en: '1 January 2027',
  pt: '1 de janeiro de 2027',
}

const DRAFT: Record<Lang, string> = {
  es: 'borrador',
  gl: 'borrador',
  en: 'draft',
  pt: 'rascunho',
}

const GIFT_CARDS: Record<Lang, RegExp> = {
  es: /tarjetas regalo/i,
  gl: /tarxetas regalo/i,
  en: /gift cards/i,
  pt: /cartões-presente/i,
}

const GUEST_RECORD = /sin cuenta|sen conta|without an account|sem conta/i

const PLACEHOLDER = /\[[^\]"]*pendiente/i

const processorText = (service: string, lang: Lang) =>
  PROCESSORS.find((processor) => processor.service === service)?.[lang]

const listSizes = (lang: Lang) =>
  LEGAL[lang].privacidad.sections.map((section) => section.list?.length ?? 0)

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
      'channels',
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

  it.each(LANGS)('give every page the same sections and list items in %s', (lang) => {
    for (const page of ['privacidad', 'aviso-legal', 'cookies'] as const) {
      expect(LEGAL[lang][page].sections.length).toBe(LEGAL.es[page].sections.length)
    }
    expect(listSizes(lang)).toEqual(listSizes('es'))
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

describe('the lists of facts of the legal pages', () => {
  const sectionsOf = (lang: Lang, page: LegalPage) => {
    const file = `${lang === 'es' ? '' : `${lang}/`}${page}/index.html`
    const doc = new DOMParser().parseFromString(read(file), 'text/html')
    expect(doc.querySelectorAll('.legal dl.facts')).toHaveLength(page === 'aviso-legal' ? 0 : 1)
    return [...doc.querySelectorAll('.legal section')]
  }
  const factsIn = (lang: Lang, page: LegalPage, heading: string) =>
    sectionsOf(lang, page)
      .find((section) => section.querySelector('h2')?.textContent === heading)
      ?.querySelectorAll('dl.facts dt').length

  it.each([
    ['es', 'Dónde están tus datos', 'Qué guardamos'],
    ['gl', 'Onde están os teus datos', 'Que gardamos'],
    ['en', 'Where your data is', 'What we store'],
    ['pt', 'Onde estão os teus dados', 'O que guardamos'],
  ] as const)('sit in the section that announces them in %s', (lang, data, stored) => {
    expect(factsIn(lang, 'privacidad', data)).toBe(PROCESSORS.length)
    expect(factsIn(lang, 'cookies', stored)).toBe(STORAGE.length)
  })

  it.each(LANGS)('leave no section with only a heading in %s', (lang) => {
    for (const page of ['privacidad', 'aviso-legal', 'cookies'] as const) {
      for (const section of sectionsOf(lang, page)) {
        expect(section.children.length, section.textContent).toBeGreaterThan(1)
      }
    }
  })

  it.each(LANGS)('and every other text have no double full stop in %s', (lang) => {
    for (const page of ['privacidad', 'aviso-legal', 'cookies'] as const) {
      for (const section of sectionsOf(lang, page)) expect(section.textContent).not.toContain('..')
    }
    for (const item of [...PROCESSORS, ...STORAGE]) expect(item[lang]).not.toContain('..')
  })
})

describe('the policy version 2027-01', () => {
  it('is the current version', () => {
    expect(POLICY_VERSION).toBe('2027-01')
  })

  it.each(LANGS)('shows no old date in %s', (lang) => {
    expect(textOf(lang, 'privacidad')).not.toMatch(
      /17 (de )?(diciembre|decembro|december|dezembro)/i,
    )
  })

  it.each(LANGS)('says what payments, orders and messages keep in %s', (lang) => {
    expect(processorText('payments', lang)).toMatch(/online/i)
    expect(processorText('payments', lang)).toMatch(/\b4\b/)
    expect(processorText('ordering', lang)).toBeTruthy()
    expect(processorText('ordering', lang)).not.toMatch(PHONE)
    expect(processorText('notify', lang)).toMatch(PHONE)
    expect(processorText('notify', lang)).toMatch(/SMS/)
    expect(processorText('notify', lang)).toMatch(/WhatsApp/)
    expect(processorText('channels', lang)).toMatch(/WhatsApp/)
  })

  it.each(LANGS)('covers saved cards, SMS, WhatsApp and the periods in %s', (lang) => {
    const text = textOf(lang, 'privacidad')
    expect(text).toMatch(/tarjetas guardadas|tarxetas gardadas|saved cards|cartões guardados/i)
    expect(text).toMatch(/SMS/)
    expect(text).toMatch(/WhatsApp/)
    expect(text).toMatch(/\bBAJA\b/)
    expect(text).toMatch(/\b90\b/)
    expect(text).toMatch(/\b30\b/)
  })

  it.each(LANGS)('claims no signed contracts and no lack of transfers in %s', (lang) => {
    const text = textOf(lang, 'privacidad')
    expect(text).not.toMatch(/contrato (firmado|asinado|assinado)|signed contract/i)
    expect(text).not.toMatch(
      /(no hay|non hai|there are no|não há) transfer[^.]*(Económico Europe[ou]|European Economic Area)/i,
    )
  })

  it.each(LANGS)('explains online payment, Bizum and paying at pickup in %s', (lang) => {
    const text = textOf(lang, 'aviso-legal')
    expect(text).toMatch(/online/i)
    expect(text).toMatch(/Bizum/)
    expect(text).toMatch(/al recoger|ao recoller|at pickup|ao levantar/i)
  })
})

describe('the demo values of the legal pages', () => {
  it('replace the pending placeholders with one notice', async () => {
    expect(await import('./legal')).not.toHaveProperty('LEGAL_PENDING')
    expect(DEMO_NOTICE).toBe('DEMO, pendiente de confirmar')
  })

  it('name an owner that cannot be a real one', () => {
    expect(LEGAL_OWNER.name).toContain('Demo')
    expect(LEGAL_OWNER.nif).toBe('B00000001')
    expect(LEGAL_OWNER.email).toMatch(/@example\.com$/)
    expect(LEGAL_OWNER.address).toContain('Ejemplo')
    expect(LEGAL_OWNER.registry).toContain('Ejemplo')
    for (const value of Object.values(LEGAL_OWNER)) {
      expect(value).not.toMatch(PLACEHOLDER)
      expect(value).not.toContain('undefined')
    }
  })

  it.each(LANGS)('leave no placeholder and no missing value in %s', (lang) => {
    for (const page of ['privacidad', 'aviso-legal', 'cookies'] as const) {
      const text = JSON.stringify(LEGAL[lang][page])
      expect(text).not.toMatch(PLACEHOLDER)
      expect(text).not.toContain('undefined')
    }
  })

  it.each(LANGS)('carry the notice beside every demo value in %s', (lang) => {
    expect(sectionText(lang, 'privacidad', 0)).toContain(DEMO_NOTICE)
    expect(sectionText(lang, 'privacidad', 4)).toContain(DEMO_NOTICE)
    expect(sectionText(lang, 'privacidad', -1)).toContain(DEMO_NOTICE)
    expect(sectionText(lang, 'aviso-legal', 0)).toContain(DEMO_NOTICE)
  })

  it.each(LANGS)('give the date of the draft policy in %s', (lang) => {
    const text = sectionText(lang, 'privacidad', -1)
    expect(text).toContain(IN_FORCE[lang])
    expect(text).toContain(DRAFT[lang])
  })

  it.each(LANGS)('name the example providers in %s', (lang) => {
    const text = sectionText(lang, 'privacidad', 4)
    expect(text).toContain('Alojamiento Ejemplo')
    expect(text).toContain('Correo Ejemplo')
    expect(text).toContain('Pagos Ejemplo')
    expect(text).toContain('Mensajes Ejemplo')
  })

  it.each(LANGS)('give the retention periods in %s', (lang) => {
    const text = sectionText(lang, 'privacidad', 2)
    const guestRecord = text.split('\n').find((line) => GUEST_RECORD.test(line))
    expect(guestRecord).toMatch(/\b12\b/)
    expect(text).toMatch(/\b30\b/)
    expect(text).toMatch(/\b90\b/)
    expect(text).toMatch(GIFT_CARDS[lang])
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
