import { XIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { useMessages } from '@/features/preferences/messages'
import { useViewer } from './store'
import { PANEL_ID, railButtonId, TABS } from './tabs'

export function Sidebar() {
  const t = useMessages()
  const tab = useViewer((state) => state.tab)
  const toggleTab = useViewer((state) => state.toggleTab)
  const { Content } = TABS.find((candidate) => candidate.tab === tab)!

  function close() {
    toggleTab(tab)
    // The button that was pressed disappears, so the keyboard goes back to the one that opened it.
    document.getElementById(railButtonId(tab))?.focus()
  }

  return (
    <aside
      id={PANEL_ID}
      data-sidebar
      aria-label={t.tabs[tab]}
      className="pointer-events-auto flex max-h-[42svh] min-h-0 flex-col rounded-xl border bg-popover shadow-md max-lg:h-[42svh] lg:absolute lg:top-3 lg:left-3 lg:max-h-[calc(100%-1.5rem)] lg:w-80"
    >
      <header className="flex shrink-0 items-center justify-between border-b py-1.5 pr-1.5 pl-4">
        <h2 className="font-semibold">{t.tabs[tab]}</h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={close}
          aria-label={t.closePanel}
          className="text-muted-foreground pointer-coarse:size-10"
        >
          <XIcon />
        </Button>
      </header>
      {/* The key returns the scroll to the top when the content changes. */}
      <div key={tab} className="flex min-h-0 flex-col overflow-y-auto p-1.5">
        <Content />
      </div>
    </aside>
  )
}
