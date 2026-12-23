import { useEffect, useState } from 'react'
import type { Texts } from '../i18n'
import { getPaymentSession, saveCart, type PaymentSession } from '../site/checkout'
import { prefixOf } from '../site/lang'
import type { Lang } from '../site/types'

const POLL_MS = 3000

type State = PaymentSession['status'] | 'none'

interface Props {
  orderId: string
  texts: Texts
  lang: Lang
  fetcher: typeof fetch
  session: Pick<Storage, 'getItem' | 'removeItem' | 'setItem'>
}

/** The online payment of an order: waiting, paid (the cart is emptied) or failed (with a way back to pay at pickup). Nothing for an order paid at pickup. */
export function PaymentNote({ orderId, texts, lang, fetcher, session }: Props) {
  const [state, setState] = useState<State>('none')

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let current = true
    const check = async (): Promise<void> => {
      const answer = await getPaymentSession(fetcher, orderId)
      if (!current || !answer.ok) return
      setState(answer.value.status)
      if (answer.value.status === 'succeeded') saveCart(session, [])
      if (answer.value.status === 'open') timer = setTimeout(() => void check(), POLL_MS)
    }
    void check()
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [fetcher, orderId, session])

  if (state === 'open') {
    return (
      <p className="banner banner-info t-s" role="status">
        {texts.paymentWaiting}
      </p>
    )
  }
  if (state === 'succeeded') {
    return (
      <p className="row t-s" role="status">
        <span className="tag st-paid">
          <i></i>
          {texts.status['paid']}
        </span>
        <span className="muted">{texts.paymentPaid}</span>
      </p>
    )
  }
  if (state === 'failed') {
    return (
      <div className="banner banner-err" role="alert">
        <span>{texts.paymentFailed}</span>{' '}
        <a href={`${prefixOf(lang)}/pedir`}>{texts.payAtPickupInstead}</a>
      </div>
    )
  }
  return null
}
