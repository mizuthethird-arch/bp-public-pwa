import { useState, type FormEvent } from 'react'
import { prefixOf } from '../site/lang'
import type { Lang } from '../site/types'
import type { AccountApi } from './api'
import { signInUrl, accountUrl } from './session'
import { ACCOUNT_TEXTS, errorText } from './texts'

const DEAD_LINK = ['invalid_link', 'link_expired']

interface Props {
  lang: Lang
  api: AccountApi
  token: string
}

/** Sets a new password from the link of the email; the token comes from the address fragment only. */
export function ResetPassword({ lang, api, token }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(token === '' ? 'invalid_link' : null)
  const [done, setDone] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    const answer = await api.reset(token, password)
    setBusy(false)
    setError(answer.ok ? null : answer.code)
    setDone(answer.ok)
  }

  if (done) {
    return (
      <section className="col auth">
        <p className="banner banner-info" role="status">
          {texts.passwordSaved}
        </p>
        <a className="btn btn-primary wfull" href={signInUrl(lang, accountUrl(lang))}>
          {texts.signIn}
        </a>
      </section>
    )
  }

  return (
    <form className="col auth" onSubmit={(event) => void submit(event)}>
      <h1 className="h1p">{texts.resetTitle}</h1>
      <div className="field">
        <label htmlFor="ac-new">{texts.newPassword}</label>
        <input
          id="ac-new"
          className="input"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {errorText(texts, error)}
        </p>
      )}
      {error !== null && DEAD_LINK.includes(error) && (
        <a className="btn wfull" href={`${prefixOf(lang)}/entrar`}>
          {texts.askAgain}
        </a>
      )}
      <button className="btn btn-primary wfull" type="submit" disabled={busy || token === ''}>
        {texts.saveNewPassword}
      </button>
    </form>
  )
}
