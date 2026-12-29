import { CubeIcon, StackSimpleIcon } from '@phosphor-icons/react'
import { useMemo, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { formatElevation, useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { storeysOf, useViewer } from './store'

export function NavigationTab() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const models = useViewer((state) => state.models)
  const current = useViewer((state) => state.storeyId)
  const setStorey = useViewer((state) => state.setStorey)
  const storeys = useMemo(() => storeysOf(models), [models])

  return (
    <nav aria-label={t.tabs.navigation}>
      <Place isCurrent={current === null} onClick={() => setStorey(null)}>
        <CubeIcon />
        {t.model3d}
      </Place>
      <h3 className="px-2.5 pt-3 pb-1 text-xs font-medium text-muted-foreground">{t.levels}</h3>
      <ul>
        {storeys.map(({ id, name, elevation }) => (
          <li key={id}>
            <Place isCurrent={current === id} onClick={() => setStorey(id)}>
              <StackSimpleIcon />
              <span className="truncate">{name}</span>
              <span className="ml-auto font-normal text-muted-foreground">
                {formatElevation(elevation, locale)}
              </span>
            </Place>
          </li>
        ))}
      </ul>
      <p className="px-2.5 pt-2 pb-1 text-xs text-muted-foreground">{t.levelsHelp}</p>
    </nav>
  )
}

function Place({ isCurrent, ...props }: ComponentProps<typeof Button> & { isCurrent: boolean }) {
  const ready = useViewer((state) => state.status === 'ready')
  return (
    <Button
      variant={isCurrent ? 'secondary' : 'ghost'}
      disabled={!ready}
      aria-current={isCurrent ? 'true' : undefined}
      className="w-full justify-start gap-2 aria-[current]:[&_svg]:text-brand pointer-coarse:h-11 [&_svg]:text-muted-foreground"
      {...props}
    />
  )
}
