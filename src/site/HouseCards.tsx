import { LineIcon, type ArtIcon } from './Art'
import { pathOf } from './pages'
import { TEXTS } from './texts'
import type { Lang } from './types'

const VALUE_ICONS: ArtIcon[] = ['cutlery', 'glass', 'people']

/** What the bar stands for, below its story: the quote, the values and the way to visit it. */
export function HouseCards({ lang }: { lang: Lang }) {
  const text = TEXTS[lang].historia
  return (
    <div className="house">
      <blockquote>
        <p className="disp">{text.quote}</p>
        <p>{text.quoteNote}</p>
      </blockquote>
      <section aria-labelledby="valores">
        <h2 id="valores" className="secband">
          {text.valuesTitle}
        </h2>
        {text.values.map(({ title, detail }, index) => (
          <p key={title} className="card-flat row">
            <LineIcon name={VALUE_ICONS[index] as ArtIcon} />
            <span>
              <b>{title}</b> {detail}
            </span>
          </p>
        ))}
        <a className="btn btn-primary btn-lg" href={pathOf('visitanos', lang)}>
          {text.visit}
        </a>
      </section>
    </div>
  )
}
