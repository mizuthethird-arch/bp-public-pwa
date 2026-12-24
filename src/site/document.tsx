import { renderToStaticMarkup } from 'react-dom/server'
import { LineIcon } from './Art'
import { DishPage } from './DishPage'
import { FooterHours } from './Hours'
import { sameSite, upcoming } from './content'
import { ORIGIN, PageBody, addressOf, dishPath, pathOf } from './pages'
import { LANGS } from './lang'
import { LEGAL } from './legal'
import { TEXTS } from './texts'
import type { Dish, Lang, Route, SiteData } from './types'

export interface Assets {
  script: string
  style: string
}

const ROUTES: Route[] = [
  'inicio',
  'carta',
  'hoy',
  'agenda',
  'historia',
  'visitanos',
  'reservar',
  'cuenta',
]
const LANGUAGE_NAME: Record<Lang, string> = {
  es: 'Español',
  gl: 'Galego',
  en: 'English',
  pt: 'Português',
}
const HOUSE: Route[] = ['carta', 'agenda', 'historia', 'visitanos', 'reservar', 'tarjeta-regalo']
const PRIVATE: Route[] = ['pedir', 'pedido', 'cuenta', 'entrar', 'restablecer']

/** The Restaurant description of the bar for search engines, as JSON that cannot close its own script tag. */
export function restaurantJson(data: SiteData, lang: Lang): string {
  const { venue } = data
  const json = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: venue.name,
    url: `${ORIGIN}${pathOf('inicio', lang)}`,
    servesCuisine: 'Gallega',
    inLanguage: lang,
    hasMenu: `${ORIGIN}${pathOf('carta', lang)}`,
    ...(venue.phone_e164 === null ? {} : { telephone: venue.phone_e164 }),
    address: {
      '@type': 'PostalAddress',
      streetAddress: venue.address_line ?? undefined,
      postalCode: venue.postal_code ?? undefined,
      addressLocality: venue.city ?? undefined,
      addressCountry: venue.country,
    },
    ...(venue.lat === null || venue.lng === null
      ? {}
      : { geo: { '@type': 'GeoCoordinates', latitude: venue.lat, longitude: venue.lng } }),
  }
  return JSON.stringify(json).replace(/</g, '\\u003c')
}

/** The bar and every event of the agenda as JSON-LD that cannot close its own script tag. */
export function agendaJson(data: SiteData, lang: Lang, now: Date): string {
  const bar = JSON.parse(restaurantJson(data, lang)) as { address: object }
  const events = upcoming(data.agenda ?? [], now).map((event) => ({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description,
    startDate: event.starts_at,
    ...(event.ends_at === null ? {} : { endDate: event.ends_at }),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: `${ORIGIN}${pathOf('agenda', lang)}#evento-${event.id}`,
    ...(event.image_url !== null && sameSite(event.image_url)
      ? { image: `${ORIGIN}${event.image_url}` }
      : {}),
    location: {
      '@type': 'Place',
      name: event.location ?? data.venue.name,
      address: bar.address,
    },
  }))
  return JSON.stringify([bar, ...events]).replace(/</g, '\\u003c')
}

function Page({
  route,
  dish,
  lang,
  data,
  assets,
  ld,
  now,
}: {
  route: Route
  dish: Dish | undefined
  lang: Lang
  data: SiteData
  assets: Assets
  ld: string
  now: Date
}) {
  const texts = TEXTS[lang]
  const { venue } = data
  const urlIn = (code: Lang): string =>
    `${ORIGIN}${dish === undefined ? pathOf(route, code) : dishPath(dish.id, code)}`
  return (
    <html lang={lang}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#1C1A17" />
        <title>{dish === undefined ? texts.title[route] : `${dish.name} · Bar Praza`}</title>
        <meta name="description" content={dish?.description ?? texts.description[route]} />
        {PRIVATE.includes(route) && <meta name="robots" content="noindex" />}
        <link rel="canonical" href={urlIn(lang)} />
        {LANGS.map((code) => (
          <link key={code} rel="alternate" hrefLang={code} href={urlIn(code)} />
        ))}
        <link rel="alternate" hrefLang="x-default" href={urlIn('es')} />
        <link rel="icon" href="/p/brand/logo-praza.png" />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/p/fonts/archivo-latin-400-normal.woff2"
          crossOrigin=""
        />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/p/fonts/archivo-latin-700-normal.woff2"
          crossOrigin=""
        />
        <link rel="stylesheet" href={assets.style} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      </head>
      <body>
        <div className="bp pub">
          <header className="ptop">
            <a className="home" href={pathOf('inicio', lang)} aria-label={texts.siteName}>
              <img className="tile" src="/p/brand/logo-praza.png" alt="" width="40" height="40" />
              <span className="wm">
                <small>BAR</small> PRAZA
              </span>
            </a>
            <nav className="tabs" aria-label={texts.navLabel}>
              {ROUTES.map((name) => (
                <a
                  key={name}
                  className={`tab-${name}`}
                  href={pathOf(name, lang)}
                  aria-current={name === route ? 'page' : undefined}
                >
                  {texts.nav[name]}
                </a>
              ))}
            </nav>
            <nav className="lang" aria-label={texts.languageLabel}>
              {LANGS.map((code) => (
                <a
                  key={code}
                  href={pathOf(route, code)}
                  lang={code}
                  className={code === lang ? 'on' : ''}
                  aria-current={code === lang ? 'true' : undefined}
                >
                  {code.toUpperCase()}
                </a>
              ))}
            </nav>
            <a
              className="tbtn account-link"
              href={pathOf('cuenta', lang)}
              aria-label={texts.nav.cuenta}
            >
              <LineIcon name="user" />
            </a>
            <span
              data-island="cart"
              data-label={texts.cart}
              data-href={pathOf('pedir', lang)}
              className="tbtn"
            />
            <a className="btn btn-primary order-cta" href={pathOf('carta', lang)}>
              {texts.orderCta}
            </a>
          </header>
          <div data-island="table" data-lang={lang} />
          <main className="pbody">
            {dish === undefined ? (
              <PageBody route={route} lang={lang} data={data} now={now} />
            ) : (
              <DishPage dish={dish} lang={lang} data={data} />
            )}
          </main>
          <footer className="pfoot">
            <div className="foot-brand">
              <img className="tile" src="/p/brand/logo-praza.png" alt="" width="40" height="40" />
              <p>
                <b className="foot-name">{texts.siteName}</b>
                {addressOf(venue)}
                {venue.phone_e164 !== null && (
                  <a href={`tel:${venue.phone_e164}`}>{venue.phone_e164}</a>
                )}
              </p>
            </div>
            <div className="foot-hours" data-island="footer-hours" data-lang={lang}>
              <FooterHours hours={data.hours} lang={lang} />
            </div>
            <nav className="foot-house" aria-label={texts.house}>
              <b>{texts.house}</b>
              {HOUSE.map((name) => (
                <a key={name} href={pathOf(name, lang)}>
                  {texts.nav[name]}
                </a>
              ))}
            </nav>
            <nav className="legal-links" aria-label={texts.legalLabel}>
              <b>Legal</b>
              <a href={pathOf('privacidad', lang)}>{LEGAL[lang].privacidad.title}</a>
              <a href={pathOf('aviso-legal', lang)}>{LEGAL[lang]['aviso-legal'].title}</a>
              <a href={pathOf('cookies', lang)}>{LEGAL[lang].cookies.title}</a>
            </nav>
            <div className="foot-more">
              <span data-island="order-status" data-lang={lang} />
              <div className="lk">
                {LANGS.filter((code) => code !== lang).map((code) => (
                  <a key={code} href={pathOf('inicio', code)} lang={code}>
                    {LANGUAGE_NAME[code]}
                  </a>
                ))}
              </div>
              <span className="foot-prices">{texts.prices}</span>
            </div>
          </footer>
        </div>
        <script src={assets.script} defer />
      </body>
    </html>
  )
}

/** One full HTML page, or the page of one dish of the carta, and the JSON-LD it carries so the build can put its hash in the CSP. */
export function renderPage(
  route: Route,
  lang: Lang,
  data: SiteData,
  assets: Assets,
  now: Date,
  dish?: Dish,
): { html: string; ld: string } {
  const ld = route === 'agenda' ? agendaJson(data, lang, now) : restaurantJson(data, lang)
  const markup = renderToStaticMarkup(
    <Page route={route} dish={dish} lang={lang} data={data} assets={assets} ld={ld} now={now} />,
  )
  return {
    html: `<!doctype html>${markup
      .replace(/ hrefLang=/g, ' hreflang=')
      .replace(/ srcSet=/g, ' srcset=')
      .replace(/ charSet=/g, ' charset=')}`,
    ld,
  }
}
