import type { ReactNode } from 'react'
import { formatPrices } from './format'
import { TEXTS, type SiteTexts } from './texts'
import type { Dish, Lang, Route, SiteData } from './types'

export const ORIGIN = 'https://bp.localhost'

const SLUG: Record<Route, string> = {
  inicio: '',
  carta: 'carta',
  hoy: 'hoy',
  visitanos: 'visitanos',
}

/** The path of a page: Spanish at the root, Galician under /gl. The home page ends in a slash only in Galician. */
export function pathOf(route: Route, lang: Lang): string {
  if (lang === 'es') return route === 'inicio' ? '/' : `/${SLUG[route]}`
  return route === 'inicio' ? '/gl/' : `/gl/${SLUG[route]}`
}

function DishCard({ dish, texts }: { dish: Dish; texts: SiteTexts }) {
  const soldOut = !dish.is_available
  return (
    <article className={`dish card${soldOut ? ' is-sold-out' : ''}`} data-dish={dish.id}>
      <div className="dish-body">
        {soldOut && <span className="tag tag-out">{texts.carta.soldOut}</span>}
        <h3 className="dish-name">{dish.name}</h3>
        {dish.description !== null && <p className="muted">{dish.description}</p>}
        <p className="dish-price">{formatPrices(dish.variants)}</p>
        <p className="muted dish-allergens">
          {texts.carta.allergens}:{' '}
          {dish.allergens.length === 0
            ? texts.carta.noAllergens
            : dish.allergens
                .map((a) => (a.may_contain ? `${a.name} (trazas)` : a.name))
                .join(' · ')}
        </p>
      </div>
    </article>
  )
}

function Inicio({ data, texts, lang }: { data: SiteData; texts: SiteTexts; lang: Lang }) {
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
          <DishCard dish={dish} texts={texts} />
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

function Carta({ data, texts }: { data: SiteData; texts: SiteTexts }) {
  const empty = data.menu.categories.every((category) => category.items.length === 0)
  return (
    <>
      <h1 className="h1p">{texts.carta.heading}</h1>
      <div data-island="availability" data-sold-out={texts.carta.soldOut} hidden />
      {empty && <p className="muted">{texts.carta.empty}</p>}
      {data.menu.categories.map((category) => (
        <section key={category.slug} aria-labelledby={`cat-${category.slug}`}>
          <h2 id={`cat-${category.slug}`} className="secband">
            {category.name}
          </h2>
          {category.items.map((dish) => (
            <DishCard key={dish.id} dish={dish} texts={texts} />
          ))}
        </section>
      ))}
    </>
  )
}

function DishGroup({ title, dishes, texts }: { title: string; dishes: Dish[]; texts: SiteTexts }) {
  if (dishes.length === 0) return null
  return (
    <section aria-label={title}>
      <h2 className="secband">{title}</h2>
      {dishes.map((dish) => (
        <DishCard key={dish.id} dish={dish} texts={texts} />
      ))}
    </section>
  )
}

function Hoy({ data, texts }: { data: SiteData; texts: SiteTexts }) {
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
      {none && <p className="muted">{texts.hoy.empty}</p>}
      <DishGroup
        title={texts.hoy.dish}
        dishes={today.plato_del_dia === null ? [] : [today.plato_del_dia]}
        texts={texts}
      />
      <DishGroup title={texts.hoy.season} dishes={today.temporada} texts={texts} />
      <DishGroup title={texts.hoy.house} dishes={today.de_la_casa} texts={texts} />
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
  return <Inicio data={data} texts={texts} lang={lang} />
}
