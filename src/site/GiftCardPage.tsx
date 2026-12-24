import { useEffect, useState, type FormEvent } from 'react'
import { call, getGiftCardBalance, post } from './checkout'
import { formatPrice } from './format'
import { apiLang, prefixOf } from './lang'
import type { Lang } from './types'
import { GIFT_CARD_TEXTS } from './visit-texts'

const AMOUNTS = [2000, 3000, 5000]
const MIN_CENTS = 500
const MAX_CENTS = 30_000
const REFRESH_MS = 3000

export interface GiftCardProps {
  lang: Lang
  /** The purchase the buyer comes back from, or null to buy one. */
  purchaseId: string | null
  fetcher: typeof fetch
  newKey: () => string
  go: (url: string) => void
}

interface CardState {
  status: 'pending' | 'active' | 'spent' | 'expired'
  amount_cents: number
}

const amountText = (template: string, cents: number): string =>
  template.replace('{amount}', () => formatPrice(cents))

/** The purchase after the payment page: it waits until the bank confirms the payment. */
function PurchaseState({ lang, id, fetcher }: { lang: Lang; id: string; fetcher: typeof fetch }) {
  const text = GIFT_CARD_TEXTS[lang]
  const [card, setCard] = useState<CardState | null>(null)
  const [isMissing, setIsMissing] = useState(false)
  const isWaiting = !isMissing && (card === null || card.status === 'pending')

  useEffect(() => {
    if (!isWaiting) return
    const read = (): void => {
      void call<CardState>(fetcher, `/api/v1/gift-cards/${encodeURIComponent(id)}`, {
        cache: 'no-store',
      }).then((answer) => {
        if (answer.ok) setCard(answer.value)
        else if (answer.code === 'not_found') setIsMissing(true)
      })
    }
    read()
    const timer = setInterval(read, REFRESH_MS)
    return () => clearInterval(timer)
  }, [fetcher, id, isWaiting])

  return (
    <section className="col" role="status">
      {isMissing ? (
        <h1 className="h1p">{text.missing}</h1>
      ) : (
        <>
          <h1 className="h1p">{isWaiting ? text.waitingTitle : text.doneTitle}</h1>
          {card !== null && (
            <p>{amountText(isWaiting ? text.waiting : text.done, card.amount_cents)}</p>
          )}
        </>
      )}
      <a className="btn" href={`${prefixOf(lang)}/tarjeta-regalo`}>
        {text.another}
      </a>
    </section>
  )
}

/** Says what is left on a card from its code. */
function BalanceCheck({ lang, fetcher }: { lang: Lang; fetcher: typeof fetch }) {
  const text = GIFT_CARD_TEXTS[lang]
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [balance, setBalance] = useState<{
    last4: string
    balance_cents: number
    expires_at: string
  } | null>(null)

  const check = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setError(null)
    setBalance(null)
    const answer = await getGiftCardBalance(fetcher, code.trim())
    if (answer.ok) setBalance(answer.value)
    else setError(answer.code)
  }

  return (
    <form className="col" onSubmit={(event) => void check(event)}>
      {balance !== null && (
        <div className="gift-balance col" role="status">
          <span className="t-s">{text.balanceTitle}</span>
          <b className="disp">{formatPrice(balance.balance_cents)}</b>
          <span className="t-s num">BPRZ-••••-{balance.last4}</span>
          <span className="t-s">
            {text.validUntil.replace(
              '{date}',
              new Date(balance.expires_at).toLocaleDateString('es-ES', {
                timeZone: 'Europe/Madrid',
              }),
            )}
          </span>
        </div>
      )}
      <div className="field">
        <label htmlFor="gc-code">{text.check}</label>
        <div className="row">
          <input
            id="gc-code"
            className="input grow"
            autoComplete="off"
            maxLength={40}
            placeholder="BPRZ-XXXX-XXXX-XXXX-XXXX"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button type="submit" className="btn" disabled={code.trim() === ''}>
            {text.checkButton}
          </button>
        </div>
        {error !== null && (
          <span className="err" role="alert">
            {text.errors[error] ?? text.errors['other']}
          </span>
        )}
      </div>
    </form>
  )
}

/** Buys a card and opens the payment page of the bank. */
function BuyForm({ lang, fetcher, newKey, go }: Omit<GiftCardProps, 'purchaseId'>) {
  const text = GIFT_CARD_TEXTS[lang]
  const [amount, setAmount] = useState<number | null>(3000)
  const [otherAmount, setOtherAmount] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [key, setKey] = useState(newKey)
  const [isOpening, setIsOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cents = amount ?? Math.round(Number(otherAmount.replace(',', '.')) * 100)
  const isValid = cents >= MIN_CENTS && cents <= MAX_CENTS

  const edit = (change: () => void): void => {
    change()
    setError(null)
    setKey(newKey())
  }

  const buy = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setIsOpening(true)
    const answer = await call<{ redirect_url: string }>(
      fetcher,
      '/api/v1/gift-cards',
      post(
        {
          amount_cents: cents,
          recipient_email: email.trim(),
          ...(message.trim() !== '' && { message: message.trim() }),
          locale: apiLang(lang),
        },
        { 'Idempotency-Key': key },
      ),
    )
    if (answer.ok) return go(answer.value.redirect_url)
    setIsOpening(false)
    setError(answer.code)
  }

  return (
    <form className="col" onSubmit={(event) => void buy(event)}>
      <h2 className="secband">{text.give}</h2>
      <fieldset className="plain">
        <legend className="t-sh">{text.amount}</legend>
        <div className="slots gift-amounts">
          {[...AMOUNTS, null].map((option) => (
            <button
              key={option ?? 'other'}
              type="button"
              className={`slot${amount === option ? ' on' : ''}`}
              aria-pressed={amount === option}
              onClick={() => edit(() => setAmount(option))}
            >
              {option === null ? text.other : `${String(option / 100)} €`}
            </button>
          ))}
        </div>
      </fieldset>
      {amount === null && (
        <div className="field">
          <label htmlFor="gc-amount">{text.otherAmount}</label>
          <input
            id="gc-amount"
            className="input"
            inputMode="decimal"
            maxLength={6}
            required
            value={otherAmount}
            onChange={(event) => edit(() => setOtherAmount(event.target.value))}
          />
        </div>
      )}
      <div className="field">
        <label htmlFor="gc-to">{text.to}</label>
        <input
          id="gc-to"
          className="input"
          type="email"
          maxLength={254}
          required
          value={email}
          onChange={(event) => edit(() => setEmail(event.target.value))}
        />
      </div>
      <div className="field">
        <label htmlFor="gc-message">
          {text.message} <span className="muted">· {text.optional}</span>
        </label>
        <textarea
          id="gc-message"
          className="textarea"
          maxLength={200}
          value={message}
          onChange={(event) => edit(() => setMessage(event.target.value))}
        />
      </div>
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {text.errors[error] ?? text.errors['other']}
        </p>
      )}
      <button
        type="submit"
        className="btn btn-primary btn-lg wfull"
        disabled={isOpening || !isValid || email.trim() === ''}
      >
        {isOpening ? text.opening : amountText(text.pay, isValid ? cents : 0)}
      </button>
      <p className="help">{text.help}</p>
    </form>
  )
}

/** The gift cards: the balance of one, the purchase of another and the page the buyer comes back to. */
export function GiftCardPage({ lang, purchaseId, fetcher, newKey, go }: GiftCardProps) {
  if (purchaseId !== null) return <PurchaseState lang={lang} id={purchaseId} fetcher={fetcher} />
  return (
    <div className="col gift-cards">
      <h1 className="h1p">{GIFT_CARD_TEXTS[lang].heading}</h1>
      <BalanceCheck lang={lang} fetcher={fetcher} />
      <BuyForm lang={lang} fetcher={fetcher} newKey={newKey} go={go} />
    </div>
  )
}
