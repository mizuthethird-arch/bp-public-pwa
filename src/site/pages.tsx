import { Fragment, type ReactNode } from 'react'
import { Markdown } from '../content/Markdown'
import { clockTime, dateTile } from '../content/dates'
import { formatPrices } from './format'
import { LEGAL, PROCESSORS, STORAGE, type LegalPage } from './legal'
import { TEXTS, type SiteTexts } from './texts'
import type { Dish, Lang, Route, SiteData } from './types'

export const ORIGIN = 'https://public.bp.localhost'

const SLUG: Record<Route, string> = {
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

/** The path of a page: Spanish at the root, Galician under /gl. The home page ends in a slash only in Galician. */
export function pathOf(route: Route, lang: Lang): string {
  if (lang === 'es') return route === 'inicio' ? '/' : `/${SLUG[route]}`
  return route === 'inicio' ? '/gl/' : `/gl/${SLUG[route]}`
}

function AllergenIcon({ code }: { code: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      className="allergen-icon"
    >
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="8" y="11.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">
        {code.slice(0, 1).toUpperCase()}
      </text>
    </svg>
  )
}

function Allergens({ dish, texts }: { dish: Dish; texts: SiteTexts }) {
  return (
    <p className="muted dish-allergens">
      {texts.carta.allergens}:{' '}
      {dish.allergens.length === 0
        ? texts.carta.noAllergens
        : dish.allergens.map((a) => (
            <span key={a.code} className="allergen">
              <AllergenIcon code={a.code} />
              {a.may_contain ? `${a.name} (trazas)` : a.name}
            </span>
          ))}
    </p>
  )
}

function Sheet({
  dish,
  texts,
  names,
}: {
  dish: Dish
  texts: SiteTexts
  names: Map<string, string>
}) {
  const pairs = dish.pairs_with
    .map((id) => names.get(id))
    .filter((name): name is string => name !== undefined)
  return (
    <details className="sheet">
      <summary>{texts.carta.sheet}</summary>
      {dish.photo_url !== null && dish.photo_thumb_url !== null && (
        <img
          src={dish.photo_thumb_url}
          srcSet={`${dish.photo_thumb_url} 480w, ${dish.photo_url} 1200w`}
          sizes="(max-width: 600px) 100vw, 480px"
          alt={dish.name}
          width="480"
          height="360"
          loading="lazy"
        />
      )}
      <h4>{texts.carta.sizes}</h4>
      <ul>
        {dish.variants.map((variant) => (
          <li key={variant.id}>{formatPrices([variant])}</li>
        ))}
      </ul>
      {pairs.length > 0 && (
        <p>
          {texts.carta.pairs}: {pairs.join(' · ')}
        </p>
      )}
    </details>
  )
}

function DishCard({
  dish,
  texts,
  names,
}: {
  dish: Dish
  texts: SiteTexts
  names: Map<string, string>
}) {
  const soldOut = !dish.is_available
  return (
    <article className={`dish card${soldOut ? ' is-sold-out' : ''}`} data-dish={dish.id}>
      <div className="dish-body">
        {soldOut && <span className="tag tag-out">{texts.carta.soldOut}</span>}
        <h3 className="dish-name">{dish.name}</h3>
        {dish.description !== null && <p className="muted">{dish.description}</p>}
        <p className="dish-price">{formatPrices(dish.variants)}</p>
        <Allergens dish={dish} texts={texts} />
        <Sheet dish={dish} texts={texts} names={names} />
        <p className="dish-add">
          {dish.variants.map((variant) => (
            <button
              key={variant.id}
              type="button"
              data-add={variant.id}
              data-name={dish.name}
              data-price={variant.price_cents}
              className="btn btn-sm"
              disabled={soldOut}
            >
              {dish.variants.length > 1 ? `${texts.carta.add} ${variant.name}` : texts.carta.add}
            </button>
          ))}
        </p>
      </div>
    </article>
  )
}

function namesOf(data: SiteData): Map<string, string> {
  return new Map(
    data.menu.categories.flatMap((category) => category.items).map((dish) => [dish.id, dish.name]),
  )
}

function Inicio({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const names = namesOf(data)
  const dish = data.today.plato_del_dia
  return (
    <>
      <h1 className="h1p">{texts.siteName}</h1>
      <p className="lead">{texts.inicio.tagline}</p>
      {dish !== null && (
        <section aria-labelledby="hoy-inicio">
          <h2 id="hoy-inicio" className="secband">
            {texts.inicio.todayTitle}
          </h2>
          <DishCard dish={dish} texts={texts} names={names} />
        </section>
      )}
      <p className="row actions">
        <a className="btn btn-primary" href={pathOf('carta', lang)}>
          {texts.inicio.cartaButton}
        </a>
        <a className="btn" href={pathOf('hoy', lang)}>
          {texts.inicio.hoyButton}
        </a>
      </p>
    </>
  )
}

function StatusIsland({ texts }: { texts: SiteTexts }) {
  const b = texts.carta.banners
  return (
    <div
      data-island="venue-status"
      data-demo={b.demo}
      data-paused={b.paused}
      data-paused-open={b.pausedOpen}
      data-closed={b.closed}
      data-closed-no-time={b.closedNoTime}
      data-closed-today={b.closedToday}
      className="status-banners"
    />
  )
}

function Carta({ data, texts }: { data: SiteData; texts: SiteTexts }) {
  const names = namesOf(data)
  const empty = data.menu.categories.every((category) => category.items.length === 0)
  const today = [
    data.today.plato_del_dia,
    ...data.today.temporada,
    ...data.today.de_la_casa,
  ].filter((dish): dish is Dish => dish !== null)
  return (
    <>
      <h1 className="h1p">{texts.carta.heading}</h1>
      <StatusIsland texts={texts} />
      <div data-island="availability" data-sold-out={texts.carta.soldOut} hidden />
      <form
        role="search"
        className="search"
        data-island="search"
        data-empty={texts.carta.noResults}
        onSubmit={undefined}
      >
        <label htmlFor="carta-search">{texts.carta.search}</label>
        <input
          id="carta-search"
          type="search"
          name="q"
          placeholder={texts.carta.searchPlaceholder}
          autoComplete="off"
        />
      </form>
      <nav className="cat-tabs" aria-label={texts.carta.categories}>
        {data.menu.categories.map((category) => (
          <a key={category.slug} href={`#cat-${category.slug}`}>
            {category.name}
          </a>
        ))}
      </nav>
      {today.length > 0 && (
        <section aria-labelledby="carta-hoy">
          <h2 id="carta-hoy" className="secband">
            {texts.inicio.todayTitle}
          </h2>
          {today.map((dish) => (
            <DishCard key={dish.id} dish={dish} texts={texts} names={names} />
          ))}
        </section>
      )}
      {empty && <p className="muted">{texts.carta.empty}</p>}
      {data.menu.categories.map((category) => (
        <section key={category.slug} aria-labelledby={`cat-${category.slug}`} data-category>
          <h2 id={`cat-${category.slug}`} className="secband">
            {category.name}
          </h2>
          {category.items.map((dish) => (
            <DishCard key={dish.id} dish={dish} texts={texts} names={names} />
          ))}
        </section>
      ))}
    </>
  )
}

function DishGroup({
  title,
  dishes,
  texts,
  names,
}: {
  title: string
  dishes: Dish[]
  texts: SiteTexts
  names: Map<string, string>
}) {
  if (dishes.length === 0) return null
  return (
    <section aria-label={title}>
      <h2 className="secband">{title}</h2>
      {dishes.map((dish) => (
        <DishCard key={dish.id} dish={dish} texts={texts} names={names} />
      ))}
    </section>
  )
}

function Hoy({ data, texts }: { data: SiteData; texts: SiteTexts }) {
  const names = namesOf(data)
  const { today } = data
  const day = Number(today.date.slice(8, 10))
  const none =
    today.plato_del_dia === null && today.temporada.length === 0 && today.de_la_casa.length === 0
  return (
    <>
      <p className="eyebrow">
        <time dateTime={today.date}>{day}</time>
      </p>
      <h1 className="h1p">{texts.hoy.heading}</h1>
      <div data-island="availability" data-sold-out={texts.carta.soldOut} hidden />
      <StatusIsland texts={texts} />
      {none && <p className="muted">{texts.hoy.empty}</p>}
      <DishGroup
        title={texts.hoy.dish}
        dishes={today.plato_del_dia === null ? [] : [today.plato_del_dia]}
        texts={texts}
        names={names}
      />
      <DishGroup title={texts.hoy.season} dishes={today.temporada} texts={texts} names={names} />
      <DishGroup title={texts.hoy.house} dishes={today.de_la_casa} texts={texts} names={names} />
    </>
  )
}

function Visitanos({ data, texts }: { data: SiteData; texts: SiteTexts }) {
  const { venue } = data
  const address = [venue.address_line, [venue.postal_code, venue.city].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')
  return (
    <>
      <h1 className="h1p">{texts.visitanos.heading}</h1>
      <dl className="facts">
        <dt>{texts.visitanos.address}</dt>
        <dd>{address === '' ? texts.visitanos.noAddress : address}</dd>
        {venue.phone_e164 !== null && (
          <>
            <dt>{texts.visitanos.phone}</dt>
            <dd>
              <a href={`tel:${venue.phone_e164}`}>{venue.phone_e164}</a>
            </dd>
          </>
        )}
        {venue.amenities.length > 0 && (
          <>
            <dt>{texts.visitanos.amenities}</dt>
            <dd>{venue.amenities.map((code) => texts.amenity[code] ?? code).join(' · ')}</dd>
          </>
        )}
      </dl>
      {venue.maps_url !== null && (
        <a className="btn btn-primary" href={venue.maps_url}>
          {texts.visitanos.map}
        </a>
      )}
    </>
  )
}

function Legal({ page, lang }: { page: LegalPage; lang: Lang }) {
  const text = LEGAL[lang][page]
  return (
    <article className="legal">
      <h1 className="h1p">{text.title}</h1>
      {text.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.list !== undefined && (
            <ul>
              {section.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {page === 'privacidad' && (
        <dl className="facts">
          {PROCESSORS.map((processor) => (
            <Fragment key={processor.service}>
              <dt>{processor.service}</dt>
              <dd>{processor[lang]}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      {page === 'cookies' && (
        <dl className="facts">
          {STORAGE.map((item) => (
            <Fragment key={item.name}>
              <dt>
                <code>{item.name}</code> · {item.kind}
              </dt>
              <dd>{item[lang]}</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </article>
  )
}

const sameSite = (url: string) => url.startsWith('/') && !url.startsWith('//')

/** The events of the agenda, soonest first. */
export const soonestFirst = (data: SiteData) =>
  [...(data.agenda ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at))

function Agenda({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const events = soonestFirst(data)
  return (
    <>
      <h1 className="h1p">{texts.agenda.heading}</h1>
      {data.agenda === null && <p className="muted">{texts.agenda.unavailable}</p>}
      {data.agenda?.length === 0 && <p className="muted">{texts.agenda.empty}</p>}
      <ul className="agenda col">
        {events.map((event) => {
          const tile = dateTile(event.starts_at, lang)
          return (
            <li key={event.id} className="card">
              {event.image_url !== null && sameSite(event.image_url) && (
                <img src={event.image_url} alt="" loading="lazy" />
              )}
              <span className="eyebrow">{texts.agenda.categories[event.category]}</span>
              <h2>{event.title}</h2>
              <p className="t-s">
                {`${tile.weekday} ${tile.day} ${tile.month} · ${clockTime(event.starts_at)}`}
                {event.location !== null && ` · ${event.location}`}
              </p>
              <p>{event.description}</p>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Historia({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const text = data.historia[lang] ?? data.historia.es
  if (text === null) return <p className="muted">{texts.historia.empty}</p>
  return <Markdown text={text} />
}

/** The body of one page of the public site. */
export function PageBody({
  route,
  lang,
  data,
}: {
  route: Route
  lang: Lang
  data: SiteData
}): ReactNode {
  const texts = TEXTS[lang]
  if (route === 'carta') return <Carta data={data} texts={texts} />
  if (route === 'hoy') return <Hoy data={data} texts={texts} />
  if (route === 'visitanos') return <Visitanos data={data} texts={texts} />
  if (route === 'agenda') return <Agenda data={data} texts={texts} lang={lang} />
  if (route === 'historia') return <Historia data={data} texts={texts} lang={lang} />
  if (route === 'pedir') return <div data-island="checkout" data-lang={lang} />
  if (route === 'pedido') return <div data-island="tracking" data-lang={lang} />
  if (route === 'cuenta') return <div data-island="account" data-lang={lang} />
  if (route === 'entrar') return <div data-island="sign-in" data-lang={lang} />
  if (route === 'restablecer') return <div data-island="reset-password" data-lang={lang} />
  if (route === 'privacidad' || route === 'aviso-legal' || route === 'cookies')
    return <Legal page={route} lang={lang} />
  return <Inicio data={data} texts={texts} lang={lang} />
}
