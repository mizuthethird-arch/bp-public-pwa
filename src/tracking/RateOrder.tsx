import { useState } from 'react'
import type { Texts } from '../i18n'
import { Icon } from '../icons/Icon'
import { rateOrder } from './api'

const STARS = [1, 2, 3, 4, 5]
const HIGH = 4
const MAX_TYPED = 400

interface Props {
  orderId: string
  token: string
  texts: Texts['rating']
  fetcher: typeof fetch
  storage: Pick<Storage, 'getItem' | 'setItem'>
}

/** Asks for one rating of a collected order: stars, quick reasons and an optional comment only the team reads. */
export function RateOrder({ orderId, token, texts, fetcher, storage }: Props) {
  const key = `bp_rated_${orderId}`
  const [state, setState] = useState<'asking' | 'sending' | 'failed' | 'done' | 'skipped'>(
    storage.getItem(key) === null ? 'asking' : 'done',
  )
  const [rating, setRating] = useState(0)
  const [chosen, setChosen] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const isHigh = rating >= HIGH
  const chips = isHigh ? texts.highChips : texts.lowChips

  function choose(star: number) {
    if (star >= HIGH !== isHigh) setChosen([])
    setRating(star)
  }

  function toggle(chip: string) {
    setChosen(chosen.includes(chip) ? chosen.filter((each) => each !== chip) : [...chosen, chip])
  }

  async function send() {
    setState('sending')
    const comment = [...chosen, typed.trim()].filter((part) => part !== '').join('. ')
    const stored = await rateOrder(fetcher, orderId, token, { rating, comment: comment || null })
    if (stored) storage.setItem(key, '1')
    setState(stored ? 'done' : 'failed')
  }

  if (state === 'skipped') return null
  if (state === 'done') {
    return (
      <p className="banner banner-info" role="status">
        {texts.thanks}
      </p>
    )
  }

  return (
    <section className="col">
      <h2 className="h1p">{texts.title}</h2>
      <div className="row" role="radiogroup" aria-label={texts.label} style={{ gap: 10 }}>
        {STARS.map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === rating}
            aria-label={`${String(star)} ${texts.outOf}`}
            className={star <= rating ? 'btn btn-icon btn-primary' : 'btn btn-icon'}
            onClick={() => choose(star)}
          >
            <Icon name="star" />
          </button>
        ))}
      </div>
      {rating === 0 ? (
        <p className="t-s muted">{texts.hint}</p>
      ) : (
        <div className="col">
          <b>{isHigh ? texts.highQuestion : texts.lowQuestion}</b>
          <div className="row wrap" style={{ gap: 8 }}>
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                aria-pressed={chosen.includes(chip)}
                className={chosen.includes(chip) ? 'chip on' : 'chip'}
                onClick={() => toggle(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="field">
        <label htmlFor="rating-comment">{texts.comment}</label>
        <textarea
          id="rating-comment"
          className="textarea"
          maxLength={MAX_TYPED}
          placeholder={texts.placeholder}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </div>
      {state === 'failed' ? (
        <div className="banner banner-err" role="alert">
          {texts.error}
        </div>
      ) : null}
      <button
        type="button"
        className="btn btn-primary btn-lg wfull"
        disabled={rating === 0 || state === 'sending'}
        onClick={() => void send()}
      >
        {texts.send}
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => setState('skipped')}>
        {texts.skip}
      </button>
    </section>
  )
}
