import { Fragment, type ReactNode } from 'react'
import { Markdown } from '../content/Markdown'
import { clockTime, dateTile } from '../content/dates'
import { Allergens } from './Allergens'
import { LineIcon, Plate, StreetPlan, Waiter, type ArtIcon } from './Art'
import { BundleCard } from './BundleCard'
import { Choices } from './Choices'
import { formatPrices } from './format'
import { LEGAL, PROCESSORS, STORAGE, type LegalPage } from './legal'
import { TEXTS, type SiteTexts } from './texts'
import type { AgendaEvent, Dish, Lang, Route, SiteData, Today, Venue } from './types'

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

/** The street, postal code and city of the bar in one line; empty when it has none. */
export const addressOf = (venue: Venue): string =>
  [venue.address_line, [venue.postal_code, venue.city].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')

/** A day of the menu as "vie 21 nov". */
function dayText(date: string, lang: Lang): string {
  const { weekday, day, month } = dateTile(`${date}T12:00:00Z`, lang)
  return `${weekday} ${day} ${month}`
}

type Kind = 'dish' | 'season' | 'house'

const KIND_CLASS: Record<Kind, string> = { dish: 'b-dia', season: 'b-temp', house: 'b-casa' }

/** The dishes of today with the reason why each one is there. */
function todayDishes(today: Today): { dish: Dish; kind: Kind }[] {
  return [
    ...(today.plato_del_dia === null ? [] : [{ dish: today.plato_del_dia, kind: 'dish' as const }]),
    ...today.temporada.map((dish) => ({ dish, kind: 'season' as const })),
    ...today.de_la_casa.map((dish) => ({ dish, kind: 'house' as const })),
  ]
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
      <div className="sheet-body">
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
        <div>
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
        </div>
      </div>
    </details>
  )
}

function DishCard({
  dish,
  kind,
  texts,
  names,
}: {
  dish: Dish
  kind?: Kind | undefined
  texts: SiteTexts
  names: Map<string, string>
}) {
  const soldOut = !dish.is_available
  return (
    <article className={`dish card${soldOut ? ' is-sold-out' : ''}`} data-dish={dish.id}>
      <div className="thumb">
        {dish.photo_thumb_url === null ? (
          <Plate />
        ) : (
          <img src={dish.photo_thumb_url} alt="" loading="lazy" />
        )}
      </div>
      <div className="dish-body">
        {soldOut && <span className="tag tag-out">{texts.carta.soldOut}</span>}
        {kind !== undefined && <span className={`tag ${KIND_CLASS[kind]}`}>{texts.hoy[kind]}</span>}
        <h3 className="dish-name">{dish.name}</h3>
        {dish.description !== null && <p className="muted">{dish.description}</p>}
        <p className="dish-price">{formatPrices(dish.variants)}</p>
        <Allergens allergens={dish.allergens} texts={texts} />
        <Sheet dish={dish} texts={texts} names={names} />
        {dish.modifier_groups?.map((group) => (
          <Choices key={group.id} group={group} texts={texts} />
        ))}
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

function EventCard({
  event,
  texts,
  lang,
  heading: Heading,
}: {
  event: AgendaEvent
  texts: SiteTexts
  lang: Lang
  heading: 'h2' | 'h3'
}) {
  const tile = dateTile(event.starts_at, lang)
  return (
    <li className="evt">
      <span className="date">
        {tile.weekday} <b>{tile.day}</b> {tile.month}
      </span>
      <div className="eb">
        {event.image_url !== null && sameSite(event.image_url) && (
          <img src={event.image_url} alt="" loading="lazy" />
        )}
        <span className="tag">{texts.agenda.categories[event.category]}</span>
        <Heading className="t-sh">{event.title}</Heading>
        <p className="t-s muted">{event.description}</p>
        <p className="t-s evt-when">
          {clockTime(event.starts_at)}
          {event.location !== null && ` · ${event.location}`}
        </p>
      </div>
    </li>
  )
}

const HOME_EVENTS = 4

function Inicio({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const names = namesOf(data)
  const dishes = todayDishes(data.today)
  const events = soonestFirst(data).slice(0, HOME_EVENTS)
  const day = dayText(data.today.date, lang)
  const text = texts.inicio
  return (
    <>
      <section className="home-hero">
        <div className="home-hero-text">
          <p className="eyebrow">{[day, addressOf(data.venue)].filter(Boolean).join(' · ')}</p>
          <h1 className="h1p">
            <span>Bar</span> Praza
          </h1>
          <p className="lead">{text.tagline}</p>
          <p className="row actions">
            <a className="btn btn-primary" href={pathOf('carta', lang)}>
              {text.cartaButton}
            </a>
            <a className="btn" href={pathOf('hoy', lang)}>
              {text.hoyButton}
            </a>
          </p>
        </div>
        <div className="home-hero-art">
          <Waiter />
        </div>
      </section>
      <div
        className="status"
        data-venue-line
        data-open={text.open}
        data-closed={text.closed}
        data-orders-on={text.ordersOn}
        data-orders-off={text.ordersOff}
        hidden
      >
        <span className="tag" />
        <b />
        <a className="lnk" href={pathOf('visitanos', lang)}>
          {text.visit}
        </a>
      </div>
      <StatusIsland texts={texts} />
      {dishes.length > 0 && (
        <section aria-labelledby="hoy-inicio">
          <h2 id="hoy-inicio" className="secband">
            {text.todayTitle}
            <small>{day}</small>
          </h2>
          <div className="dgrid">
            {dishes.map(({ dish, kind }) => (
              <DishCard key={dish.id} dish={dish} kind={kind} texts={texts} names={names} />
            ))}
          </div>
        </section>
      )}
      {events.length > 0 && (
        <section aria-labelledby="agenda-inicio">
          <div className="secband">
            <h2 id="agenda-inicio">{text.eventsTitle}</h2>
            <a href={pathOf('agenda', lang)}>{text.allEvents}</a>
          </div>
          <ul className="agenda dgrid">
            {events.map((event) => (
              <EventCard key={event.id} event={event} texts={texts} lang={lang} heading="h3" />
            ))}
          </ul>
        </section>
      )}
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

function Carta({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const names = namesOf(data)
  const bundles = data.menu.bundles ?? []
  const empty = data.menu.categories.every((category) => category.items.length === 0)
  const today = todayDishes(data.today)
  const kinds = new Map(today.map(({ dish, kind }) => [dish.id, kind]))
  return (
    <div className="carta">
      <div className="carta-title">
        <p className="eyebrow">{`${texts.nav.carta} · ${dayText(data.today.date, lang)}`}</p>
        <h1 className="h1p">{texts.carta.heading}</h1>
      </div>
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
      <div className="carta-side">
        <nav className="cat-tabs" aria-label={texts.carta.categories}>
          <b className="t-sh">{texts.carta.categories}</b>
          {bundles.length > 0 && (
            <a href="#carta-menus">
              {texts.carta.bundles.heading}
              <small>{bundles.length}</small>
            </a>
          )}
          {data.menu.categories.map((category) => (
            <a key={category.slug} href={`#cat-${category.slug}`}>
              {category.name}
              <small>{category.items.length}</small>
            </a>
          ))}
        </nav>
        <div data-island="cart-summary" data-lang={lang} />
      </div>
      <div className="carta-list">
        {today.length > 0 && (
          <section aria-labelledby="carta-hoy" data-category>
            <h2 id="carta-hoy" className="secband">
              {texts.inicio.todayTitle}
            </h2>
            <div className="dgrid">
              {today.map(({ dish, kind }) => (
                <DishCard key={dish.id} dish={dish} kind={kind} texts={texts} names={names} />
              ))}
            </div>
          </section>
        )}
        {bundles.length > 0 && (
          <section aria-labelledby="carta-menus" data-category>
            <h2 id="carta-menus" className="secband">
              {texts.carta.bundles.heading}
            </h2>
            <div className="dgrid">
              {bundles.map((bundle) => (
                <BundleCard key={bundle.id} bundle={bundle} texts={texts} />
              ))}
            </div>
          </section>
        )}
        {empty && <p className="muted">{texts.carta.empty}</p>}
        {data.menu.categories.map((category) => (
          <section key={category.slug} aria-labelledby={`cat-${category.slug}`} data-category>
            <h2 id={`cat-${category.slug}`} className="secband">
              {category.name}
            </h2>
            <div className="dgrid">
              {category.items.map((dish) => (
                <DishCard
                  key={dish.id}
                  dish={dish}
                  kind={kinds.get(dish.id)}
                  texts={texts}
                  names={names}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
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
      <div className="dgrid">
        {dishes.map((dish) => (
          <DishCard key={dish.id} dish={dish} texts={texts} names={names} />
        ))}
      </div>
    </section>
  )
}

function Hoy({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const names = namesOf(data)
  const { today } = data
  const none =
    today.plato_del_dia === null && today.temporada.length === 0 && today.de_la_casa.length === 0
  return (
    <>
      <p className="eyebrow">
        <time dateTime={today.date}>{dayText(today.date, lang)}</time>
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

const AMENITY_ICON: Record<string, ArtIcon> = {
  terrace: 'terrace',
  wifi: 'wifi',
  accessible: 'accessible',
}

function Visitanos({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const { venue } = data
  const address = addressOf(venue)
  const faqs = data.faqs.filter((faq) => faq.locale === lang)
  const text = texts.visitanos
  return (
    <>
      <h1 className="h1p">{text.heading}</h1>
      <div className="visit">
        <div className="visit-main">
          {address !== '' && <StreetPlan />}
          <div className="visit-where">
            <dl className="facts">
              <dt>{text.address}</dt>
              <dd>{address === '' ? text.noAddress : address}</dd>
            </dl>
            {venue.maps_url !== null && (
              <a className="btn btn-primary" href={venue.maps_url}>
                <LineIcon name="external" />
                {text.map}
              </a>
            )}
            {venue.phone_e164 !== null && (
              <a className="btn" href={`tel:${venue.phone_e164}`}>
                <LineIcon name="phone" />
                {venue.phone_e164}
              </a>
            )}
          </div>
          {faqs.length > 0 && (
            <section aria-labelledby="faqs">
              <h2 id="faqs" className="secband">
                {text.faqs}
              </h2>
              {faqs.map((faq) => (
                <details key={faq.question} className="faq">
                  <summary className="q">{faq.question}</summary>
                  <p className="a">{faq.answer}</p>
                </details>
              ))}
            </section>
          )}
        </div>
        {venue.amenities.length > 0 && (
          <section className="visit-side" aria-labelledby="amenities">
            <h2 id="amenities" className="t-sh">
              {text.amenities}
            </h2>
            <div className="amen">
              {venue.amenities.map((code) => (
                <div key={code}>
                  <LineIcon name={AMENITY_ICON[code] ?? 'check'} />
                  {texts.amenity[code] ?? code}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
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
      <ul className="agenda dgrid">
        {events.map((event) => (
          <EventCard key={event.id} event={event} texts={texts} lang={lang} heading="h2" />
        ))}
      </ul>
    </>
  )
}

function Historia({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
  const text = data.historia[lang] ?? data.historia.es ?? texts.historia.empty
  const hasHeading = /^\s*# /m.test(text)
  return (
    <div className="story">
      <Waiter />
      <Markdown text={hasHeading ? text : `# ${texts.nav.historia}\n\n${text}`} />
    </div>
  )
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
  if (route === 'carta') return <Carta data={data} texts={texts} lang={lang} />
  if (route === 'hoy') return <Hoy data={data} texts={texts} lang={lang} />
  if (route === 'visitanos') return <Visitanos data={data} texts={texts} lang={lang} />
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
