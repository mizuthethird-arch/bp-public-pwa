import { useEffect, useState } from 'react'
import type { Lang } from '../site/types'
import type { AccountApi, Result, SavedCard } from './api'
import { ACCOUNT_TEXTS, errorText } from './texts'

interface Props {
  lang: Lang
  api: AccountApi
  guard: <T>(answer: Result<T>) => Result<T>
  go: (url: string) => void
}

const brandName = (brand: string): string => brand.charAt(0).toUpperCase() + brand.slice(1)

/** "Pago guardado": the cards of the customer (brand and last 4 only), with remove, and a button that opens the provider page to add one. */
export function SavedCards({ lang, api, guard, go }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [cards, setCards] = useState<SavedCard[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removed, setRemoved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void api.cards().then((answer) => {
      const checked = guard(answer)
      if (checked.ok) setCards(checked.value.payment_methods)
      else setError(checked.code)
    })
  }, [api, guard])

  async function add() {
    setBusy(true)
    const answer = guard(await api.addCard())
    if (answer.ok) {
      go(answer.value.redirect_url)
      return
    }
    setBusy(false)
    setError(answer.code)
  }

  async function remove(card: SavedCard) {
    setBusy(true)
    const answer = guard(await api.removeCard(card.id))
    setBusy(false)
    if (!answer.ok) {
      setError(answer.code)
      return
    }
    setError(null)
    setRemoved(true)
    setCards((current) => (current ?? []).filter((item) => item.id !== card.id))
  }

  return (
    <section className="col">
      <h2 className="h2p">{texts.cards}</h2>
      <p className="help">{texts.cardsHelp}</p>
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {errorText(texts, error)}
        </p>
      )}
      {removed && (
        <p className="banner banner-info" role="status">
          {texts.cardRemoved}
        </p>
      )}
      {cards === null && error === null && <p className="muted">{texts.loading}</p>}
      {cards?.length === 0 && <p className="muted">{texts.noCards}</p>}
      <ul className="list">
        {cards?.map((card) => (
          <li key={card.id} className="line">
            <span className="grow">
              <b>{brandName(card.brand)}</b> ···· {card.last4}
            </span>
            <button
              className="btn"
              type="button"
              disabled={busy}
              aria-label={texts.removeCardLabel
                .replace('{brand}', brandName(card.brand))
                .replace('{last4}', card.last4)}
              onClick={() => void remove(card)}
            >
              {texts.removeCard}
            </button>
          </li>
        ))}
      </ul>
      <button
        className="btn btn-primary wfull"
        type="button"
        disabled={busy}
        onClick={() => void add()}
      >
        {texts.addCard}
      </button>
    </section>
  )
}
