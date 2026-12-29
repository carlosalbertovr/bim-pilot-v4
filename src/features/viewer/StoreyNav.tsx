import { cn } from 'cn'
import { useMemo } from 'react'
import { useMessages } from '@/features/preferences/messages'
import { storeysOf, useViewer } from './store'

export function StoreyNav() {
  const t = useMessages()
  const models = useViewer((state) => state.models)
  const current = useViewer((state) => state.storeyId)
  const ready = useViewer((state) => state.status === 'ready')
  const setStorey = useViewer((state) => state.setStorey)
  const storeys = useMemo(() => storeysOf(models), [models])

  return (
    <nav aria-label={t.levels} className="flex overflow-x-auto [scrollbar-width:none]">
      {[{ id: null, name: t.building }, ...storeys].map(({ id, name }) => (
        <button
          key={id ?? 'building'}
          type="button"
          disabled={!ready}
          aria-current={current === id ? 'true' : undefined}
          onClick={(event) => {
            setStorey(id)
            event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' })
          }}
          className={cn(
            'h-12 shrink-0 px-4 whitespace-nowrap outline-none lg:h-16',
            'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            'transition-[color,box-shadow] duration-150 enabled:hover:text-primary disabled:text-muted-foreground',
            'aria-[current]:font-bold aria-[current]:text-primary aria-[current]:shadow-[inset_0_-4px_var(--primary)]',
          )}
        >
          {/* The hidden bold copy reserves its width, so tabs do not shift when selected. */}
          <span className="grid">
            <span className="col-start-1 row-start-1">{name}</span>
            <span aria-hidden className="invisible col-start-1 row-start-1 font-bold">{name}</span>
          </span>
        </button>
      ))}
    </nav>
  )
}
