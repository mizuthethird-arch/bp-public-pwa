import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useParams } from 'react-router'
import { clock, euros, type Texts } from '../i18n'
import { Icon } from '../icons/Icon'
import { PushOptIn } from '../push/PushOptIn'
import { prefixOf } from '../site/lang'
import { TEXTS } from '../site/texts'
import type { Lang } from '../site/types'
import { FINAL_STATUSES, fetchMyOrder, fetchOrder, followOrder, type Order } from './api'
import { PaymentNote } from './PaymentNote'
import { RateOrder } from './RateOrder'

const TOKEN = /^[0-9a-f]{32}$/
const REFRESH_MS = 15_000
const STEPS = ['new', 'preparing', 'ready', 'collected']
const WAITING = ['new', 'preparing']
const RATEABLE = ['collected', 'paid']
const browserFetch: typeof fetch = (input, init) => fetch(input, init)

interface Shown {
  order: Order
  /** When each status was reached, as far as this page knows. */
  times: Record<string, string>
}

type Load =
  { kind: 'loading' } | { kind: 'notFound' } | { kind: 'error' } | ({ kind: 'ok' } & Shown)

/** Position of a status on the four steps; paid counts as collected. */
function stepOf(status: string): number {
  return status === 'paid' ? 3 : STEPS.indexOf(status)
}

/** Whether a status just read is older than the one on the page. */
function isBehind(read: string, shown: string): boolean {
  if (read === shown) return false
  return FINAL_STATUSES.includes(shown) || (read !== 'cancelled' && stepOf(read) < stepOf(shown))
}

/** The page after a new status. */
function withStatus({ order, times }: Shown, status: string, at: string): Shown {
  return { order: { ...order, status }, times: { ...times, [status]: at } }
}

/** The page after reading the order again. The status never goes back. */
function withOrder(shown: Shown, read: Order): Shown {
  const { status } = shown.order
  if (isBehind(read.status, status)) {
    const { items, total_cents, pickup_at } = read
    return { ...shown, order: { ...shown.order, items, total_cents, pickup_at } }
  }
  const next = { ...shown, order: read }
  return read.status === status ? next : withStatus(next, read.status, new Date().toISOString())
}

/** Reads the order with the token of a private link, or with the customer session when the link has none. */
function readOrder(id: string, token: string): Promise<Order | null> {
  return token === '' ? fetchMyOrder(id) : fetchOrder(id, token)
}

/** The tracking page of the app routes: the order id in the path and the token in the hash. */
export function TrackingRoute({ texts, lang }: { texts: Texts; lang: Lang }) {
  const id = String(useParams()['id'])
  const token = useLocation().hash.slice(1)
  return (
    <main>
      <TrackingPage texts={texts} lang={lang} id={id} token={token} />
    </main>
  )
}

/** Follows one order from its private link or from the account: its number, its steps live, and its lines. */
export function TrackingPage({
  texts: pageTexts,
  lang,
  id,
  token,
}: {
  texts: Texts
  lang: Lang
  id: string
  token: string
}) {
  const valid = token === '' || TOKEN.test(token)
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [connected, setConnected] = useState<boolean | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [liveId, setLiveId] = useState<string | null>(null)

  useEffect(() => {
    if (!valid) return
    readOrder(id, token)
      .then((order) => {
        if (order === null) {
          setLoad({ kind: 'notFound' })
          return
        }
        setLoad({ kind: 'ok', order, times: { new: order.placed_at } })
        if (!FINAL_STATUSES.includes(order.status)) setLiveId(order.id)
      })
      .catch(() => setLoad({ kind: 'error' }))
  }, [id, token, valid, attempt])

  useEffect(() => {
    if (liveId === null) return
    let isLeft = false
    let isRefused = false
    const change = (next: (shown: Shown) => Shown): void =>
      setLoad((current) => (current.kind === 'ok' ? { kind: 'ok', ...next(current) } : current))
    const refresh = (): void => {
      readOrder(liveId, token)
        .then((order) => {
          if (order === null || isLeft) return
          change((shown) => withOrder(shown, order))
          if (FINAL_STATUSES.includes(order.status)) end()
        })
        .catch(() => {
          if (isRefused) setConnected(false)
        })
    }
    const stop = followOrder(liveId, {
      onStatus: ({ status, at }) => {
        change((shown) => withStatus(shown, status, at))
        if (FINAL_STATUSES.includes(status)) end()
        refresh()
      },
      onConnected: setConnected,
      onRefused: () => {
        isRefused = true
      },
    })
    const timer = setInterval(refresh, REFRESH_MS)
    window.addEventListener('focus', refresh)
    function end(): void {
      stop()
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
    return () => {
      isLeft = true
      end()
    }
  }, [liveId, token])

  if (!valid) return <NotFound texts={pageTexts} lang={lang} />
  if (load.kind === 'loading') {
    return (
      <div className="pbody track" aria-busy="true">
        <p className="t-s muted">{pageTexts.loading}</p>
      </div>
    )
  }
  if (load.kind === 'notFound') return <NotFound texts={pageTexts} lang={lang} />
  if (load.kind === 'error') {
    return (
      <div className="pbody track">
        <div className="banner banner-err" role="alert">
          {pageTexts.loadError}
        </div>
        <button
          className="btn btn-primary wfull"
          type="button"
          onClick={() => {
            setLoad({ kind: 'loading' })
            setAttempt(attempt + 1)
          }}
        >
          {pageTexts.retry}
        </button>
      </div>
    )
  }

  const { order, times } = load
  const texts = order.channel === 'table' ? { ...pageTexts, ...pageTexts.table } : pageTexts
  const payment = (
    <PaymentNote
      orderId={order.id}
      texts={texts}
      lang={lang}
      fetcher={browserFetch}
      session={sessionStorage}
    />
  )
  if (order.status === 'cancelled') {
    return <Cancelled order={order} times={times} texts={texts} payment={payment} />
  }

  return (
    <>
      {order.status === 'ready' ? <ReadyHero order={order} texts={texts} /> : null}
      <div className="pbody track">
        <div className="track-main">
          {order.status === 'ready' ? null : (
            <Ticket order={order} texts={texts} live={connected === true} />
          )}
          {payment}
          {token !== '' && RATEABLE.includes(order.status) ? (
            <RateOrder
              orderId={order.id}
              token={token}
              texts={texts.rating}
              fetcher={browserFetch}
              storage={localStorage}
            />
          ) : null}
          <Steps status={order.status} times={times} texts={texts} />
          {connected === false ? (
            <div className="banner banner-info t-s" role="status">
              <Icon name="wifi-off" />
              <span style={{ fontWeight: 400 }}>{texts.reconnecting}</span>
            </div>
          ) : null}
        </div>
        <div className="track-side">
          <Lines order={order} texts={texts} />
          {WAITING.includes(order.status) ? (
            <PushOptIn
              texts={texts.push}
              lang={lang}
              target={
                token === ''
                  ? { kind: 'customer' }
                  : { kind: 'guest', order_id: order.id, tracking_token: token }
              }
              label="optInOrder"
              scope={`order-${order.id}`}
            />
          ) : null}
          <div className="row t-s muted track-link" style={{ gap: 6 }}>
            <Icon name="lock" small />
            <span>{texts.privateLink}</span>
          </div>
        </div>
      </div>
    </>
  )
}

function Ticket({ order, texts, live }: { order: Order; texts: Texts; live: boolean }) {
  return (
    <section className="ticket" aria-label={texts.ticketLabel}>
      <div className="row between">
        <h1 className="eyebrow">{texts.forPickup}</h1>
        {live ? (
          <span className="live">
            <i></i>
            {texts.live}
          </span>
        ) : null}
      </div>
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <span className="t-s muted">{texts.yourNumber}</span>
          <div className="bignum">{order.number}</div>
        </div>
        {order.pickup_at === null || order.channel === 'table' ? null : (
          <div style={{ textAlign: 'right' }}>
            <span className="t-s muted">{texts.pickup}</span>
            <div className="d-m num">{clock(order.pickup_at)}</div>
          </div>
        )}
      </div>
      <div className="row between">
        <span className={`tag st-${order.status}`}>
          <i></i>
          {texts.status[order.status]}
        </span>
      </div>
    </section>
  )
}

function ReadyHero({ order, texts }: { order: Order; texts: Texts }) {
  return (
    <section className="band" style={{ textAlign: 'center', padding: '28px 16px 32px' }}>
      <span className="tag st-ready">
        <i></i>
        {texts.status['ready']}
      </span>
      <h1 className="d-m accent-text" style={{ color: '#E8892B', marginTop: 14 }}>
        {texts.readyTitle}
      </h1>
      <p className="t-b" style={{ marginTop: 8 }}>
        {texts.readyHint}
      </p>
      <div className="bignum" style={{ fontSize: 120, lineHeight: '120px', marginTop: 12 }}>
        {order.number}
      </div>
    </section>
  )
}

function Steps({
  status,
  times,
  texts,
}: {
  status: string
  times: Record<string, string>
  texts: Texts
}) {
  const current = stepOf(status)
  return (
    <ol
      className="tl"
      aria-label={texts.stepsLabel}
      style={{ listStyle: 'none', margin: 0, padding: 0 }}
    >
      {texts.steps.map((step, index) => {
        const state =
          index < current || status === 'collected' || status === 'paid'
            ? 'done'
            : index === current
              ? 'cur'
              : 'todo'
        const at = times[STEPS[index] as string]
        return (
          <li
            key={step.title}
            className={`st ${state}`}
            aria-current={state === 'cur' ? 'step' : undefined}
          >
            <div className="rail">
              <span className="nd">
                {state === 'done' ? <Icon name="check" small /> : null}
                {state === 'cur' ? <Icon name="flame" small /> : null}
                {state === 'todo' ? <span className="t-s">{index + 1}</span> : null}
              </span>
              {index < STEPS.length - 1 ? <span className="bar"></span> : null}
            </div>
            <div className="lbl" style={{ paddingBottom: 14 }}>
              <b>{step.title}</b>
              {at === undefined ? null : <span className="t-s muted"> · {clock(at)}</span>}
              <br />
              <span className="t-s muted">{step.hint}</span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Lines({ order, texts }: { order: Order; texts: Texts }) {
  return (
    <div className="card-flat col" style={{ gap: 10 }}>
      <b>{texts.yourOrder}</b>
      <div className="col" style={{ gap: 6 }}>
        {order.items.map((item, index) => (
          <div key={index}>
            <div className="sum">
              <span>{`${String(item.qty)}× ${item.name}`}</span>
              <span>{euros(item.line_cents)}</span>
            </div>
            {item.modifiers?.map((modifier, position) => (
              <div key={position} className="t-s muted">{`+ ${modifier.name}`}</div>
            ))}
            {item.note === null ? null : <span className="t-s muted">{item.note}</span>}
          </div>
        ))}
        <div className="sum tot">
          <span>{texts.total}</span>
          <span>{euros(order.total_cents)}</span>
        </div>
      </div>
    </div>
  )
}

function Cancelled({
  order,
  times,
  texts,
  payment,
}: {
  order: Order
  times: Record<string, string>
  texts: Texts
  payment: ReactNode
}) {
  const cancelled = times['cancelled']
  return (
    <div className="pbody track">
      <div className="banner banner-err" role="alert">
        <Icon name="x" />
        <span>
          {texts.cancelledBanner}
          {order.number}
        </span>
      </div>
      {payment}
      <h1 className="h1p">{texts.sorry}</h1>
      <ol className="tl" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        <li className="st done">
          <div className="rail">
            <span className="nd">
              <Icon name="check" small />
            </span>
            <span className="bar"></span>
          </div>
          <div className="lbl" style={{ paddingBottom: 14 }}>
            <b>{texts.steps[0]?.title}</b>
            <span className="t-s muted"> · {clock(order.placed_at)}</span>
          </div>
        </li>
        <li className="st">
          <div className="rail">
            <span className="nd" style={{ background: 'var(--vino)', color: '#E9E1D3' }}>
              <Icon name="x" small />
            </span>
          </div>
          <div className="lbl">
            <b>{texts.cancelled}</b>
            {cancelled === undefined ? null : (
              <span className="t-s muted"> · {clock(cancelled)}</span>
            )}
          </div>
        </li>
      </ol>
      <Lines order={order} texts={texts} />
    </div>
  )
}

function NotFound({ texts, lang }: { texts: Texts; lang: Lang }) {
  return (
    <div className="pbody track">
      <h1 className="h1p">{texts.notFoundTitle}</h1>
      <p className="t-b muted">{texts.notFoundHint}</p>
      <a className="btn btn-primary" href={`${prefixOf(lang)}/carta`}>
        {TEXTS[lang].inicio.cartaButton}
      </a>
    </div>
  )
}
