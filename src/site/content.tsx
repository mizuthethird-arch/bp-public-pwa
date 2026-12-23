import { clockTime, dateTile, dayKey, dayTitle } from '../content/dates'
import { icsUrl } from '../content/api'
import { Markdown } from '../content/Markdown'
import { TEXTS } from './texts'
import type { AgendaEvent, Announcement, Lang, SiteData } from './types'

const NEXT_COUNT = 3
const DAY_MS = 24 * 60 * 60 * 1000

export const sameSite = (url: string) => url.startsWith('/') && !url.startsWith('//')

/** When an event leaves the agenda: at its end, or a day after its start when it has no end. */
export const endOf = (event: AgendaEvent): number =>
  event.ends_at === null ? Date.parse(event.starts_at) + DAY_MS : Date.parse(event.ends_at)

/** The events that have not ended, soonest first. */
export const upcoming = (events: AgendaEvent[], now: Date): AgendaEvent[] =>
  events
    .filter((event) => endOf(event) > now.getTime())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))

function EventCard({ event, lang }: { event: AgendaEvent; lang: Lang }) {
  const text = TEXTS[lang].agenda
  const tile = dateTile(event.starts_at, lang)
  const until = event.ends_at === null ? '' : ` – ${clockTime(event.ends_at)}`
  return (
    <li id={`evento-${event.id}`} className="evt" data-ends={endOf(event)}>
      <span className="date" aria-hidden="true">
        {tile.weekday}
        <b>{tile.day}</b>
        {tile.month}
      </span>
      <div className="eb">
        <span className="eyebrow">{text.categories[event.category]}</span>
        <h3>{event.title}</h3>
        <p className="t-s">
          {`${clockTime(event.starts_at)}${until}`}
          {event.location !== null && ` · ${event.location}`}
        </p>
        <details className="sheet">
          <summary>{text.detail}</summary>
          {event.image_url !== null && sameSite(event.image_url) && (
            <img src={event.image_url} alt="" loading="lazy" />
          )}
          <p>{event.description}</p>
          {event.capacity !== null && <p>{`${text.capacity}: ${String(event.capacity)}`}</p>}
        </details>
        <a className="btn btn-sm" href={icsUrl(event.id)} download>
          {text.addToCalendar}
        </a>
      </div>
    </li>
  )
}

/** The agenda grouped by day. Null events mean the content service did not answer. */
export function AgendaList({
  events,
  lang,
  now,
}: {
  events: AgendaEvent[] | null
  lang: Lang
  now: Date
}) {
  const text = TEXTS[lang].agenda
  if (events === null) return <p className="muted">{text.unavailable}</p>
  const next = upcoming(events, now)
  if (next.length === 0) return <p className="muted">{text.empty}</p>
  return [...new Set(next.map((event) => dayKey(event.starts_at)))].map((day) => {
    const list = next.filter((event) => dayKey(event.starts_at) === day)
    return (
      <section key={day} aria-labelledby={`dia-${day}`}>
        <h2 id={`dia-${day}`} className="secband">
          <time dateTime={day}>{dayTitle((list[0] as AgendaEvent).starts_at, lang)}</time>
        </h2>
        <ul className="agenda col">
          {list.map((event) => (
            <EventCard key={event.id} event={event} lang={lang} />
          ))}
        </ul>
      </section>
    )
  })
}

/** "Próximo en la praza": the next events of the agenda, each linking to its place there. */
export function NextEvents({
  events,
  lang,
  now,
}: {
  events: AgendaEvent[] | null
  lang: Lang
  now: Date
}) {
  const text = TEXTS[lang]
  const agenda = lang === 'es' ? '/agenda' : '/gl/agenda'
  const next = upcoming(events ?? [], now).slice(0, NEXT_COUNT)
  return (
    <section aria-labelledby="proximo">
      <h2 id="proximo" className="secband">
        {text.inicio.nextTitle}
      </h2>
      {events === null && <p className="muted">{text.agenda.unavailable}</p>}
      {events !== null && next.length === 0 && <p className="muted">{text.agenda.empty}</p>}
      <ul className="agenda col">
        {next.map((event) => {
          const tile = dateTile(event.starts_at, lang)
          return (
            <li key={event.id} data-ends={endOf(event)}>
              <a className="evt" href={`${agenda}#evento-${event.id}`}>
                <span className="date" aria-hidden="true">
                  {tile.weekday}
                  <b>{tile.day}</b>
                  {tile.month}
                </span>
                <span className="eb">
                  <strong>{event.title}</strong>
                  <span className="t-s">
                    {`${dayTitle(event.starts_at, lang)} · ${clockTime(event.starts_at)}`}
                    {event.location !== null && ` · ${event.location}`}
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
      <p>
        <a className="lnk" href={agenda}>
          {text.inicio.allEvents}
        </a>
      </p>
    </section>
  )
}

export function Announcements({ items, lang }: { items: Announcement[]; lang: Lang }) {
  return items.map((item) => (
    <p key={item.id} className="banner banner-info" role="status">
      {lang === 'gl' ? item.text_gl : item.text_es}
    </p>
  ))
}

/** The Historia text in the language asked for, or the Spanish one, marked as Spanish, when it is missing. */
export function HistoriaText({ historia, lang }: { historia: SiteData['historia']; lang: Lang }) {
  const text = historia[lang] ?? historia.es
  if (text === null)
    return (
      <>
        <h1 className="h1p">{TEXTS[lang].nav.historia}</h1>
        <p className="muted">{TEXTS[lang].historia.empty}</p>
      </>
    )
  return (
    <div lang={historia[lang] === null ? 'es' : undefined}>
      <Markdown text={text} />
    </div>
  )
}
