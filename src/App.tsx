import { useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { TEXTS, type Lang } from './i18n'
import { Icon } from './icons/Icon'
import { AgendaPage } from './content/AgendaPage'
import { ContentPage } from './content/ContentPage'
import { EventPage } from './content/EventPage'
import { HomePage } from './content/HomePage'
import { TrackingPage } from './tracking/TrackingPage'

const LANGS: Lang[] = ['es', 'gl']
const PAGES = ['historia', 'aviso-legal', 'privacidad', 'cookies'] as const

/** The public app shell: the band header with the language switch, and the pages. */
export function App() {
  const search = useLocation().search
  const [lang, setLang] = useState<Lang>(() =>
    new URLSearchParams(search).get('lang') === 'gl' ? 'gl' : 'es',
  )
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
        <Route path="/" element={<HomePage texts={texts} lang={lang} />} />
        <Route path="/pedido/:id" element={<TrackingPage texts={texts} />} />
        <Route path="/agenda" element={<AgendaPage texts={texts} lang={lang} />} />
        <Route path="/agenda/:id" element={<EventPage texts={texts} lang={lang} />} />
        {PAGES.map((slug) => (
          <Route
            key={slug}
            path={`/${slug}`}
            element={<ContentPage key={lang} slug={slug} texts={texts} lang={lang} />}
          />
        ))}
        <Route
          path="*"
          element={
            <main className="pbody">
              <h1 className="h1p">{texts.pageNotFound}</h1>
            </main>
          }
        />
      </Routes>
      <footer className="pfoot">
        <nav aria-label={texts.footer.label} className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          <Link to="/agenda">{texts.footer.agenda}</Link>
          <Link to="/historia">{texts.footer.historia}</Link>
          <Link to="/aviso-legal">{texts.footer.aviso}</Link>
          <Link to="/privacidad">{texts.footer.privacidad}</Link>
          <Link to="/cookies">{texts.footer.cookies}</Link>
        </nav>
      </footer>
    </div>
  )
}
