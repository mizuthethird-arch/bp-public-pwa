import { useCallback, useEffect, useState } from 'react'
import { prefixOf } from '../site/lang'
import type { Lang } from '../site/types'
import type { AccountApi, Profile as Me, Result } from './api'
import { Orders } from './Orders'
import { Privacy } from './Privacy'
import { Profile } from './Profile'
import { SavedCards } from './SavedCards'
import { accountUrl, clearCustomerData, signInUrl } from './session'
import { ACCOUNT_TEXTS } from './texts'

export type View = 'resumen' | 'pedidos' | 'datos' | 'tarjetas' | 'privacidad'

const VIEWS: View[] = ['pedidos', 'datos', 'tarjetas', 'privacidad']

/** The view named in the address, or the summary for anything else. */
export function viewOf(value: string | null): View {
  return VIEWS.find((view) => view === value) ?? 'resumen'
}

interface Props {
  lang: Lang
  api: AccountApi
  view: View
  session: Storage
  local: Storage
  go: (url: string) => void
}

/** The customer account: it needs a customer session and sends anyone else to sign in with a return path. */
export function Account({ lang, api, view, session, local, go }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [me, setMe] = useState<Me | null>(null)
  const [deleted, setDeleted] = useState(false)
  const here = view === 'resumen' ? accountUrl(lang) : `${accountUrl(lang)}?v=${view}`

  const guard = useCallback(
    <T,>(answer: Result<T>): Result<T> => {
      if (!answer.ok && answer.status === 401) go(signInUrl(lang, here))
      return answer
    },
    [go, lang, here],
  )

  useEffect(() => {
    void api.me().then((answer) => {
      const checked = guard(answer)
      if (checked.ok) setMe(checked.value)
    })
  }, [api, guard])

  async function signOut() {
    await api.logout()
    clearCustomerData(session, local)
    go(`${prefixOf(lang)}/`)
  }

  if (deleted) {
    return (
      <section className="col">
        <p className="banner banner-info" role="status">
          {texts.deleted}
        </p>
      </section>
    )
  }
  if (me === null) return <p className="muted">{texts.loading}</p>

  const link = (target: View, label: string) => (
    <a
      className="btn wfull"
      href={`${accountUrl(lang)}?v=${target}`}
      aria-current={target === view ? 'page' : undefined}
    >
      {label}
    </a>
  )

  return (
    <section className={view === 'resumen' ? 'col account' : 'col account account-view'}>
      <div className="col account-head">
        <h1 className="h1p">{texts.account}</h1>
        <p className="muted">
          <b>{me.display_name ?? me.email}</b> · {me.email}
        </p>
      </div>
      <nav className="col account-nav" aria-label={texts.account}>
        {link('pedidos', texts.orders)}
        {link('datos', texts.profile)}
        {link('tarjetas', texts.cards)}
        <a className="btn wfull" href={`${prefixOf(lang)}/tarjeta-regalo`}>
          {texts.giftCards}
        </a>
        {link('privacidad', texts.privacy)}
        <button className="btn btn-link" type="button" onClick={() => void signOut()}>
          {texts.signOut}
        </button>
      </nav>
      {view !== 'resumen' && (
        <a className="btn btn-link account-back" href={accountUrl(lang)}>
          {texts.back}
        </a>
      )}
      <div className="col account-body">
        {view === 'pedidos' && <Orders lang={lang} api={api} session={session} guard={guard} />}
        {view === 'datos' && <Profile lang={lang} api={api} me={me} guard={guard} />}
        {view === 'tarjetas' && <SavedCards lang={lang} api={api} guard={guard} go={go} />}
        {view === 'privacidad' && (
          <Privacy
            lang={lang}
            api={api}
            guard={guard}
            reauthenticate={() => go(signInUrl(lang, here))}
            onDeleted={() => {
              clearCustomerData(session, local)
              setDeleted(true)
            }}
          />
        )}
      </div>
    </section>
  )
}
