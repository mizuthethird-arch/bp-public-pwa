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

/** The allergens as text, with the ones that may only be there as traces marked. */
export function Allergens({ allergens, texts }: { allergens: Allergen[]; texts: SiteTexts }) {
  return (
    <p className="muted dish-allergens">
      {texts.carta.allergens}:{' '}
      {allergens.length === 0
        ? texts.carta.noAllergens
        : allergens.map((a) => (
            <span key={a.code} className="allergen">
              <AllergenIcon code={a.code} />
              {a.may_contain ? `${a.name} (trazas)` : a.name}
            </span>
          ))}
    </p>
  )
}
