import { clockTime, dateTile, dayKey, dayTitle } from '../content/dates'
import { icsUrl } from '../content/api'
import { Markdown } from '../content/Markdown'
import { Waiter } from './Art'
import { apiLang, prefixOf } from './lang'
import { Rsvp } from './Rsvp'
import { TEXTS } from './texts'
import type { AgendaEvent, Announcement, Lang, SiteData } from './types'

const NEXT_COUNT = 4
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

function EventCard({
  event,
  lang,
  href,
}: {
  event: AgendaEvent
  lang: Lang
  /** Where the title goes, when the card is not on the agenda itself. */
  href?: string
}) {
  const text = TEXTS[lang].agenda
  const tile = dateTile(event.starts_at, lang)
  const until = event.ends_at === null ? '' : ` – ${clockTime(event.ends_at)}`
  return (
    <li
      id={href === undefined ? `evento-${event.id}` : undefined}
      className="evt"
      data-ends={endOf(event)}
    >
      <span className="date">
        {tile.weekday} <b>{tile.day}</b> {tile.month}
      </span>
      <div className="eb">
        {event.image_url !== null && sameSite(event.image_url) && (
          <img src={event.image_url} alt="" loading="lazy" />
        )}
        <span className="tag">{text.categories[event.category]}</span>
        <h3 className="t-sh">
          {href === undefined ? event.title : <a href={href}>{event.title}</a>}
        </h3>
        <p className="t-s muted">{event.description}</p>
        <p className="t-s evt-when">
          {`${clockTime(event.starts_at)}${until}`}
          {event.location !== null && ` · ${event.location}`}
        </p>
        {event.capacity !== null && (
          <p className="t-s">{`${text.capacity}: ${String(event.capacity)}`}</p>
        )}
        {href === undefined && (
          <a className="btn btn-sm" href={icsUrl(event.id)} download>
            {text.addToCalendar}
          </a>
        )}
        {href === undefined && event.rsvp_enabled === true && (
          <Rsvp eventId={event.id} lang={lang} />
        )}
      </div>
    </li>
  )
}

/** The agenda grouped by day. Null events mean the content service did not answer. */
export function AgendaList({
  events,
  lang,
  now,
  emptyText = TEXTS[lang].agenda.empty,
}: {
  events: AgendaEvent[] | null
  lang: Lang
  now: Date
  emptyText?: string
}) {
  const text = TEXTS[lang].agenda
  if (events === null) return <p className="muted">{text.unavailable}</p>
  const next = upcoming(events, now)
  if (next.length === 0) return <p className="muted">{emptyText}</p>
  return [...new Set(next.map((event) => dayKey(event.starts_at)))].map((day) => {
    const list = next.filter((event) => dayKey(event.starts_at) === day)
    return (
      <section key={day} aria-labelledby={`dia-${day}`}>
        <h2 id={`dia-${day}`} className="secband">
          <time dateTime={day}>{dayTitle((list[0] as AgendaEvent).starts_at, lang)}</time>
        </h2>
        <ul className="agenda dgrid">
          {list.map((event) => (
            <EventCard key={event.id} event={event} lang={lang} />
          ))}
        </ul>
      </section>
    )
  })
}

/** "Próximo en la praza": the next events of the agenda, each linking to its place there. Nothing when there are none. */
export function NextEvents({
  events,
  lang,
  now,
}: {
  events: AgendaEvent[] | null
  lang: Lang
  now: Date
}) {
  const text = TEXTS[lang].inicio
  const agenda = `${prefixOf(lang)}/agenda`
  const next = upcoming(events ?? [], now).slice(0, NEXT_COUNT)
  if (next.length === 0) return null
  return (
    <section aria-labelledby="proximo">
      <div className="secband">
        <h2 id="proximo">{text.eventsTitle}</h2>
        <a href={agenda}>{text.allEvents}</a>
      </div>
      <ul className="agenda dgrid">
        {next.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            lang={lang}
            href={`${agenda}#evento-${event.id}`}
          />
        ))}
      </ul>
    </section>
  )
}

export function Announcements({ items, lang }: { items: Announcement[]; lang: Lang }) {
  return items.map((item) => (
    <p
      key={item.id}
      className="banner banner-info"
      role="status"
      lang={apiLang(lang) === lang ? undefined : 'es'}
    >
      {lang === 'gl' ? item.text_gl : item.text_es}
    </p>
  ))
}

/** The Historia text in the language asked for, or the Spanish one, marked as Spanish, when it is missing. */
export function HistoriaText({ historia, lang }: { historia: SiteData['historia']; lang: Lang }) {
  const own = apiLang(lang) === lang ? historia[apiLang(lang)] : null
  const text = own ?? historia.es ?? TEXTS[lang].historia.empty
  const hasHeading = /^\s*# /m.test(text)
  const inSpanish = own === null && historia.es !== null
  return (
    <div className="story" lang={inSpanish ? 'es' : undefined}>
      <Waiter />
      <Markdown text={hasHeading ? text : `# ${TEXTS[lang].nav.historia}\n\n${text}`} />
    </div>
  )
}
