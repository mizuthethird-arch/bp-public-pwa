import { Plate } from './Art'
import { Choices } from './Choices'
import { formatPrice } from './format'
import type { SiteTexts } from './texts'
import type { Bundle } from './types'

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

/** A combo, such as the menú del día: when it is served and one choice for each course. */
export function BundleCard({ bundle, texts }: { bundle: Bundle; texts: SiteTexts }) {
  const soldOut = !bundle.courses.every((course) =>
    course.options.some((option) => option.is_available),
  )
  return (
    <article
      className={`dish card${soldOut ? ' is-sold-out' : ''}`}
      data-dish={bundle.id}
      data-bundle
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
