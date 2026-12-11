import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Lang, Texts } from '../i18n'
import { fetchAgenda, fetchAnnouncements, type AgendaEvent, type Announcement } from './api'
import { clockTime, dateTile } from './dates'

const NEXT_COUNT = 3

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; events: AgendaEvent[] }

/** Inicio: the bar's announcements and "Próximo en la praza", the next events of the agenda. */
export function HomePage({ texts, lang }: { texts: Texts; lang: Lang }) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [notices, setNotices] = useState<Announcement[]>([])

  useEffect(() => {
    let live = true
    fetchAgenda()
      .then((events) => live && setState({ kind: 'ready', events: events.slice(0, NEXT_COUNT) }))
      .catch(() => live && setState({ kind: 'error' }))
    return () => {
      live = false
    }
  }, [attempt])

  useEffect(() => {
    let live = true
    fetchAnnouncements()
      .then((items) => live && setNotices(items))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])

  return (
    <main className="pbody">
      {notices.map((notice) => (
        <div key={notice.id} className="banner banner-info" role="status">
          {lang === 'gl' ? notice.text_gl : notice.text_es}
        </div>
      ))}
      <section className="col" style={{ gap: 12 }} aria-labelledby="prox">
        <div className="secband">
          <span id="prox">{texts.agenda.heading}</span>
          <Link to="/agenda" style={{ color: '#E9E1D3', fontSize: 13, fontWeight: 600 }}>
            {texts.homeNext.all}
          </Link>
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
                  <strong className="t-sh">{event.title}</strong>
                  <span className="t-s muted">{event.description}</span>
                  <span className="t-s" style={{ fontWeight: 600 }}>
                    {clockTime(event.starts_at)}
                    {event.location ? ` · ${event.location}` : ''}
                  </span>
                </span>
              </Link>
            )
          })}
      </section>
    </main>
  )
}
