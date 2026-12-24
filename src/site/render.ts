import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderPage, type Assets } from './document'
import { LANGS, prefixOf } from './lang'
import { dishesOf } from './pages'
import type { Dish, Lang, Route, SiteData } from './types'

const ROUTES: Route[] = [
  'inicio',
  'carta',
  'hoy',
  'visitanos',
  'agenda',
  'historia',
  'reservar',
  'tarjeta-regalo',
  'pedir',
  'pedido',
  'cuenta',
  'entrar',
  'restablecer',
  'privacidad',
  'aviso-legal',
  'cookies',
]
const DIRECTORY: Record<Route, string> = {
  inicio: '',
  carta: 'carta',
  hoy: 'hoy',
  visitanos: 'visitanos',
  agenda: 'agenda',
  historia: 'historia',
  reservar: 'reservar',
  'tarjeta-regalo': 'tarjeta-regalo',
  pedir: 'pedir',
  pedido: 'pedido',
  cuenta: 'cuenta',
  entrar: 'entrar',
  restablecer: 'restablecer',
  privacidad: 'privacidad',
  'aviso-legal': 'aviso-legal',
  cookies: 'cookies',
}

/** The Content-Security-Policy of the public pages. The only inline script is the JSON-LD, allowed by its hash. */
export function policy(hashes: string[]): string {
  const scripts = ["'self'", ...hashes.map((hash) => `'sha256-${hash}'`)].join(' ')
  return [
    "default-src 'self'",
    `script-src ${scripts}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ')
}

/** Writes every page and every dish in every language under outDir, and csp.conf for nginx. Answers the files it wrote. */
export function renderSite(
  data: Record<Lang, SiteData>,
  outDir: string,
  assets: Assets,
  now = new Date(),
): string[] {
  const written: string[] = []
  const hashes = new Set<string>()
  const write = (route: Route, lang: Lang, dish?: Dish): void => {
    const { html, ld } = renderPage(route, lang, data[lang], assets, now, dish)
    hashes.add(createHash('sha256').update(ld).digest('base64'))
    const file = join(prefixOf(lang).slice(1), DIRECTORY[route], dish?.id ?? '', 'index.html')
    mkdirSync(dirname(join(outDir, file)), { recursive: true })
    writeFileSync(join(outDir, file), html)
    written.push(file.replace(/\\/g, '/'))
  }
  for (const lang of LANGS) {
    for (const route of ROUTES) write(route, lang)
    for (const dish of dishesOf(data[lang])) write('carta', lang, dish)
  }
  writeFileSync(
    join(outDir, 'csp.conf'),
    `map $host $bp_csp {\n  default "${policy([...hashes])}";\n}\n`,
  )
  return written
}
