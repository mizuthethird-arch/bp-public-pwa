import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { FIXTURE } from './fixtures'
import { renderSite } from './render'

const dir = mkdtempSync(join(tmpdir(), 'site-'))
const assets = { script: '/p/assets/islands.js', style: '/p/assets/site.css' }
const files = renderSite(FIXTURE, dir, assets, new Date('2026-12-14T10:00:00.000Z'))
const read = (path: string) => readFileSync(join(dir, path), 'utf8')

const PAGES = [
  ['index.html', 'es', '/'],
  ['carta/index.html', 'es', '/carta'],
  ['hoy/index.html', 'es', '/hoy'],
  ['visitanos/index.html', 'es', '/visitanos'],
  ['agenda/index.html', 'es', '/agenda'],
  ['historia/index.html', 'es', '/historia'],
  ['pedir/index.html', 'es', '/pedir'],
  ['pedido/index.html', 'es', '/pedido'],
  ['cuenta/index.html', 'es', '/cuenta'],
  ['entrar/index.html', 'es', '/entrar'],
  ['restablecer/index.html', 'es', '/restablecer'],
  ['privacidad/index.html', 'es', '/privacidad'],
  ['aviso-legal/index.html', 'es', '/aviso-legal'],
  ['cookies/index.html', 'es', '/cookies'],
  ['gl/index.html', 'gl', '/gl/'],
  ['gl/carta/index.html', 'gl', '/gl/carta'],
  ['gl/hoy/index.html', 'gl', '/gl/hoy'],
  ['gl/visitanos/index.html', 'gl', '/gl/visitanos'],
  ['gl/agenda/index.html', 'gl', '/gl/agenda'],
  ['gl/historia/index.html', 'gl', '/gl/historia'],
  ['gl/pedir/index.html', 'gl', '/gl/pedir'],
  ['gl/pedido/index.html', 'gl', '/gl/pedido'],
  ['gl/cuenta/index.html', 'gl', '/gl/cuenta'],
  ['gl/entrar/index.html', 'gl', '/gl/entrar'],
  ['gl/restablecer/index.html', 'gl', '/gl/restablecer'],
  ['gl/privacidad/index.html', 'gl', '/gl/privacidad'],
  ['gl/aviso-legal/index.html', 'gl', '/gl/aviso-legal'],
  ['gl/cookies/index.html', 'gl', '/gl/cookies'],
] as const

describe('the checkout page', () => {
  it('holds the checkout island in its language, is kept out of search and the cart links to it', () => {
    const es = read('pedir/index.html')
    expect(es).toContain('<div data-island="checkout" data-lang="es"></div>')
    expect(es).toContain('<meta name="robots" content="noindex"/>')
    expect(read('gl/pedir/index.html')).toContain('data-lang="gl"')
    expect(read('carta/index.html')).toContain('data-href="/pedir"')
    expect(read('gl/carta/index.html')).toContain('data-href="/gl/pedir"')
    expect(read('carta/index.html')).not.toContain('noindex')
  })
})

describe('the tracking page', () => {
  it('holds the tracking island in its language and is kept out of search', () => {
    const es = read('pedido/index.html')
    expect(es).toContain('<div data-island="tracking" data-lang="es"></div>')
    expect(es).toContain('<meta name="robots" content="noindex"/>')
    expect(read('gl/pedido/index.html')).toContain('data-island="tracking" data-lang="gl"')
  })
})

describe('the account pages', () => {
  it('hold their islands in their language, stay out of search and the tabs link to the account', () => {
    const pages = [
      ['cuenta/index.html', 'account'],
      ['entrar/index.html', 'sign-in'],
      ['restablecer/index.html', 'reset-password'],
    ] as const
    for (const [file, island] of pages) {
      expect(read(file)).toContain(`<div data-island="${island}" data-lang="es"></div>`)
      expect(read(file)).toContain('<meta name="robots" content="noindex"/>')
      expect(read(`gl/${file}`)).toContain(`<div data-island="${island}" data-lang="gl"></div>`)
    }
    expect(read('carta/index.html')).toContain('href="/cuenta"')
    expect(read('gl/carta/index.html')).toContain('href="/gl/cuenta"')
  })
})

describe('the prerendered site', () => {
  it('writes the nine pages in Spanish and in Galician', () => {
    for (const [file] of PAGES) expect(existsSync(join(dir, file))).toBe(true)
    expect([...files].sort()).toEqual(PAGES.map(([file]) => file).sort())
  })

  it.each(PAGES)(
    '%s has a title, a description, a canonical link and both hreflang links',
    (file, lang, path) => {
      const html = read(file)
      expect(html).toContain(`<html lang="${lang}">`)
      expect(html).toMatch(/<title>[^<]{5,}<\/title>/)
      expect(html).toMatch(/<meta name="description" content="[^"]{20,}"/)
      expect(html).toContain(`<link rel="canonical" href="https://public.bp.localhost${path}"/>`)
      expect(html).toMatch(
        /<link rel="alternate" hreflang="es" href="https:\/\/public\.bp\.localhost[^"]*"\/>/,
      )
      expect(html).toMatch(
        /<link rel="alternate" hreflang="gl" href="https:\/\/public\.bp\.localhost\/gl[^"]*"\/>/,
      )
      expect(html).toContain('<script type="application/ld+json">')
      expect(html).toContain('"@type":"Restaurant"')
    },
  )

  it('names the Spanish and the Galician page of each route as alternates of each other', () => {
    expect(read('carta/index.html')).toContain(
      'hreflang="gl" href="https://public.bp.localhost/gl/carta"',
    )
    expect(read('gl/carta/index.html')).toContain(
      'hreflang="es" href="https://public.bp.localhost/carta"',
    )
    expect(read('index.html')).toContain('hreflang="gl" href="https://public.bp.localhost/gl/"')
  })

  it('shows the dishes with prices from cents and allergen names', () => {
    const html = read('carta/index.html')
    expect(html).toContain('Pulpo á feira')
    expect(html).toContain('11,00 €')
    expect(html).toContain('Moluscos')
    expect(read('gl/carta/index.html')).toContain('Alérxenos')
  })

  it('hydrates only islands: no page loads the whole app and every script is one island bundle', () => {
    const html = read('carta/index.html')
    expect(html).toContain('data-island="availability"')
    expect(html).toContain('data-island="cart"')
    expect(html).not.toContain('id="root"')
    expect(html.match(/<script src=/g)).toHaveLength(1)
    expect(html).toContain('<script src="/p/assets/islands.js" defer=""></script>')
  })

  it('writes inline JSON-LD only, and lists its hash for the CSP', () => {
    const html = read('index.html')
    const ld = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(html)?.[1] ?? ''
    expect(JSON.parse(ld)).toMatchObject({ '@type': 'Restaurant', name: 'Bar Praza' })
    const hash = createHash('sha256').update(ld).digest('base64')
    expect(read('csp.conf')).toContain(`'sha256-${hash}'`)
    expect(html).not.toMatch(/<script(?![^>]*(src=|type="application\/ld\+json"))/)
    expect(html).not.toMatch(/\son[a-z]+=/)
  })

  it('writes srcset in lower case so every parser reads it', () => {
    expect(read('carta/index.html')).toContain(
      ' srcset="https://bp.localhost/media/p-2/thumb.webp 480w, ',
    )
  })

  it('preloads the fonts of the first paint from the same origin', () => {
    expect(read('index.html')).toContain(
      '<link rel="preload" as="font" type="font/woff2" href="/p/fonts/archivo-latin-400-normal.woff2" crossorigin=""/>',
    )
  })

  it('sets no cookie and links no third party', () => {
    for (const [file] of PAGES) {
      const html = read(file)
      expect(html).not.toContain('document.cookie')
      expect(html).not.toMatch(
        /(src|href)="https?:\/\/(?!public\.bp\.localhost|bp\.localhost|maps\.example)/,
      )
    }
  })

  it('answers the venue on the Visítanos page and the day on Hoy', () => {
    expect(read('visitanos/index.html')).toContain('Praza Maior 1')
    expect(read('hoy/index.html')).toContain('14')
  })
})

describe('the agenda and Historia pages', () => {
  it('are indexed, prerendered with the events and carry the events as JSON-LD', () => {
    const html = read('agenda/index.html')
    expect(html).not.toContain('noindex')
    expect(html).toContain('Celta - Depor')
    expect(html).toContain('"@type":"Event"')
    expect(read('gl/historia/index.html')).toContain('Desde 1962')
    expect(read('historia/index.html')).toContain('<a href="/agenda"')
  })

  it('list the JSON-LD of the agenda in the CSP hashes', () => {
    const html = read('agenda/index.html')
    const ld = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(html)?.[1] ?? ''
    const hash = createHash('sha256').update(ld).digest('base64')
    expect(read('csp.conf')).toContain(`'sha256-${hash}'`)
  })
})

describe('the table of a scanned QR', () => {
  it.each(PAGES)('has its place before the content of %s', (path, lang) => {
    const page = new DOMParser().parseFromString(read(path), 'text/html')
    const islands = page.querySelectorAll('div[data-island="table"]')
    expect(islands).toHaveLength(1)
    const island = islands[0] as HTMLElement
    expect(island.dataset['lang']).toBe(lang)
    expect(island.textContent).toBe('')
    const main = page.querySelector('main') as HTMLElement
    expect(island.compareDocumentPosition(main)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
