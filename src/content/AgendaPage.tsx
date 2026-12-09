import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Lang, Texts } from '../i18n'
import { fetchAgenda, type AgendaEvent, type Category } from './api'
import { clockTime, dateTile } from './dates'

const FILTERS: (Category | 'all')[] = ['all', 'football', 'music', 'special_menu', 'party']

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; events: AgendaEvent[] }

/** The public agenda: upcoming events with a filter by kind, each linking to its page. */
export function AgendaPage({ texts, lang }: { texts: Texts; lang: Lang }) {
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    fetchAgenda(filter === 'all' ? undefined : filter)
      .then((events) => live && setState({ kind: 'ready', events }))
      .catch(() => live && setState({ kind: 'error' }))
    return () => {
      live = false
    }
  }, [filter, attempt])

  return (
    <main className="pbody">
      <span className="eyebrow">{texts.agenda.title}</span>
      <h1 className="h1p">{texts.agenda.heading}</h1>
      <div className="chips" role="group" aria-label={texts.agenda.filter}>
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            className={`chip ${filter === item ? 'on' : ''}`}
            aria-pressed={filter === item}
            onClick={() => {
              setState({ kind: 'loading' })
              setFilter(item)
            }}
          >
            {texts.agenda.categories[item]}
          </button>
        ))}
      </div>
      {state.kind === 'loading' && <p className="t-s muted">{texts.agenda.loading}</p>}
      {state.kind === 'error' && (
        <div className="banner banner-err" role="alert">
          {texts.agenda.error}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setState({ kind: 'loading' })
              setAttempt(attempt + 1)
            }}
          >
            {texts.retry}
          </button>
        </div>
      )}
      {state.kind === 'ready' && state.events.length === 0 && (
        <div className="empty">
          <p>{texts.agenda.empty}</p>
        </div>
      )}
      {state.kind === 'ready' &&
        state.events.map((event) => {
          const tile = dateTile(event.starts_at, lang)
          return (
            <Link key={event.id} to={`/agenda/${event.id}`} className="evt">
              <span className="date" aria-hidden="true">
                {tile.weekday}
                <b>{tile.day}</b>
                {tile.month}
              </span>
              <span className="eb">
                <span className="eyebrow">{texts.agenda.categories[event.category]}</span>
                <strong>{event.title}</strong>
                <span className="t-s muted">{event.description}</span>
                <span className="t-s">
                  {clockTime(event.starts_at)}
                  {event.location ? ` · ${event.location}` : ''}
                </span>
              </span>
            </Link>
          )
        })}
    </main>
  )
}
