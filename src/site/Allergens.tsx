import type { SiteTexts } from './texts'
import type { Allergen } from './types'

function AllergenIcon({ code }: { code: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      className="allergen-icon"
    >
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="8" y="11.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">
        {code.slice(0, 1).toUpperCase()}
      </text>
    </svg>
  )
}

interface Props {
  allergens: Allergen[]
  isConfirmed: boolean | undefined
  texts: SiteTexts
}

/** The allergens as text with the traces marked, and the warnings that the allergen filter shows and hides. */
export function Allergens({ allergens, isConfirmed = false, texts }: Props) {
  const { allergens: label, noAllergens, traces, tracesNote, noInfo } = texts.carta
  const isEmpty = allergens.length === 0
  return (
    <>
      <p
        className="muted dish-allergens"
        data-none={noAllergens}
        data-traces-word={traces}
        hidden={isEmpty && !isConfirmed}
      >
        {label}:{' '}
        <span data-allergen-list>
          {isEmpty && isConfirmed && noAllergens}
          {allergens.map((a) => (
            <span key={a.code} className="allergen">
              <AllergenIcon code={a.code} />
              {a.may_contain ? `${a.name} (${traces})` : a.name}
            </span>
          ))}
        </span>
      </p>
      <p className="err" data-no-info hidden={isConfirmed}>
        {noInfo}
      </p>
      <p className="err" data-traces-note data-template={tracesNote} hidden />
    </>
  )
}
