import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Lang, Texts } from '../i18n'
import { fetchEvent, icsUrl, type AgendaEvent } from './api'
import { clockTime, dateTile } from './dates'

type State =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'error' }
  | { kind: 'ready'; event: AgendaEvent }

/** One event: when, where, what, and its calendar file. */
export function EventPage({ texts, lang }: { texts: Texts; lang: Lang }) {
  const { id = '' } = useParams()
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let live = true
    fetchEvent(id)
      .then((event) => live && setState(event ? { kind: 'ready', event } : { kind: 'missing' }))
      .catch(() => live && setState({ kind: 'error' }))
    return () => {
      live = false
    }
  }, [id])

  if (state.kind === 'loading') {
    return (
      <main className="pbody" aria-busy="true">
        <p className="t-s muted">{texts.agenda.loading}</p>
      </main>
    )
  }
  if (state.kind !== 'ready') {
    return (
      <main className="pbody">
        <h1 className="h1p">
          {state.kind === 'missing' ? texts.agenda.missing : texts.agenda.error}
        </h1>
        <Link to="/agenda" className="lnk">
          {texts.agenda.back}
        </Link>
      </main>
    )
  }

  const { event } = state
  const tile = dateTile(event.starts_at, lang)
  return (
    <main className="pbody">
      <Link to="/agenda" className="lnk">
        {texts.agenda.back}
      </Link>
      <span className="eyebrow">
        {texts.agenda.categories[event.category]} · {tile.weekday} {tile.day} {tile.month} ·{' '}
        {clockTime(event.starts_at)}
      </span>
      <h1 className="h1p">{event.title}</h1>
      {event.image_url && <img className="photo" src={event.image_url} alt="" />}
      {event.description && <p>{event.description}</p>}
      <ul className="t-s">
        <li>
          {clockTime(event.starts_at)}
          {event.ends_at ? ` – ${clockTime(event.ends_at)}` : ''}
        </li>
        {event.location && <li>{event.location}</li>}
        {event.capacity !== null && (
          <li>
            {texts.agenda.capacity} {event.capacity}
          </li>
        )}
      </ul>
      <a className="btn btn-primary wfull" href={icsUrl(event.id)} download>
        {texts.agenda.addToCalendar}
      </a>
    </main>
  )
}
