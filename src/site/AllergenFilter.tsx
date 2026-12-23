import { useEffect, useRef, useState } from 'react'
import type { AccountApi } from '../account/api'
import { LineIcon } from './Art'
import {
  ALLERGENS,
  applyFilter,
  loadFilter,
  namesIn,
  readFilter,
  saveFilter,
  writeFilter,
  type AllergenCode,
} from './allergen-filter'
import { TEXTS } from './texts'
import type { Lang } from './types'

interface Props {
  lang: Lang
  doc: Document
  api: AccountApi
  storage: Pick<Storage, 'getItem' | 'setItem'>
  signedIn: boolean
}

/** The allergens a person excludes: a dialog to choose them, one chip for each and how many dishes stay. */
export function AllergenFilter({ lang, doc, api, storage, signedIn }: Props) {
  const texts = TEXTS[lang].carta.filter
  const [codes, setCodes] = useState(() => readFilter(storage).codes)
  const [count, setCount] = useState({ shown: 0, hidden: 0 })
  const [hasFailed, setHasFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const isChanged = useRef(false)
  const names = namesIn(lang)

  useEffect(() => {
    const apply = () => setCount(applyFilter(doc, codes, namesIn(lang)))
    apply()
    doc.addEventListener('bp-menu', apply)
    return () => doc.removeEventListener('bp-menu', apply)
  }, [codes, doc, lang])

  useEffect(() => {
    if (signedIn) void loadFilter(api, storage, signedIn).then(setCodes)
  }, [api, storage, signedIn])

  function choose(next: AllergenCode[]) {
    writeFilter(storage, { codes: next, saved: false })
    isChanged.current = true
    setCodes(next)
  }

  async function save(next: AllergenCode[]) {
    if (!isChanged.current) return
    isChanged.current = false
    setHasFailed(!(await saveFilter(api, storage, next, signedIn)))
  }

  const without = (code: AllergenCode) => codes.filter((other) => other !== code)
  const toggle = (code: AllergenCode) =>
    choose(
      codes.includes(code)
        ? without(code)
        : ALLERGENS.filter((other) => other === code || codes.includes(other)),
    )
  const remove = (code: AllergenCode) => {
    choose(without(code))
    void save(without(code))
  }

  return (
    <>
      <b className="t-sh filter-title">{texts.title}</b>
      <div className="row wrap filter-chips">
        <button className="btn btn-sm" type="button" onClick={() => dialog.current?.showModal()}>
          <LineIcon name="filter" small />
          {texts.open}
        </button>
        {codes.map((code) => (
          <span key={code} className="chip ex">
            <LineIcon name="ban" small />
            <span>
              {texts.without} <span className="chip-name">{names[code]}</span>
            </span>
            <button
              className="chip-remove"
              type="button"
              aria-label={texts.remove.replace('{name}', () =>
                (names[code] as string).toLowerCase(),
              )}
              onClick={() => remove(code)}
            >
              <LineIcon name="close" small />
            </button>
          </span>
        ))}
      </div>
      {codes.length > 0 && (
        <p className="t-s muted" role="status">
          {texts.count
            .replace('{shown}', String(count.shown))
            .replace('{hidden}', String(count.hidden))}
        </p>
      )}
      {hasFailed && (
        <p className="banner banner-err t-s" role="alert">
          {texts.saveError}
        </p>
      )}
      <dialog
        ref={dialog}
        className="sheet filter-dialog"
        aria-labelledby="filter-title"
        onClose={() => void save(codes)}
      >
        <div className="grab" />
        <div className="row between">
          <h2 id="filter-title" className="t-h">
            {texts.title}
          </h2>
          <button
            className="btn btn-icon"
            type="button"
            aria-label={texts.close}
            onClick={() => dialog.current?.close()}
          >
            <LineIcon name="close" />
          </button>
        </div>
        <p className="t-s muted">{texts.help}</p>
        <div className="row wrap filter-chips" role="group" aria-label={texts.group}>
          {ALLERGENS.map((code) => (
            <button
              key={code}
              type="button"
              className={codes.includes(code) ? 'chip ex' : 'chip'}
              aria-pressed={codes.includes(code)}
              onClick={() => toggle(code)}
            >
              {codes.includes(code) && <LineIcon name="ban" small />}
              {names[code]}
            </button>
          ))}
        </div>
        <p className="banner banner-info t-s">
          <LineIcon name="info" small />
          {codes.length === 0
            ? texts.none
            : `${texts.without}: ${codes.map((code) => names[code]).join(', ')}`}
        </p>
        <p className="banner banner-warn t-s">
          <LineIcon name="warning" small />
          {texts.warning}
        </p>
        <div className="row">
          <button className="btn" type="button" onClick={() => choose([])}>
            {texts.clear}
          </button>
          <button
            className="btn btn-primary grow"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            {texts.show.replace('{n}', String(count.shown))}
          </button>
        </div>
      </dialog>
    </>
  )
}
