import { useState } from 'react'
import type { PushTexts } from '../i18n'
import { apiLang } from '../site/lang'
import type { Lang } from '../site/types'
import {
  browserDeps,
  currentEnv,
  disablePush,
  enablePush,
  supportOf,
  type PushDeps,
  type PushEnv,
  type PushTarget,
} from './push'

type State = 'idle' | 'working' | 'on' | 'denied' | 'failed'

interface Props {
  texts: PushTexts
  lang: Lang
  target: PushTarget
  label: 'optInOrder' | 'optInDevice' | 'optInStaff'
  /** Names the place in storage where the subscription id is kept, so a reload still shows it as on. */
  scope: string
  deps?: PushDeps
  env?: PushEnv
}

/** The opt-in for ready pushes: it asks permission only on a tap, explains the iPhone install, and falls back to the email notice. */
export function PushOptIn({ texts, lang, target, label, scope, deps, env }: Props) {
  const key = `bp_push_${scope}`
  const [storedId, setStoredId] = useState(() => localStorage.getItem(key))
  const [state, setState] = useState<State>(storedId === null ? 'idle' : 'on')
  const support = supportOf(env ?? currentEnv())

  async function turnOn() {
    setState('working')
    const outcome = await enablePush(deps ?? browserDeps(), target, apiLang(lang))
    if (outcome.ok) {
      localStorage.setItem(key, outcome.id)
      setStoredId(outcome.id)
      setState('on')
    } else {
      setState(outcome.reason)
    }
  }

  async function turnOff() {
    if (storedId === null || !(await disablePush(deps ?? browserDeps(), storedId))) return
    localStorage.removeItem(key)
    setStoredId(null)
    setState('idle')
  }

  if (state === 'on') {
    return (
      <div className="col" data-push="on">
        <p className="banner banner-info" role="status">
          {texts.on}
        </p>
        <button className="btn btn-secondary" type="button" onClick={() => void turnOff()}>
          {texts.turnOff}
        </button>
      </div>
    )
  }
  if (support === 'needs_install') {
    return (
      <div className="banner banner-info" data-push="install">
        <b>{texts.installTitle}</b>
        <p className="t-s">{texts.installBody}</p>
      </div>
    )
  }
  if (support === 'unsupported') {
    return (
      <p className="t-s muted" data-push="unsupported">
        {texts.unsupported}
      </p>
    )
  }
  return (
    <div className="col" data-push="idle">
      <button
        className="btn btn-primary"
        type="button"
        disabled={state === 'working'}
        onClick={() => void turnOn()}
      >
        {state === 'working' ? texts.working : texts[label]}
      </button>
      {state === 'denied' && (
        <p className="banner banner-info" role="status">
          {texts.denied}
        </p>
      )}
      {state === 'failed' && (
        <p className="banner banner-err" role="alert">
          {texts.failed}
        </p>
      )}
    </div>
  )
}
