import { useState } from 'react'
import { AgendaList } from './content'
import { TEXTS } from './texts'
import type { AgendaCategory, AgendaEvent, Lang } from './types'

type Filter = AgendaCategory | 'all'

const FILTERS: Filter[] = ['all', 'football', 'music', 'special_menu']

/** The agenda with the buttons that keep one kind of event. */
export function AgendaBoard({
  events,
  lang,
  now,
}: {
  events: AgendaEvent[] | null
  lang: Lang
  now: Date
}) {
  const text = TEXTS[lang].agenda
  const [filter, setFilter] = useState<Filter>('all')
  if (events === null) return <AgendaList events={null} lang={lang} now={now} />
  const isAll = filter === 'all'
  const shown = isAll ? events : events.filter((event) => event.category === filter)
  return (
    <div className="col agenda-board">
      <div className="chips" role="group" aria-label={text.filter}>
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            className={`chip${filter === name ? ' on' : ''}`}
            aria-pressed={filter === name}
            onClick={() => setFilter(name)}
          >
            {text.filters[name]}
          </button>
        ))}
      </div>
      <AgendaList
        events={shown}
        lang={lang}
        now={now}
        emptyText={isAll ? text.empty : text.noneInFilter}
      />
    </div>
  )
}
