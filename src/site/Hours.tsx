import { businessNow, dateTile, dayKey, weekdayName } from '../content/dates'
import { LineIcon } from './Art'
import { TEXTS } from './texts'
import type { DayHours, Lang, SiteData } from './types'

interface HoursRow {
  days: number[]
  text: string
}

function hoursText(day: DayHours, closed: string): string {
  if (!day.is_open) return closed
  const first = `${String(day.opens_at)}–${String(day.closes_at)}`
  return day.second_opens_at === null
    ? first
    : `${first} · ${day.second_opens_at}–${String(day.second_closes_at)}`
}

/** The week with the days in a row that share their hours joined. The day in alone keeps its own row. */
export function hoursRows(weekly: DayHours[], closed: string, alone?: number): HoursRow[] {
  const rows: HoursRow[] = []
  for (const day of weekly) {
    const text = hoursText(day, closed)
    const last = rows.at(-1)
    const canJoin = day.weekday !== alone && last?.days.at(-1) !== alone
    if (canJoin && last?.text === text) last.days.push(day.weekday)
    else rows.push({ days: [day.weekday], text })
  }
  return rows
}

/** "Lunes" for one day, "Mar–Jue" for several. */
function rowLabel({ days }: HoursRow, lang: Lang): string {
  const first = days[0] as number
  const last = days.at(-1) as number
  return days.length === 1
    ? weekdayName(first, lang, 'long')
    : `${weekdayName(first, lang, 'short')}–${weekdayName(last, lang, 'short')}`
}

interface HoursProps {
  hours: SiteData['hours']
  lang: Lang
}

/** The opening hours of the week with today marked, and the special days that come. Nothing when they cannot be read. */
export function HoursCard({
  hours,
  lang,
  now,
  isOpen,
}: HoursProps & { now: Date; isOpen?: boolean | undefined }) {
  if (hours === null) return null
  const { hours: text, inicio } = TEXTS[lang]
  const today = businessNow(now).weekday
  const closures = hours.closures.filter((closure) => closure.date >= dayKey(now.toISOString()))
  return (
    <section className="hours col" aria-labelledby="horario">
      <div className="secband">
        <h2 id="horario">{text.heading}</h2>
        {isOpen !== undefined && (
          <span className={`tag ${isOpen ? 'st-ok' : 'st-paused'}`}>
            {isOpen ? inicio.open : inicio.closed}
          </span>
        )}
      </div>
      <ul className="hrs">
        {hoursRows(hours.weekly, text.closed, today).map((row) => (
          <li key={row.days[0]} className={row.days[0] === today ? 'today' : undefined}>
            <span>
              {rowLabel(row, lang)}
              {row.days[0] === today && ` (${text.today})`}
            </span>
            <b>{row.text}</b>
          </li>
        ))}
      </ul>
      {closures.length > 0 && (
        <div className="banner banner-warn t-s">
          <LineIcon name="warning" />
          <span>
            {text.closures}:{' '}
            {closures
              .map((closure) => {
                const { weekday, day, month } = dateTile(`${closure.date}T12:00:00Z`, lang)
                const when = closure.closed_all_day
                  ? text.closed.toLowerCase()
                  : `${String(closure.opens_at)}–${String(closure.closes_at)}`
                return `${weekday} ${day} ${month} ${when}`
              })
              .join(' · ')}
          </span>
        </div>
      )}
    </section>
  )
}

/** The opening hours of the footer, one line for each group of days. */
export function FooterHours({ hours, lang }: HoursProps) {
  if (hours === null) return null
  const text = TEXTS[lang].hours
  return (
    <>
      <b>{text.heading}</b>
      {hoursRows(hours.weekly, text.closed).map((row) => (
        <span key={row.days[0]}>{`${rowLabel(row, lang)} ${row.text}`}</span>
      ))}
    </>
  )
}
