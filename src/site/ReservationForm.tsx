import { useEffect, useState, type FormEvent } from 'react'
import { clockTime, dateTile, dayKey } from '../content/dates'
import { call, post } from './checkout'
import { apiLang } from './lang'
import { privacyPath } from './legal'
import type { Lang } from './types'
import { RESERVATION_TEXTS } from './visit-texts'

const PEOPLE = [1, 2, 3, 4, 5, 6, 7, 8]
const ZONES = ['inside', 'terrace', 'any'] as const
const MAX_DAYS_AHEAD = 90
const DAY_MS = 24 * 60 * 60 * 1000

interface TimeSlot {
  time: string
  starts_at: string
  available: boolean
}

interface Receipt {
  party_size: number
  starts_at: string
}

export interface ReservationProps {
  lang: Lang
  /** The phone of the bar, for larger groups. */
  phone: string | null
  fetcher: typeof fetch
  newKey: () => string
}

const dayFromNow = (days: number): string =>
  dayKey(new Date(Date.now() + days * DAY_MS).toISOString())

/** "dom 30 nov 21:00" */
function whenText(iso: string, lang: Lang): string {
  const { weekday, day, month } = dateTile(iso, lang)
  return `${weekday} ${day} ${month} ${clockTime(iso)}`
}

/** Asks the bar for a table. The bar confirms it later by SMS. */
export function ReservationForm({ lang, phone, fetcher, newKey }: ReservationProps) {
  const text = RESERVATION_TEXTS[lang]
  const [people, setPeople] = useState(2)
  const [isBigGroup, setIsBigGroup] = useState(false)
  const [date, setDate] = useState(() => dayFromNow(0))
  const [zone, setZone] = useState<string>('any')
  const [slots, setSlots] = useState<TimeSlot[] | null>(null)
  const [startsAt, setStartsAt] = useState('')
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [note, setNote] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [key, setKey] = useState(newKey)
  const [reads, setReads] = useState(0)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<Receipt | null>(null)

  useEffect(() => {
    let current = true
    const query = new URLSearchParams({ date, party_size: String(people) })
    void call<{ slots: TimeSlot[] }>(
      fetcher,
      `/api/v1/reservations/availability?${query.toString()}`,
      { cache: 'no-store' },
    ).then((answer) => {
      if (!current) return
      if (!answer.ok) return setError(answer.code)
      setSlots(answer.value.slots)
      setStartsAt((chosen) =>
        answer.value.slots.some((slot) => slot.starts_at === chosen && slot.available)
          ? chosen
          : '',
      )
    })
    return () => {
      current = false
    }
  }, [fetcher, date, people, reads])

  const edit = (change: () => void): void => {
    change()
    setError(null)
    setKey(newKey())
  }

  const lookAgain = (): void => {
    setSlots(null)
    setReads((count) => count + 1)
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setSending(true)
    const answer = await call<Receipt>(
      fetcher,
      '/api/v1/reservations',
      post(
        {
          name: name.trim(),
          phone: contact.trim(),
          party_size: people,
          starts_at: startsAt,
          zone,
          ...(note.trim() !== '' && { note: note.trim() }),
          locale: apiLang(lang),
          privacy_accepted: true,
        },
        { 'Idempotency-Key': key },
      ),
    )
    setSending(false)
    if (answer.ok) return setReceipt(answer.value)
    setError(answer.code)
    if (['full', 'closed_hours'].includes(answer.code)) {
      setKey(newKey())
      lookAgain()
    }
  }

  if (receipt !== null) {
    return (
      <section className="col" role="status">
        <h1 className="h1p">{text.doneTitle}</h1>
        <p className="t-sh">
          {text.doneFor
            .replace('{n}', String(receipt.party_size))
            .replace('{when}', whenText(receipt.starts_at, lang))}
        </p>
        <p>{text.doneHelp}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setReceipt(null)
            setStartsAt('')
            setKey(newKey())
            lookAgain()
          }}
        >
          {text.another}
        </button>
      </section>
    )
  }

  const isReady =
    startsAt !== '' && !isBigGroup && name.trim() !== '' && contact.trim() !== '' && accepted
  const summary = startsAt === '' ? '' : ` · ${whenText(startsAt, lang)}`

  return (
    <div className="col reservation">
      <div>
        <p className="eyebrow">{text.eyebrow}</p>
        <h1 className="h1p">{text.heading}</h1>
        <p className="muted">{text.lead}</p>
      </div>
      <form className="col" onSubmit={(event) => void submit(event)}>
        <fieldset className="plain">
          <legend className="t-sh">{text.people}</legend>
          <div className="slots people">
            {PEOPLE.map((count) => (
              <button
                key={count}
                type="button"
                className={`slot${!isBigGroup && people === count ? ' on' : ''}`}
                aria-pressed={!isBigGroup && people === count}
                onClick={() =>
                  edit(() => {
                    setPeople(count)
                    setIsBigGroup(false)
                  })
                }
              >
                {count}
              </button>
            ))}
            <button
              type="button"
              className={`slot${isBigGroup ? ' on' : ''}`}
              aria-pressed={isBigGroup}
              onClick={() => edit(() => setIsBigGroup(true))}
            >
              8+
            </button>
          </div>
          {isBigGroup && (
            <p className="banner banner-info" role="status">
              {text.big} {phone !== null && <a href={`tel:${phone}`}>{phone}</a>}
            </p>
          )}
        </fieldset>

        <div className="pair">
          <div className="field">
            <label htmlFor="rs-day">{text.day}</label>
            <input
              id="rs-day"
              className="input"
              type="date"
              required
              min={dayFromNow(0)}
              max={dayFromNow(MAX_DAYS_AHEAD - 1)}
              value={date}
              onChange={(event) => {
                if (event.target.value !== '') edit(() => setDate(event.target.value))
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="rs-zone">{text.zone}</label>
            <select
              id="rs-zone"
              className="select"
              value={zone}
              onChange={(event) => edit(() => setZone(event.target.value))}
            >
              {ZONES.map((option) => (
                <option key={option} value={option}>
                  {text.zones[option]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="plain">
          <legend className="t-sh">{text.time}</legend>
          {slots === null && error === null && <p className="muted">{text.loading}</p>}
          {slots?.length === 0 && <p className="muted">{text.closed}</p>}
          {slots !== null && slots.length > 0 && !slots.some((slot) => slot.available) && (
            <p className="banner banner-info">{text.allFull}</p>
          )}
          <div className="slots">
            {slots?.map((slot) => (
              <button
                key={slot.starts_at}
                type="button"
                className={`slot${startsAt === slot.starts_at ? ' on' : ''}`}
                aria-pressed={startsAt === slot.starts_at}
                disabled={!slot.available}
                onClick={() => edit(() => setStartsAt(slot.starts_at))}
              >
                {slot.time}
                <small>{slot.available ? text.free : text.full}</small>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="rs-name">{text.name}</label>
          <input
            id="rs-name"
            className="input"
            autoComplete="name"
            maxLength={80}
            required
            value={name}
            onChange={(event) => edit(() => setName(event.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="rs-phone">{text.phone}</label>
          <input
            id="rs-phone"
            className="input"
            type="tel"
            autoComplete="tel"
            pattern="\+?[0-9 ]{9,20}"
            maxLength={20}
            required
            value={contact}
            onChange={(event) => edit(() => setContact(event.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="rs-note">
            {text.note} <span className="muted">· {text.optional}</span>
          </label>
          <textarea
            id="rs-note"
            className="textarea"
            maxLength={300}
            value={note}
            onChange={(event) => edit(() => setNote(event.target.value))}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          <span>
            {text.privacy} <a href={privacyPath(lang)}>{text.privacyLink}</a> {text.privacyEnd}
          </span>
        </label>
        {error !== null && (
          <p className="banner banner-err" role="alert">
            {text.errors[error] ?? text.errors['other']}
          </p>
        )}
        <button
          type="submit"
          className="btn btn-primary btn-lg wfull"
          disabled={sending || !isReady}
        >
          {sending ? text.sending : `${text.submit.replace('{n}', String(people))}${summary}`}
        </button>
      </form>
      <aside className="card col">
        <span className="tag st-ok">{text.preview}</span>
        {startsAt !== '' && (
          <b>
            {text.doneFor
              .replace('{n}', String(people))
              .replace('{when}', whenText(startsAt, lang))}
          </b>
        )}
        <span className="t-s muted">{text.doneHelp}</span>
      </aside>
    </div>
  )
}
