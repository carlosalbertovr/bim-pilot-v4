import { cn } from 'cn'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { Dock } from './Dock'
import { ElementMenu } from './ElementMenu'
import { MeasureOverlay } from './MeasureOverlay'
import { Rail } from './Rail'
import { SectionMarkers } from './SectionMarkers'
import { Sidebar } from './Sidebar'
import { project, useViewer } from './store'
import { useEngine } from './useEngine'

/** The model fills the screen and the interface floats over it. */
export function ViewerScreen() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const status = useViewer((state) => state.status)
  const tool = useViewer((state) => state.tool)
  const isPanelOpen = useViewer((state) => state.isPanelOpen)
  const container = useRef<HTMLDivElement>(null)
  const engine = useEngine(container)

  return (
    <div className="flex min-h-0 flex-1 max-lg:flex-col-reverse">
      {status !== 'error' && <Rail />}
      <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-viewport" aria-busy={status === 'loading'}>
        <div
          ref={container}
          role="img"
          aria-label={t.canvas(project.name[locale])}
          className={cn(
            'absolute inset-0 touch-none transition-opacity duration-300',
            status !== 'ready' && 'pointer-events-none opacity-0',
          )}
        />
        {status === 'ready' && tool === 'measure' && <MeasureOverlay engine={engine} />}
        {status === 'ready' && tool === 'section' && <SectionMarkers engine={engine} />}
        {status === 'ready' && <ElementMenu />}
        {status === 'loading' && <Loading />}
        {status === 'error' && <LoadError />}
        {/* On small screens the panel sits under the tools; on large ones, at the left. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end gap-2 p-2 lg:p-3">
          {status !== 'error' && (
            <Dock
              onFit={() => void engine.current?.fit()}
              onLook={(view) => void engine.current?.lookFrom(view)}
            />
          )}
          {status !== 'error' && isPanelOpen && <Sidebar />}
        </div>
      </main>
    </div>
  )
}

function Loading() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const progress = useViewer((state) => state.progress)
  const label = t.loading(project.name[locale])

  return (
    <div className="absolute inset-0 grid place-content-center gap-2 max-lg:pb-[42svh]">
      <p className="flex w-56 justify-between">
        {label}
        <span className="text-muted-foreground">
          {new Intl.NumberFormat(locale, { style: 'percent' }).format(progress)}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(progress * 100)}
        className="h-1 w-56 overflow-hidden rounded-full bg-foreground/15"
      >
        <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  )
}

function LoadError() {
  const t = useMessages()
  const retry = useViewer((state) => state.retry)

  return (
    <div role="alert" className="absolute inset-0 grid place-content-center justify-items-start gap-2 p-6">
      <h2 className="text-base font-semibold">{t.loadError}</h2>
      <p className="max-w-sm text-muted-foreground">{t.loadErrorHelp}</p>
      <Button onClick={retry} className="mt-2">{t.retry}</Button>
    </div>
  )
}
