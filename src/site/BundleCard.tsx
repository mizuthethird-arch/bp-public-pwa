import { dateTile } from '../content/dates'
import { Plate } from './Art'
import { Choices } from './Choices'
import { formatPrice } from './format'
import type { SiteTexts } from './texts'
import type { Bundle, Lang } from './types'
import { versionOf } from './version'

const WORKDAYS = '1,2,3,4,5'
const WEEKEND = '6,7'
const EVERY_DAY = `${WORKDAYS},${WEEKEND}`

function daysText(days: number[], texts: SiteTexts): string {
  const { everyDay, workdays, weekend, days: names } = texts.carta.bundles
  const sorted = [...days].sort()
  const known: Record<string, string> = {
    [EVERY_DAY]: everyDay,
    [WORKDAYS]: workdays,
    [WEEKEND]: weekend,
  }
  return known[sorted.join(',')] ?? sorted.map((day) => names[day - 1]).join(', ')
}

/** The first and the last day a combo is sold, such as "Del 24 dic al 31 dic". Null when it has no dates. */
function datesText({ starts_on: from, ends_on: to }: Bundle, lang: Lang, texts: SiteTexts) {
  const text = texts.carta.bundles.dates
  const short = (date: string) => {
    const { day, month } = dateTile(date, lang)
    return `${day} ${month}`
  }
  if (from && to) return text.both.replace('{from}', short(from)).replace('{to}', short(to))
  if (from) return text.from.replace('{from}', short(from))
  return to ? text.to.replace('{to}', short(to)) : null
}

/** A combo, such as the menú del día: when it is served and one choice for each course. */
export function BundleCard({
  bundle,
  lang,
  texts,
}: {
  bundle: Bundle
  lang: Lang
  texts: SiteTexts
}) {
  const dates = datesText(bundle, lang, texts)
  const soldOut = !bundle.courses.every((course) =>
    course.options.some((option) => option.is_available),
  )
  return (
    <article
      className={`dish card${soldOut ? ' is-sold-out' : ''}`}
      data-dish={bundle.id}
      data-bundle
      data-version={versionOf(bundle)}
    >
      <div className="thumb">
        <Plate />
      </div>
      <div className="dish-body">
        {soldOut && <span className="tag tag-out">{texts.carta.soldOut}</span>}
        <h3 className="dish-name">{bundle.name}</h3>
        {bundle.description !== null && <p className="muted">{bundle.description}</p>}
        <p className="dish-price">{formatPrice(bundle.price_cents)}</p>
        <p className="muted">
          {`${daysText(bundle.days, texts)} · ${bundle.starts_at}–${bundle.ends_at}`}
          {dates !== null && ` · ${dates}`}
        </p>
        {bundle.courses.map((course) => (
          <Choices
            key={course.name}
            group={{
              name: course.name,
              min_choices: 1,
              max_choices: 1,
              modifiers: course.options,
            }}
            texts={texts}
          />
        ))}
        <p className="dish-add">
          <button
            type="button"
            data-add={bundle.id}
            data-name={bundle.name}
            data-price={bundle.price_cents}
            className="btn btn-sm"
            disabled={soldOut}
          >
            {texts.carta.add}
          </button>
        </p>
      </div>
    </article>
  )
}
