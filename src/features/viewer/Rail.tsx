import { Button } from '@/components/ui/button'
import { Hint } from '@/components/Hint'
import { useMessages } from '@/features/preferences/messages'
import { useViewer } from './store'
import { PANEL_ID, railButtonId, TABS } from './tabs'

/** Chooses what the panel shows. The icon of the open one closes it. */
export function Rail() {
  const t = useMessages()
  const current = useViewer((state) => (state.isPanelOpen ? state.tab : null))
  const toggleTab = useViewer((state) => state.toggleTab)

  return (
    <nav
      aria-label={t.panel}
      className="flex shrink-0 justify-around gap-1 border-t bg-background p-1.5 lg:flex-col lg:justify-start lg:border-t-0 lg:border-r"
    >
      {TABS.map(({ tab, Icon }) => (
        <Hint key={tab} label={t.tabs[tab]} side="right">
          <Button
            id={railButtonId(tab)}
            variant="ghost"
            size="icon-lg"
            onClick={() => toggleTab(tab)}
            aria-label={t.tabs[tab]}
            aria-expanded={current === tab}
            aria-controls={current === tab ? PANEL_ID : undefined}
            className="text-muted-foreground pointer-coarse:h-11 pointer-coarse:w-14 [&_svg:not([class*='size-'])]:size-5"
          >
            <Icon />
          </Button>
        </Hint>
      ))}
    </nav>
  )
}
