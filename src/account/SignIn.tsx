import { useState, type FormEvent } from 'react'
import { apiLang } from '../site/lang'
import { privacyPath } from '../site/legal'
import type { Lang } from '../site/types'
import type { AccountApi } from './api'
import { ACCOUNT_TEXTS, errorText } from './texts'

type Mode = 'login' | 'register' | 'forgot'

interface Props {
  lang: Lang
  api: AccountApi
  returnTo: string
  go: (url: string) => void
}

/** Sign-in, sign-up and the password link of a customer, apart from the staff login. */
export function SignIn({ lang, api, returnTo, go }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [marketing, setMarketing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const change = (next: Mode) => {
    setMode(next)
    setError(null)
    setSent(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const answer =
      mode === 'login'
        ? await api.login(email, password)
        : mode === 'register'
          ? await api.register(email, password, name, marketing, apiLang(lang))
          : await api.forgot(email)
    setBusy(false)
    if (!answer.ok) setError(answer.code)
    else if (mode === 'forgot') setSent(true)
    else go(returnTo)
  }

  const title =
    mode === 'login'
      ? texts.signInTitle
      : mode === 'register'
        ? texts.registerTitle
        : texts.forgotTitle
  const action =
    mode === 'login' ? texts.signIn : mode === 'register' ? texts.register : texts.sendLink

  return (
    <form className="col auth" onSubmit={(event) => void submit(event)}>
      <h1 className="h1p">{title}</h1>
      {mode === 'register' && <p className="muted">{texts.registerHelp}</p>}
      {mode === 'register' && (
        <div className="field">
          <label htmlFor="ac-name">{texts.name}</label>
          <input
            id="ac-name"
            className="input"
            autoComplete="name"
            maxLength={80}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
      )}
      <div className="field">
        <label htmlFor="ac-email">{texts.email}</label>
        <input
          id="ac-email"
          className="input"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      {mode !== 'forgot' && (
        <div className="field">
          <label htmlFor="ac-password">{texts.password}</label>
          <input
            id="ac-password"
            className="input"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
      )}
      {mode === 'register' && (
        <>
          <label className="check">
            <input type="checkbox" required />
            {texts.acceptPrivacy} <a href={privacyPath(lang)}>{texts.privacyLink}</a>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={marketing}
              onChange={(event) => setMarketing(event.target.checked)}
            />
            {texts.marketing}
          </label>
        </>
      )}
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {errorText(texts, error)}
        </p>
      )}
      {sent && (
        <p className="banner banner-info" role="status">
          {texts.linkSent}
        </p>
      )}
      <button className="btn btn-primary wfull" type="submit" disabled={busy}>
        {action}
      </button>
      {mode === 'login' && (
        <button className="btn btn-link" type="button" onClick={() => change('forgot')}>
          {texts.forgotLink}
        </button>
      )}
      <button
        className="btn btn-link"
        type="button"
        onClick={() => change(mode === 'login' ? 'register' : 'login')}
      >
        {mode === 'login' ? texts.toRegister : texts.toSignIn}
      </button>
    </form>
  )
}
