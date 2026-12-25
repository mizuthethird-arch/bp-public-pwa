import { useId } from 'react'
import { Allergens } from './Allergens'
import { codesOf } from './allergen-filter'
import { formatPrice } from './format'
import type { SiteTexts } from './texts'
import type { BundleOption, Modifier, ModifierGroup } from './types'
import { versionOf } from './version'

interface Group {
  name: string
  min_choices: number
  max_choices: number
  modifiers: (Modifier & Partial<Pick<BundleOption, 'is_available'>>)[]
}

/** The options of one group. The page script reads the rule and its messages from the data attributes. */
export function Choices({ group, texts }: { group: Group; texts: SiteTexts }) {
  const inputName = useId()
  const { name, min_choices: min, max_choices: max } = group
  const text = texts.carta.choices
  const problem = (template: string, count: number) =>
    template.replace('{n}', String(count)).replace('{group}', () => name)
  return (
    <fieldset
      className="choices"
      data-group
      data-label={name}
      data-min={min}
      data-max={max}
      data-too-few={problem(text.tooFew, min)}
      data-too-many={problem(text.tooMany, max)}
    >
      <legend>
        {name} · {min > 0 ? text.required : text.optional}
      </legend>
      {group.modifiers.map((option) => (
        <div
          key={option.id}
          data-option={option.id}
          data-allergens={codesOf(option.allergens ?? [], false)}
          data-traces={codesOf(option.allergens ?? [], true)}
        >
          <label className="check">
            <input
              type={min === 1 && max === 1 ? 'radio' : 'checkbox'}
              name={inputName}
              value={option.id}
              data-name={option.name}
              data-price={option.price_delta_cents}
              disabled={option.is_available === false}
            />
            <span>{option.name}</span>
            <span className="muted">
              {option.price_delta_cents > 0
                ? `+${formatPrice(option.price_delta_cents)}`
                : text.free}
            </span>
          </label>
          <Allergens
            allergens={option.allergens ?? []}
            isConfirmed={option.allergens_confirmed}
            texts={texts}
          />
        </div>
      ))}
    </fieldset>
  )
}

/** The place of the options of a dish, also when it has none. The live menu draws it again when they change. */
export function DishChoices({ groups, texts }: { groups: ModifierGroup[]; texts: SiteTexts }) {
  return (
    <div data-choices data-version={versionOf(groups)}>
      {groups.map((group) => (
        <Choices key={group.id} group={group} texts={texts} />
      ))}
    </div>
  )
}
