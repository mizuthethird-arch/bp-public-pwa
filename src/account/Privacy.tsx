import { useEffect, useState, type FormEvent } from 'react'
import type { Lang } from '../site/types'
import type { AccountApi, Consent, Result } from './api'
import { ACCOUNT_TEXTS, errorText } from './texts'

interface Props {
  lang: Lang
  api: AccountApi
  guard: <T>(answer: Result<T>) => Result<T>
  /** Sends the customer to sign in again before a delete. */
  reauthenticate: () => void
  onDeleted: () => void
}

type Switch = 'marketing' | 'push'

/** Consent switches, the data download by email and the account delete behind a typed word. */
export function Privacy({ lang, api, guard, reauthenticate, onDeleted }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [consents, setConsents] = useState<Record<Switch, boolean>>({
    marketing: false,
    push: false,
  })
  const [word, setWord] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void api.consents().then((answer) => {
      const checked = guard(answer)
      if (!checked.ok) return
      const granted = (kind: Consent['kind']) =>
        checked.value.consents.some((consent) => consent.kind === kind && consent.granted)
      setConsents({ marketing: granted('marketing'), push: granted('push') })
    })
  }, [api, guard])

  async function toggle(kind: Switch, granted: boolean) {
    const answer = guard(await api.setConsent(kind, granted))
    if (answer.ok) setConsents((current) => ({ ...current, [kind]: granted }))
    else setError(answer.code)
  }

  async function requestExport() {
    setError(null)
    const answer = guard(await api.requestExport())
    if (answer.ok) setMessage(texts.exportRequested)
    else setError(answer.code)
  }

  async function remove(event: FormEvent) {
    event.preventDefault()
    const answer = guard(await api.deleteAccount())
    if (answer.ok) onDeleted()
    else if (answer.code === 'recent_signin_required') reauthenticate()
    else setError(answer.code)
  }

  return (
    <section className="col">
      <h2 className="h2p">{texts.consents}</h2>
      {(['marketing', 'push'] as const).map((kind) => (
        <label key={kind} className="check">
          <input
            type="checkbox"
            checked={consents[kind]}
            onChange={(event) => void toggle(kind, event.target.checked)}
          />
          {kind === 'marketing' ? texts.consentMarketing : texts.consentPush}
        </label>
      ))}
      <h2 className="h2p">{texts.myData}</h2>
      <p className="help">{texts.exportHelp}</p>
      <button className="btn wfull" type="button" onClick={() => void requestExport()}>
        {texts.exportData}
      </button>
      {message !== null && (
        <p className="banner banner-info" role="status">
          {message}
        </p>
      )}
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {errorText(texts, error)}
        </p>
      )}
      <form className="col" onSubmit={(event) => void remove(event)}>
        <h2 className="h2p">{texts.deleteTitle}</h2>
        <p className="help">{texts.deleteHelp}</p>
        <div className="field">
          <label htmlFor="pv-word">{texts.deleteConfirm}</label>
          <input
            id="pv-word"
            className="input"
            autoComplete="off"
            value={word}
            onChange={(event) => setWord(event.target.value)}
          />
        </div>
        <button
          className="btn btn-danger wfull"
          type="submit"
          disabled={word.trim() !== texts.deleteWord}
        >
          {texts.deleteButton}
        </button>
      </form>
    </section>
  )
}
