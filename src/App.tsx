import { useState } from 'react'
import { Route, Routes } from 'react-router'
import { TEXTS, type Lang } from './i18n'
import { Icon } from './icons/Icon'
import { TrackingPage } from './tracking/TrackingPage'

const LANGS: Lang[] = ['es', 'gl']

/** The public app shell: the band header with the language switch, and the pages. */
export function App() {
  const [lang, setLang] = useState<Lang>('es')
  const texts = TEXTS[lang]

  return (
    <div className="bp pub" lang={lang}>
      <header className="ptop">
        <a className="home" href="/" aria-label={texts.home}>
          <img className="tile" src="/brand/logo-praza.png" alt="" />
          <span className="wm">
            <small>BAR</small>PRAZA
          </span>
        </a>
        <nav className="lang" aria-label={texts.language}>
          {LANGS.map((code) => (
            <a
              key={code}
              href={`?lang=${code}`}
              lang={code}
              className={code === lang ? 'on' : ''}
              aria-current={code === lang ? 'true' : 'false'}
              onClick={(event) => {
                event.preventDefault()
                setLang(code)
              }}
            >
              {code.toUpperCase()}
            </a>
          ))}
        </nav>
        <span className="tbtn" aria-hidden="true">
          <Icon name="shopping-bag" />
        </span>
      </header>
      <Routes>
        <Route path="/pedido/:id" element={<TrackingPage texts={texts} />} />
        <Route
          path="*"
          element={
            <main className="pbody">
              <h1 className="h1p">{texts.pageNotFound}</h1>
            </main>
          }
        />
      </Routes>
    </div>
  )
}
