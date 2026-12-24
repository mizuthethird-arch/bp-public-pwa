import { useState, useSyncExternalStore, type FormEvent } from 'react'
import type { AccountApi } from '../account/api'
import { apiLang } from './lang'
import type { Lang } from './types'
import { WAITLIST_TEXTS } from './visit-texts'

type Venue = 'open' | 'paused' | 'closed'

function venueOf(doc: Document): Venue {
  const { ordersBlocked, venueOpen } = doc.documentElement.dataset
  if (ordersBlocked !== 'true') return 'open'
  return venueOpen === 'true' ? 'paused' : 'closed'
}

/** Leaves a phone or an email to hear once that the bar takes orders again. Nothing while it takes them. */
export function Waitlist({
  lang,
  doc,
  api,
}: {
  lang: Lang
  doc: Document
  api: Pick<AccountApi, 'joinWaitlist'>
}) {
  const text = WAITLIST_TEXTS[lang]
  const venue = useSyncExternalStore(
    (onChange) => {
      doc.addEventListener('bp-venue', onChange)
      return () => doc.removeEventListener('bp-venue', onChange)
    },
    () => venueOf(doc),
  )
  const [contact, setContact] = useState('')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)

  const join = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setState('sending')
    setError(null)
    const answer = await api.joinWaitlist(contact.trim(), apiLang(lang))
    setState(answer.ok ? 'done' : 'idle')
    if (!answer.ok) setError(answer.status === 429 ? 'rate_limited' : answer.code)
  }

  if (venue === 'open') return null
  if (state === 'done') {
    return (
      <p className="banner banner-info" role="status">
        {text.done}
      </p>
    )
  }
  return (
    <form className="card-flat col waitlist" onSubmit={(event) => void join(event)}>
      <b>{venue === 'paused' ? text.paused : text.closed}</b>
      <p className="t-s muted">{text.help}</p>
      <div className="field">
        <label htmlFor="wl-contact">{text.contact}</label>
        <input
          id="wl-contact"
          className="input"
          maxLength={254}
          required
          value={contact}
          onChange={(event) => setContact(event.target.value)}
        />
      </div>
      <label className="check">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        <span>{text.consent}</span>
      </label>
      {error !== null && (
        <p className="err" role="alert">
          {text.errors[error] ?? text.errors['other']}
        </p>
      )}
      <button
        type="submit"
        className="btn btn-band"
        disabled={state === 'sending' || !consent || contact.trim() === ''}
      >
        {text.send}
      </button>
    </form>
  )
}
