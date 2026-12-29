import { EyeSlashIcon, PaletteIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef } from 'react'
import { isVisible } from '@/engine/visibility'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { cn } from '@/lib/utils'
import {
  COLOR_PROPERTIES,
  colorGroups,
  NO_DATA,
  OTHER,
  type ColorGroup,
  type ColorProperty,
  type KindGroup,
} from './coloring'
import { ListError } from './ListError'
import { OptionMenu } from './OptionMenu'
import { RowActions } from './RowActions'
import { project, storeyNames, useViewer } from './store'
import { useActiveElements } from './useActiveElements'

const MODEL_COLORS = 'model'

/** Colours the 3D model by a property. Like the styles, choosing one returns to 3D. */
export function ColorBy() {
  const t = useMessages()
  const isPlan = useViewer((state) => state.storeyId !== null)
  const colorBy = useViewer((state) => state.colorBy)
  const setColorBy = useViewer((state) => state.setColorBy)
  const current = isPlan ? null : colorBy

  return (
    <section aria-label={t.colorBy} className="mt-1.5 border-t pt-1.5">
      <OptionMenu
        label={t.colorBy}
        icon={<PaletteIcon className={current ? 'text-brand' : 'text-muted-foreground'} />}
        value={current ?? MODEL_COLORS}
        options={[
          { value: MODEL_COLORS, name: t.modelColors },
          ...COLOR_PROPERTIES.map((value) => ({ value, name: t.propertyNames[value] })),
        ]}
        onChange={(value) => setColorBy(value === MODEL_COLORS ? null : value)}
      />
      {current && <Legend property={current} />}
    </section>
  )
}

function Legend({ property }: { property: ColorProperty }) {
  const t = useMessages()
  const number = new Intl.NumberFormat(usePreferences((state) => state.locale))
  const visibility = useViewer((state) => state.visibility)
  const openMenu = useViewer((state) => state.openMenu)
  const { elements, pending, failed } = useActiveElements()
  const groups = useMemo(() => colorGroups(property, elements, project.models), [property, elements])
  const list = useRef<HTMLUListElement>(null)
  const isShown = groups.length > 0

  // It is below the styles, so it may be out of sight.
  useEffect(() => {
    if (isShown) list.current?.scrollIntoView({ block: 'nearest' })
  }, [property, isShown])

  function label({ value, only }: ColorGroup) {
    if (value === NO_DATA) return t.noData
    if (value === OTHER) return property === 'material' && only ? only : t.otherValues[property]
    switch (property) {
      case 'kind': return t.kindGroups[value as KindGroup]
      case 'storey': return storeyNames.get(value)
      case 'exterior': return value === 'true' ? t.exterior : t.interior
      case 'material': return value
    }
  }

  return (
    <>
      <p role="status" className={cn('px-2.5 pt-2 text-xs text-muted-foreground', !pending && 'sr-only')}>
        {pending ? t.listLoading : ''}
      </p>
      <ul ref={list} aria-label={t.legend} className="pt-1 text-[0.8125rem] leading-5">
        {groups.map((group) => {
          const { value, color, count, refs } = group
          const name = label(group)
          const isHidden = !refs.some((ref) => isVisible(visibility, ref))
          return (
            <li
              key={value}
              onContextMenu={(event) => {
                event.preventDefault()
                openMenu({ x: event.clientX, y: event.clientY }, refs)
              }}
              className={cn(
                'group relative flex min-h-7 items-center gap-2 rounded-md bg-popover py-1 pr-2 pl-2.5 hover:bg-muted pointer-coarse:min-h-11',
                isHidden && 'text-muted-foreground',
              )}
            >
              <span
                aria-hidden
                style={{ backgroundColor: color }}
                className={cn('size-3 shrink-0 rounded-[3px] ring-1 ring-foreground/15 ring-inset', isHidden && 'opacity-40')}
              />
              <span title={name} className="min-w-0 flex-1 truncate">
                {name}
                {isHidden && <span className="sr-only"> ({t.hiddenRow})</span>}
              </span>
              {isHidden && <EyeSlashIcon aria-hidden className="size-4 shrink-0" />}
              <span className="text-muted-foreground">{number.format(count)}</span>
              <RowActions
                getRefs={() => refs}
                isHidden={isHidden}
                subject={name}
                onMenu={(button) => {
                  const { left, bottom } = button.getBoundingClientRect()
                  openMenu({ x: left, y: bottom }, refs)
                }}
              />
            </li>
          )
        })}
      </ul>
      <ListError failed={failed} />
    </>
  )
}
