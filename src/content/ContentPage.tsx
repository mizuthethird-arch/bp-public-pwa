import { useEffect, useState } from 'react'
import type { Lang, Texts } from '../i18n'
import { fetchPage } from './api'
import { Markdown } from './Markdown'

type State =
  { kind: 'loading' } | { kind: 'missing' } | { kind: 'error' } | { kind: 'ready'; text: string }

/** A page the bar writes in the panel (Historia, aviso legal, privacidad, cookies), in the visitor's language. */
export function ContentPage({ slug, texts, lang }: { slug: string; texts: Texts; lang: Lang }) {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let live = true
    fetchPage(slug, lang)
      .then(
        (page) =>
          live && setState(page ? { kind: 'ready', text: page.body_md } : { kind: 'missing' }),
      )
      .catch(() => live && setState({ kind: 'error' }))
    return () => {
      live = false
    }
  }, [slug, lang])

  return (
    <main className="pbody">
      {state.kind === 'loading' && <p className="t-s muted">{texts.agenda.loading}</p>}
      {state.kind === 'missing' && <h1 className="h1p">{texts.pages.missing}</h1>}
      {state.kind === 'error' && (
        <div className="banner banner-err" role="alert">
          {texts.pages.error}
        </div>
      )}
      {state.kind === 'ready' && <Markdown text={state.text} />}
    </main>
  )
}
