import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CHECKOUT_TEXTS, TABLE_TEXTS } from './checkout-texts'
import {
  changeQty,
  getGiftCardBalance,
  getQuote,
  getSlots,
  lineKey,
  lineLabel,
  onlinePaymentEnabled,
  placeOrder,
  placeTableOrder,
  readCart,
  readProfile,
  redeemGiftCard,
  saveCart,
  saveLastOrder,
  trackingUrl,
  waitForPaymentPage,
  type Details,
  type GiftCard,
  type PaymentMode,
  type Placed,
  type Quote,
  type Slots,
} from './checkout'
import { reachStep } from './analytics'
import { formatPrice } from './format'
import { apiLang, prefixOf } from './lang'
import { privacyPath } from './legal'
import { clearTable, readTable } from './table'
import type { Lang } from './types'

const DEAD_QR = ['not_found', 'qr_rotated']
const NO_DETAILS: Details = { name: '', phone: '', email: '', notes: '' }

const PROMO_ERRORS = [
  'promo_invalid',
  'promo_expired',
  'promo_used_up',
  'promo_min_basket',
  'promo_unavailable',
]
const REQUOTE_MS = 60_000

const madridTime = (iso: string): string =>
  new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Madrid',
  }).format(new Date(iso))

const firstPickup = (slots: Slots): string =>
  slots.asap === null ? (slots.slots[0]?.starts_at ?? '') : 'asap'

const stillFree = (slots: Slots, pickup: string): boolean =>
  pickup === 'asap' ? slots.asap !== null : slots.slots.some((slot) => slot.starts_at === pickup)

export interface CheckoutProps {
  lang: Lang
  fetcher: typeof fetch
  session: Storage
  local: Storage
  newKey: () => string
  /** Opens a page; the browser navigation by default. */
  go?: (url: string) => void
}

/** The checkout of the public site: cart, pickup time, details and payment (at pickup, or online when the owner turned it on), priced and placed by the server. With a scanned table QR there is no pickup time and no payment. */
export function CheckoutForm({
  lang,
  fetcher,
  session,
  local,
  newKey,
  go = (url) => window.location.assign(url),
}: CheckoutProps) {
  const texts = CHECKOUT_TEXTS[lang]
  const tableTexts = TABLE_TEXTS[lang]
  const [table, setTable] = useState(() => readTable(session))
  const atTable = table !== null
  const [lines, setLines] = useState(() => readCart(session))
  const [slots, setSlots] = useState<Slots | null>(null)
  const [pickup, setPickup] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [details, setDetails] = useState(NO_DETAILS)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [placed, setPlaced] = useState<Placed | null>(null)
  const [key, setKey] = useState(newKey)
  const [online, setOnline] = useState(false)
  const [mode, setMode] = useState<PaymentMode>('at_pickup')
  const [opening, setOpening] = useState(false)
  const [promoText, setPromoText] = useState('')
  const [promoError, setPromoError] = useState<string | null>(null)
  const [quoteAt, setQuoteAt] = useState(0)
  const [giftText, setGiftText] = useState('')
  const [giftCard, setGiftCard] = useState<GiftCard | null>(null)
  const [giftError, setGiftError] = useState<string | null>(null)
  const [giftFailed, setGiftFailed] = useState(false)

  const when = atTable ? 'table' : pickup
  const { promoCode = '' } = details

  const refuse = useCallback(
    (code: string): void => {
      if (!PROMO_ERRORS.includes(code)) return setError(code)
      setPromoError(code)
      setDetails((current) => ({ ...current, promoCode: '' }))
      setKey(newKey())
    },
    [newKey],
  )

  const loadSlots = useCallback((): void => {
    void getSlots(fetcher).then((answer) => {
      if (!answer.ok) return setError(answer.code)
      setSlots(answer.value)
      setPickup((current) =>
        stillFree(answer.value, current) ? current : firstPickup(answer.value),
      )
    })
  }, [fetcher])

  useEffect(() => {
    if (!atTable) loadSlots()
  }, [atTable, loadSlots])
  useEffect(() => {
    const refresh = (): void => {
      setTable(readTable(session))
      setError(null)
      setKey(newKey())
    }
    window.addEventListener('bp-table', refresh)
    return () => window.removeEventListener('bp-table', refresh)
  }, [session, newKey])
  useEffect(() => {
    void onlinePaymentEnabled(fetcher).then(setOnline)
  }, [fetcher])
  useEffect(() => {
    void readProfile(fetcher).then((profile) => {
      if (profile !== null) setDetails(({ promoCode = '' }) => ({ ...profile, promoCode }))
    })
  }, [fetcher])

  useEffect(() => {
    if (lines.length === 0 || when === '') return
    let current = true
    void getQuote(fetcher, lines, when, promoCode).then((answer) => {
      if (!current) return
      if (!answer.ok) return refuse(answer.code)
      if (answer.value.warnings.includes('PROMO_UNAVAILABLE')) return refuse('promo_unavailable')
      setQuote(answer.value)
    })
    return () => {
      current = false
    }
  }, [fetcher, lines, when, promoCode, quoteAt, refuse])
  useEffect(() => {
    const timer = setInterval(() => setQuoteAt(Date.now()), REQUOTE_MS)
    return () => clearInterval(timer)
  }, [])

  const change = (key: string, delta: 1 | -1): void => {
    const next = changeQty(lines, key, delta)
    saveCart(session, next)
    window.dispatchEvent(new Event('bp-cart'))
    setLines(next)
    setQuote(null)
    setError(null)
    setKey(newKey())
  }

  const choose = (value: string): void => {
    setPickup(value)
    setQuote(null)
    setError(null)
    setKey(newKey())
  }

  const write = (field: keyof Details, value: string): void => {
    setDetails({ ...details, [field]: value })
    setError(null)
    setKey(newKey())
  }

  const applyPromo = (code: string): void => {
    setDetails({ ...details, promoCode: code })
    setPromoText(code)
    setPromoError(null)
    setQuote(null)
    setError(null)
    setKey(newKey())
  }

  const applyGiftCard = async (code: string): Promise<void> => {
    setGiftError(null)
    const answer = await getGiftCardBalance(fetcher, code)
    if (!answer.ok)
      return setGiftError(answer.code === 'validation_error' ? 'gift_card_invalid' : answer.code)
    if (answer.value.balance_cents === 0) return setGiftError('gift_card_spent')
    setGiftCard({ code, balance_cents: answer.value.balance_cents })
    pay('at_pickup')
  }

  const pay = (value: PaymentMode): void => {
    setMode(value)
    setError(null)
    setKey(newKey())
  }

  const payOnline = async (placedOrder: Placed): Promise<void> => {
    saveLastOrder(local, placedOrder)
    setOpening(true)
    const url = await waitForPaymentPage(fetcher, placedOrder.id)
    if (url !== null) {
      go(url)
      return
    }
    setOpening(false)
    setError('payment_unavailable')
    setKey(newKey())
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setSending(true)
    const answer = atTable
      ? await placeTableOrder(fetcher, table.token, key, lines, apiLang(lang), details)
      : await placeOrder(fetcher, key, lines, pickup, apiLang(lang), details, mode)
    setSending(false)
    if (!answer.ok) {
      if (atTable && DEAD_QR.includes(answer.code)) {
        clearTable(session)
        window.dispatchEvent(new Event('bp-table'))
      }
      refuse(answer.code === 'network' ? 'not_confirmed' : answer.code)
      if (answer.code === 'slot_full') loadSlots()
      return
    }
    reachStep(window, 'order_placed')
    if (!atTable && mode === 'online') return payOnline(answer.value)
    saveCart(session, [])
    saveLastOrder(local, answer.value)
    if (!atTable && giftCard !== null) {
      setSending(true)
      const paid = await redeemGiftCard(fetcher, giftCard.code, answer.value.id)
      setSending(false)
      if (!paid.ok) {
        setGiftFailed(true)
        setPlaced(answer.value)
        return
      }
    }
    window.dispatchEvent(new Event('bp-cart'))
    setPlaced(answer.value)
    if (!atTable) go(trackingUrl(answer.value.id, answer.value.tracking_token, lang))
  }

  const carta = `${prefixOf(lang)}/carta`

  if (placed !== null) {
    return (
      <section className="col" aria-live="polite">
        <h1 className="h1p">
          {atTable ? tableTexts.done.replace('{label}', () => table.label) : texts.done}
        </h1>
        {giftFailed && (
          <p className="banner banner-warn" role="alert">
            {texts.giftCard.failed}
          </p>
        )}
        <p className="muted">{texts.number}</p>
        <p className="bignum">{placed.number}</p>
        {!atTable && <p>{texts.pickupAt.replace('{time}', madridTime(placed.pickup_at))}</p>}
        <p className="sum tot">
          <span>{texts.total}</span>
          <span>{formatPrice(placed.total_cents)}</span>
        </p>
        <p className="help">{atTable ? tableTexts.bill : texts.doneHelp}</p>
        <a
          className="btn btn-primary wfull"
          href={trackingUrl(placed.id, placed.tracking_token, lang)}
        >
          {texts.follow}
        </a>
        {atTable && (
          <a className="btn wfull" href={carta}>
            {tableTexts.more}
          </a>
        )}
      </section>
    )
  }

  if (lines.length === 0) {
    return (
      <section className="col">
        <h1 className="h1p">{texts.heading}</h1>
        <p className="muted">{texts.empty}</p>
        <a className="btn btn-primary" href={carta}>
          {texts.backToCarta}
        </a>
      </section>
    )
  }

  const message = error === null ? null : (texts.errors[error] ?? texts.errors['other'])
  const discount = quote?.discount_cents ?? 0
  const isPromoOn = promoCode !== '' && quote !== null
  const fromCard = Math.min(giftCard?.balance_cents ?? 0, quote?.total_cents ?? 0)
  const rest = (quote?.total_cents ?? 0) - fromCard
  const closed = !atTable && slots !== null && pickup === ''

  return (
    <form className="col checkout" onSubmit={(event) => void submit(event)}>
      <h1 className="h1p">{texts.heading}</h1>
      <div className="co-lines">
        <b className="t-sh">{texts.summary}</b>
        <ul className="list">
          {lines.map((line, index) => (
            <li key={lineKey(line)} className="line">
              <span className="grow">
                {line.name}
                {line.modifiers !== undefined && (
                  <span className="t-s muted line-choices">
                    {line.modifiers.map((choice) => choice.name).join(', ')}
                  </span>
                )}
              </span>
              <span className="qty">
                <button
                  type="button"
                  aria-label={texts.less.replace('{name}', () => lineLabel(line))}
                  onClick={() => change(lineKey(line), -1)}
                >
                  −
                </button>
                <b>{line.qty}</b>
                <button
                  type="button"
                  aria-label={texts.more.replace('{name}', () => lineLabel(line))}
                  onClick={() => change(lineKey(line), 1)}
                >
                  +
                </button>
              </span>
              <span className="price">
                {formatPrice(quote?.items[index]?.line_cents ?? line.price_cents * line.qty)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="co-steps">
        <section>
          {atTable ? (
            <h2 className="h2p">{tableTexts.for.replace('{label}', () => table.label)}</h2>
          ) : (
            <>
              <h2 className="h2p">{texts.pickup}</h2>
              {closed ? (
                <p className="banner banner-info">{texts.closed}</p>
              ) : (
                <div className="slots">
                  {slots?.asap != null && (
                    <button
                      type="button"
                      className={`slot${pickup === 'asap' ? ' on' : ''}`}
                      aria-pressed={pickup === 'asap'}
                      onClick={() => choose('asap')}
                    >
                      {texts.asap}
                      <small>{madridTime(slots.asap.starts_at)}</small>
                    </button>
                  )}
                  {slots?.slots.map((slot) => (
                    <button
                      key={slot.starts_at}
                      type="button"
                      className={`slot${pickup === slot.starts_at ? ' on' : ''}`}
                      aria-pressed={pickup === slot.starts_at}
                      onClick={() => choose(slot.starts_at)}
                    >
                      {madridTime(slot.starts_at)}
                      <small>{texts.left.replace('{n}', String(slot.remaining))}</small>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
        <section>
          <h2 className="h2p">{texts.details}</h2>
          <div className="field">
            <label htmlFor="co-name">{texts.name}</label>
            <input
              id="co-name"
              className="input"
              autoComplete="name"
              maxLength={80}
              required
              value={details.name}
              onChange={(event) => write('name', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="co-phone">{texts.phone}</label>
            <input
              id="co-phone"
              className="input"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={details.phone}
              onChange={(event) => write('phone', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="co-email">{texts.email}</label>
            <input
              id="co-email"
              className="input"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={details.email}
              onChange={(event) => write('email', event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="co-notes">{texts.notes}</label>
            <textarea
              id="co-notes"
              className="textarea"
              maxLength={280}
              value={details.notes}
              onChange={(event) => write('notes', event.target.value)}
            />
          </div>
        </section>
        <section>
          <h2 className="h2p">{texts.payment}</h2>
          {atTable ? (
            <p className="help">{tableTexts.bill}</p>
          ) : online ? (
            <>
              <button
                type="button"
                className={`pay${mode === 'at_pickup' ? ' on' : ''}`}
                aria-pressed={mode === 'at_pickup'}
                onClick={() => pay('at_pickup')}
              >
                <span className="pm">€</span>
                <span className="col">
                  <b>{texts.payAtPickup}</b>
                  <span className="help">{texts.payHelp}</span>
                </span>
              </button>
              <button
                type="button"
                className={`pay${mode === 'online' ? ' on' : ''}`}
                aria-pressed={mode === 'online'}
                disabled={giftCard !== null}
                onClick={() => pay('online')}
              >
                <span className="pm">Web</span>
                <span className="col">
                  <b>{texts.payNow}</b>
                  <span className="help">{texts.payNowHelp}</span>
                </span>
              </button>
            </>
          ) : (
            <div className="pay on">
              <span className="pm">€</span>
              <span className="col">
                <b>{texts.payAtPickup}</b>
                <span className="help">{texts.payHelp}</span>
              </span>
            </div>
          )}
          <div className="field">
            <label htmlFor="co-promo">{texts.promo.label}</label>
            <div className="row">
              <input
                id="co-promo"
                className={`input grow${isPromoOn ? ' is-ok' : ''}${promoError === null ? '' : ' is-error'}`}
                autoComplete="off"
                maxLength={40}
                readOnly={promoCode !== ''}
                aria-invalid={promoError !== null}
                aria-describedby="co-promo-note"
                value={promoText}
                onChange={(event) => setPromoText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  applyPromo(promoText.trim())
                }}
              />
              <button
                type="button"
                className="btn"
                disabled={promoText.trim() === ''}
                onClick={() => applyPromo(promoCode === '' ? promoText.trim() : '')}
              >
                {promoCode === '' ? texts.promo.apply : texts.promo.remove}
              </button>
            </div>
            <span
              id="co-promo-note"
              className={promoError === null ? 'promo-ok' : 'err'}
              role="status"
            >
              {promoError !== null
                ? texts.errors[promoError]
                : isPromoOn &&
                  texts.promo.applied
                    .replace('{code}', () => promoCode)
                    .replace('{amount}', () => formatPrice(discount))}
            </span>
          </div>
          {!atTable && (
            <div className="field">
              <label htmlFor="co-gift">{texts.giftCard.label}</label>
              <div className="row">
                <input
                  id="co-gift"
                  className={`input grow${giftCard === null ? '' : ' is-ok'}${giftError === null ? '' : ' is-error'}`}
                  autoComplete="off"
                  maxLength={40}
                  readOnly={giftCard !== null}
                  aria-invalid={giftError !== null}
                  aria-describedby="co-gift-note"
                  value={giftText}
                  onChange={(event) => setGiftText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    if (giftCard === null) void applyGiftCard(giftText.trim())
                  }}
                />
                <button
                  type="button"
                  className="btn"
                  disabled={giftText.trim() === ''}
                  onClick={() => {
                    if (giftCard === null) void applyGiftCard(giftText.trim())
                    else setGiftCard(null)
                  }}
                >
                  {giftCard === null ? texts.giftCard.use : texts.giftCard.remove}
                </button>
              </div>
              <span
                id="co-gift-note"
                className={giftError === null ? 'promo-ok' : 'err'}
                role="status"
              >
                {giftError !== null
                  ? (texts.errors[giftError] ?? texts.errors['other'])
                  : giftCard !== null &&
                    quote !== null &&
                    `${texts.giftCard.balance
                      .replace('{balance}', () => formatPrice(giftCard.balance_cents))
                      .replace('{amount}', () => formatPrice(fromCard))} ${
                      rest === 0
                        ? texts.giftCard.covered
                        : texts.giftCard.rest.replace('{rest}', () => formatPrice(rest))
                    }`}
              </span>
            </div>
          )}

          <p className="help">
            {texts.privacyNote} <a href={privacyPath(lang)}>{texts.privacyLink}</a>
          </p>
        </section>
      </div>

      <div className="sticky">
        {message !== null && (
          <p className="banner banner-err" role="alert">
            {message}
          </p>
        )}
        {discount > 0 && (
          <p className="sum">
            <span>{texts.promo.discount}</span>
            <span>−{formatPrice(discount)}</span>
          </p>
        )}
        <p className="sum tot">
          <span>{texts.total}</span>
          <span>{quote === null ? '…' : formatPrice(quote.total_cents)}</span>
        </p>
        <button
          type="submit"
          className="btn btn-primary btn-lg wfull"
          disabled={
            sending ||
            opening ||
            quote === null ||
            when === '' ||
            details.name.trim() === '' ||
            closed
          }
        >
          {opening ? texts.opening : sending ? texts.sending : texts.place}
        </button>
      </div>
    </form>
  )
}
