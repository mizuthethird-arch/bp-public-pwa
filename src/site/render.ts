import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderPage, type Assets } from './document'
import type { Lang, Route, SiteData } from './types'

const ROUTES: Route[] = [
  'inicio',
  'carta',
  'hoy',
  'visitanos',
  'agenda',
  'historia',
  'pedir',
  'pedido',
  'cuenta',
  'entrar',
  'restablecer',
  'privacidad',
  'aviso-legal',
  'cookies',
]
const LANGS: Lang[] = ['es', 'gl']
const DIRECTORY: Record<Route, string> = {
  inicio: '',
  carta: 'carta',
  hoy: 'hoy',
  visitanos: 'visitanos',
  agenda: 'agenda',
  historia: 'historia',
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

/** Writes every page in both languages under outDir, and csp.conf for nginx. Answers the files it wrote. */
export function renderSite(
  data: SiteData,
  outDir: string,
  assets: Assets,
  now = new Date(),
): string[] {
  const written: string[] = []
  const hashes = new Set<string>()
  for (const lang of LANGS) {
    for (const route of ROUTES) {
      const { html, ld } = renderPage(route, lang, data, assets, now)
      hashes.add(createHash('sha256').update(ld).digest('base64'))
      const file = join(lang === 'es' ? '' : 'gl', DIRECTORY[route], 'index.html').replace(
        /\\/g,
        '/',
      )
      mkdirSync(dirname(join(outDir, file)), { recursive: true })
      writeFileSync(join(outDir, file), html)
      written.push(file)
    }
  }
  writeFileSync(
    join(outDir, 'csp.conf'),
    `map $host $bp_csp {\n  default "${policy([...hashes])}";\n}\n`,
  )
  return written
}
