import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useParams } from 'react-router'
import { clock, euros, type Texts } from '../i18n'
import { Icon } from '../icons/Icon'
import { PushOptIn } from '../push/PushOptIn'
import type { Lang } from '../site/types'
import {
  FINAL_STATUSES,
  fetchMyOrder,
  fetchOrder,
  followOrder,
  type Order,
  type StatusMessage,
} from './api'
import { PaymentNote } from './PaymentNote'
import { RateOrder } from './RateOrder'

const TOKEN = /^[0-9a-f]{32}$/
const POLL_MS = 15_000
const STEPS = ['new', 'preparing', 'ready', 'collected']
const WAITING = ['new', 'preparing']
const RATEABLE = ['collected', 'paid']
const browserFetch: typeof fetch = (input, init) => fetch(input, init)

type Load =
  { kind: 'loading' } | { kind: 'notFound' } | { kind: 'error' } | { kind: 'ok'; order: Order }

/** Position of a status on the four steps; paid counts as collected. */
function stepOf(status: string): number {
  return status === 'paid' ? 3 : STEPS.indexOf(status)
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
  const [times, setTimes] = useState<Record<string, string>>({})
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
        setTimes({ new: order.placed_at })
        setLoad({ kind: 'ok', order })
        if (!FINAL_STATUSES.includes(order.status)) setLiveId(order.id)
      })
      .catch(() => setLoad({ kind: 'error' }))
  }, [id, token, valid, attempt])

  useEffect(() => {
    if (liveId === null) return
    function applyStatus(message: StatusMessage) {
      setTimes((current) => ({ ...current, [message.status]: message.at }))
      setLoad((current) => ({
        kind: 'ok',
        order: { ...(current as { order: Order }).order, status: message.status },
      }))
    }
    let poll: ReturnType<typeof setInterval> | undefined
    const stop = followOrder(liveId, {
      onStatus: (message) => {
        applyStatus(message)
        if (FINAL_STATUSES.includes(message.status)) stop()
      },
      onConnected: setConnected,
      onRefused: () => {
        poll = setInterval(() => {
          readOrder(liveId, token)
            .then((order) => {
              if (order !== null)
                applyStatus({ status: order.status, at: new Date().toISOString() })
            })
            .catch(() => setConnected(false))
        }, POLL_MS)
      },
    })
    return () => {
      stop()
      clearInterval(poll)
    }
  }, [liveId, token])

  if (!valid) return <NotFound texts={pageTexts} />
  if (load.kind === 'loading') {
    return (
      <div className="pbody track" aria-busy="true">
        <p className="t-s muted">{pageTexts.loading}</p>
      </div>
    )
  }
  if (load.kind === 'notFound') return <NotFound texts={pageTexts} />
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

  const { order } = load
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

function NotFound({ texts }: { texts: Texts }) {
  return (
    <div className="pbody track">
      <h1 className="h1p">{texts.notFoundTitle}</h1>
      <p className="t-b muted">{texts.notFoundHint}</p>
    </div>
  )
}
