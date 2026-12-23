import { Allergens } from './Allergens'
import { codesOf } from './allergen-filter'
import { LineIcon, Plate } from './Art'
import { Choices } from './Choices'
import { formatPrice } from './format'
import {
  KIND_CLASS,
  StatusIsland,
  dishPath,
  dishesOf,
  lineName,
  pathOf,
  todayDishes,
} from './pages'
import { Price, Prices } from './Prices'
import { TEXTS } from './texts'
import type { Dish, Lang, SiteData, Size } from './types'

function DishPhoto({ dish }: { dish: Dish }) {
  if (dish.photo_url === null || dish.photo_thumb_url === null)
    return (
      <div className="photo">
        <Plate />
      </div>
    )
  return (
    <div className="photo">
      <img
        src={dish.photo_thumb_url}
        srcSet={`${dish.photo_thumb_url} 480w, ${dish.photo_url} 1200w`}
        sizes="(max-width: 999px) 100vw, 700px"
        alt={dish.name}
      />
    </div>
  )
}

function DishOrder({ dish, size, lang }: { dish: Dish; size: Size; lang: Lang }) {
  const texts = TEXTS[lang]
  const text = texts.dish
  return (
    <div className="dish-order" data-island="dish-order">
      {dish.variants.length > 1 ? (
        <fieldset className="sizes">
          <legend className="t-sh">{texts.carta.sizes}</legend>
          {dish.variants.map((variant) => (
            <label key={variant.id} className="opt">
              <input
                type="radio"
                name="size"
                value={variant.id}
                data-size
                data-name={lineName(dish, variant)}
                data-price={variant.price_cents}
                defaultChecked={variant === size}
              />
              <b className="grow">{variant.name}</b>
              <span className="price">
                <Price size={variant} />
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="dish-price">
          <Price size={size} />
        </p>
      )}
      {dish.modifier_groups?.map((group) => (
        <Choices key={group.id} group={group} texts={texts} />
      ))}
      {(dish.modifier_groups ?? []).length > 0 && (
        <p className="t-s muted" data-options-no-info>
          {texts.carta.optionsNoInfo}
        </p>
      )}
      <section className="card-flat col" aria-labelledby="alergenos">
        <h2 id="alergenos" className="t-sh">
          {texts.carta.allergens}
        </h2>
        <Allergens
          allergens={dish.allergens}
          isConfirmed={dish.allergens_confirmed}
          texts={texts}
        />
        <p className="help">{text.allergensNote}</p>
      </section>
      <div className="dish-buy">
        <div className="toast toast-ok" role="status" data-added hidden>
          <div>
            <div className="tt">{text.added}</div>
            <a href={pathOf('pedir', lang)}>{text.seeOrder}</a>
          </div>
        </div>
        <div className="row">
          <div className="qty" role="group" aria-label={text.quantity}>
            <button type="button" data-step="-1" aria-label={text.less}>
              −
            </button>
            <b aria-live="polite" data-quantity>
              1
            </b>
            <button type="button" data-step="1" aria-label={text.more}>
              +
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-lg grow"
            data-add={size.id}
            data-name={lineName(dish, size)}
            data-price={size.price_cents}
            data-count="1"
            disabled={!dish.is_available}
          >
            {texts.carta.add} · <span data-total>{formatPrice(size.price_cents)}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

/** One dish on its own page: photo, sizes, options, allergens and what goes well with it. */
export function DishPage({ dish, lang, data }: { dish: Dish; lang: Lang; data: SiteData }) {
  const texts = TEXTS[lang]
  const kind = todayDishes(data.today).find((today) => today.dish.id === dish.id)?.kind
  const pairs = dishesOf(data).filter((other) => dish.pairs_with.includes(other.id))
  const size = dish.variants[0]
  return (
    <>
      <a className="back" href={pathOf('carta', lang)}>
        <LineIcon name="back" />
        {texts.nav.carta}
      </a>
      <StatusIsland texts={texts} />
      <div data-island="availability" data-sold-out={texts.carta.soldOut} hidden />
      <article
        className={`dish-page${dish.is_available ? '' : ' is-sold-out'}`}
        data-dish={dish.id}
        data-allergens={codesOf(dish.allergens, false)}
        data-traces={codesOf(dish.allergens, true)}
      >
        <DishPhoto dish={dish} />
        <div className="dish-body">
          {!dish.is_available && <span className="tag tag-out">{texts.carta.soldOut}</span>}
          {kind !== undefined && (
            <span className={`tag ${KIND_CLASS[kind]}`}>{texts.hoy[kind]}</span>
          )}
          <h1 className="h1p dish-name">{dish.name}</h1>
          {dish.description !== null && <p className="muted lead">{dish.description}</p>}
          {size !== undefined && <DishOrder dish={dish} size={size} lang={lang} />}
          {pairs.length > 0 && (
            <section aria-labelledby="va-bien-con">
              <h2 id="va-bien-con" className="secband">
                {texts.carta.pairs}
              </h2>
              <div className="pairs">
                {pairs.map((pair) => (
                  <a key={pair.id} className="card" href={dishPath(pair.id, lang)}>
                    <b>{pair.name}</b>
                    <span className="price">
                      <Prices sizes={pair.variants} />
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </article>
    </>
  )
}
