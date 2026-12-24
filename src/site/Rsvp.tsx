import { useId, useState, type FormEvent } from 'react'
import { call, post } from './checkout'
import { TEXTS } from './texts'
import type { Lang } from './types'

const RSVP_KEY = 'bp-rsvp'
const MAX_PEOPLE = 8

interface Going {
  id: string
  party_size: number
  places_left: number | null
}

type SignUps = Partial<Record<string, Going>>

function readSignUps(): SignUps {
  try {
    const saved = JSON.parse(localStorage.getItem(RSVP_KEY) ?? '{}') as unknown
    return typeof saved === 'object' && saved !== null ? (saved as SignUps) : {}
  } catch {
    return {}
  }
}

function saveSignUp(eventId: string, going: Going | null): void {
  const signUps = readSignUps()
  if (going === null) delete signUps[eventId]
  else signUps[eventId] = going
  localStorage.setItem(RSVP_KEY, JSON.stringify(signUps))
}

/** The sign-up for an event. This browser keeps the id of the answer, which is the only way to take it back. */
export function Rsvp({ eventId, lang }: { eventId: string; lang: Lang }) {
  const text = TEXTS[lang].agenda.rsvp
  const inputId = useId()
  const [going, setGoing] = useState<Going | null>(() => readSignUps()[eventId] ?? null)
  const [name, setName] = useState('')
  const [people, setPeople] = useState(1)
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = `/api/v1/events/${encodeURIComponent(eventId)}/rsvp`

  const keep = (value: Going | null): void => {
    saveSignUp(eventId, value)
    setGoing(value)
  }

  const signUp = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setSending(true)
    setError(null)
    const answer = await call<Going>(
      fetch,
      url,
      post({ name: name.trim(), party_size: people }, { 'Idempotency-Key': key }),
    )
    setSending(false)
    if (!answer.ok) return setError(answer.code)
    setKey(crypto.randomUUID())
    keep(answer.value)
  }

  const takeBack = async (id: string): Promise<void> => {
    setSending(true)
    setError(null)
    const response = await fetch(`${url}/${id}`, { method: 'DELETE' }).catch(() => null)
    setSending(false)
    if (response?.ok !== true)
      return setError(response?.status === 429 ? 'rate_limited' : 'network')
    keep(null)
  }

  const change = (delta: number): void => {
    setPeople(Math.min(MAX_PEOPLE, Math.max(1, people + delta)))
    setKey(crypto.randomUUID())
  }

  const problem = error !== null && (
    <p className="err" role="alert">
      {text.errors[error] ?? text.errors['other']}
    </p>
  )

  if (going !== null) {
    return (
      <div className="rsvp col" role="status">
        <b>{text.going.replace('{n}', String(going.party_size))}</b>
        {going.places_left !== null && (
          <span className="t-s">{text.placesLeft.replace('{n}', String(going.places_left))}</span>
        )}
        <button
          type="button"
          className="btn btn-sm"
          disabled={sending}
          onClick={() => void takeBack(going.id)}
        >
          {text.cancel}
        </button>
        {problem}
      </div>
    )
  }

  return (
    <details className="rsvp">
      <summary className="btn btn-sm">{text.ask}</summary>
      <form className="col" onSubmit={(event) => void signUp(event)}>
        <div className="field">
          <label htmlFor={inputId}>{text.name}</label>
          <input
            id={inputId}
            className="input"
            autoComplete="given-name"
            maxLength={80}
            required
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setKey(crypto.randomUUID())
            }}
          />
        </div>
        <div className="row">
          <span>{text.people}</span>
          <span className="qty" role="group" aria-label={text.people}>
            <button type="button" aria-label={text.less} onClick={() => change(-1)}>
              −
            </button>
            <b aria-live="polite">{people}</b>
            <button type="button" aria-label={text.more} onClick={() => change(1)}>
              +
            </button>
          </span>
        </div>
        <button type="submit" className="btn btn-primary" disabled={sending || name.trim() === ''}>
          {text.send}
        </button>
        {problem}
        <p className="help">{text.help}</p>
      </form>
    </details>
  )
}
