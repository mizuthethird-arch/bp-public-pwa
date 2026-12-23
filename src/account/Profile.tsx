import { useEffect, useState, type FormEvent } from 'react'
import { TEXTS } from '../i18n'
import { PushOptIn } from '../push/PushOptIn'
import type { ApiLang } from '../site/lang'
import type { Lang } from '../site/types'
import type { AccountApi, Preferences, Profile as Me, Result } from './api'
import { ACCOUNT_TEXTS, errorText } from './texts'

interface Props {
  lang: Lang
  api: AccountApi
  me: Me
  guard: <T>(answer: Result<T>) => Result<T>
}

/** The name, phone and email of the customer, and the language, notice and allergen choices. */
export function Profile({ lang, api, me, guard }: Props) {
  const texts = ACCOUNT_TEXTS[lang]
  const [name, setName] = useState(me.display_name ?? '')
  const [phone, setPhone] = useState(me.phone ?? '')
  const [email, setEmail] = useState(me.email)
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void api.preferences().then((answer) => {
      const checked = guard(answer)
      if (checked.ok) setPrefs(checked.value)
      else setError(checked.code)
    })
  }, [api, guard])

  async function save(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    setError(null)
    const changes = {
      ...(name.trim() !== (me.display_name ?? '') ? { display_name: name.trim() } : {}),
      ...(phone.trim() !== (me.phone ?? '')
        ? { phone: phone.trim() === '' ? null : phone.trim() }
        : {}),
      ...(email.trim() !== me.email ? { email: email.trim() } : {}),
    }
    if (Object.keys(changes).length > 0) {
      const answer = guard(await api.updateMe(changes))
      if (!answer.ok) {
        setError(answer.code)
        return
      }
      if ('pending_email' in answer.value) setMessage(texts.emailPending)
    }
    if (prefs !== null) {
      const answer = guard(await api.updatePreferences(prefs))
      if (!answer.ok) {
        setError(answer.code)
        return
      }
    }
    setMessage((current) => current ?? texts.saved)
  }

  const toggleAllergen = (current: Preferences, code: string) => {
    const has = current.allergen_filter.includes(code)
    setPrefs({
      ...current,
      allergen_filter: has
        ? current.allergen_filter.filter((item) => item !== code)
        : [...current.allergen_filter, code],
    })
  }

  return (
    <form className="col" onSubmit={(event) => void save(event)}>
      <h2 className="h2p">{texts.profile}</h2>
      <div className="field">
        <label htmlFor="pr-name">{texts.name}</label>
        <input
          id="pr-name"
          className="input"
          maxLength={80}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="pr-phone">{texts.phone}</label>
        <input
          id="pr-phone"
          className="input"
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="pr-email">{texts.email}</label>
        <input
          id="pr-email"
          className="input"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      {prefs !== null && (
        <>
          <div className="field">
            <label htmlFor="pr-lang">{texts.language}</label>
            <select
              id="pr-lang"
              className="input"
              value={prefs.language}
              onChange={(event) => setPrefs({ ...prefs, language: event.target.value as ApiLang })}
            >
              <option value="es">Español</option>
              <option value="gl">Galego</option>
            </select>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={prefs.notify_ready}
              onChange={(event) => setPrefs({ ...prefs, notify_ready: event.target.checked })}
            />
            {texts.notifyReady}
          </label>
          <PushOptIn
            texts={TEXTS[lang].push}
            lang={lang}
            target={{ kind: 'customer' }}
            label="optInDevice"
            scope="customer"
          />
          <fieldset className="field">
            <legend>{texts.allergens}</legend>
            {Object.entries(texts.allergenNames).map(([code, label]) => (
              <label key={code} className="check">
                <input
                  type="checkbox"
                  checked={prefs.allergen_filter.includes(code)}
                  onChange={() => toggleAllergen(prefs, code)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        </>
      )}
      {error !== null && (
        <p className="banner banner-err" role="alert">
          {errorText(texts, error)}
        </p>
      )}
      {message !== null && (
        <p className="banner banner-info" role="status">
          {message}
        </p>
      )}
      <button className="btn btn-primary wfull" type="submit">
        {texts.save}
      </button>
    </form>
  )
}
