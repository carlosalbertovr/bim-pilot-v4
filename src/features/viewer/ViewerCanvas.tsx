import { cn } from 'cn'
import { Box, LayoutPanelLeft, Maximize, Ruler, SquareSplitVertical } from 'lucide-react'
import { useMemo, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { MeasureOverlay } from './MeasureOverlay'
import { project, storeysOf, useViewer, type StoreyMode } from './store'
import { tool } from './styles'
import { useEngine } from './useEngine'

export function ViewerCanvas() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const status = useViewer((state) => state.status)
  const isMeasuring = useViewer((state) => state.tool === 'measure')
  const container = useRef<HTMLDivElement>(null)
  const engine = useEngine(container)

  return (
    <section
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
      aria-busy={status === 'loading'}
    >
      <div
        ref={container}
        role="img"
        aria-label={t.canvas(project.name[locale])}
        className={cn(
          'absolute inset-0 touch-none transition-opacity duration-300',
          status !== 'ready' && 'pointer-events-none opacity-0',
        )}
      />
      {status === 'ready' && isMeasuring && <MeasureOverlay engine={engine} />}
      {status === 'loading' && <Loading />}
      {status === 'error' && <LoadError />}
      {status === 'ready' && <Toolbar onFit={() => void engine.current?.fit()} />}
    </section>
  )
}

function Toolbar({ onFit }: { onFit: () => void }) {
  const t = useMessages()
  const models = useViewer((state) => state.models)
  const storeyId = useViewer((state) => state.storeyId)
  const mode = useViewer((state) => state.mode)
  const active = useViewer((state) => state.tool)
  const cut = useViewer((state) => state.cut)
  const { setMode, setTool, removeCut } = useViewer.getState()
  const storey = useMemo(
    () => storeysOf(models).find(({ id }) => id === storeyId),
    [models, storeyId],
  )

  return (
    <div className="absolute bottom-4 left-4 flex gap-3 lg:bottom-6 lg:left-6">
      {storey && storey.isCut && (
        <ToggleGroup
          type="single"
          spacing={0}
          value={mode}
          onValueChange={(value) => value && setMode(value as StoreyMode)}
          aria-label={t.view}
          className="border border-foreground bg-background"
        >
          <ToggleGroupItem value="plan" className={tool}>
            <LayoutPanelLeft />
            {t.plan}
          </ToggleGroupItem>
          <ToggleGroupItem value="open" aria-label={t.openIn3d} className={tool}>
            <Box />
            <span className="lg:hidden">3D</span>
            <span className="hidden lg:inline">{t.openIn3d}</span>
          </ToggleGroupItem>
        </ToggleGroup>
      )}
      <div className="flex border border-foreground bg-background">
        <Toggle
          pressed={active === 'measure'}
          onPressedChange={(on) => setTool(on ? 'measure' : null)}
          aria-label={t.measure}
          className={tool}
        >
          <Ruler />
          <span className="hidden lg:inline">{t.measure}</span>
        </Toggle>
        {(!storey || storey.isCut) && (
          <Toggle
            pressed={active === 'cut'}
            onPressedChange={(on) => setTool(on ? 'cut' : null)}
            aria-label={t.cut}
            className={`${tool} border-l border-l-border`}
          >
            <SquareSplitVertical />
            <span className="hidden lg:inline">{t.cut}</span>
          </Toggle>
        )}
        <Button
          variant="ghost"
          onClick={onFit}
          aria-label={t.fit}
          className={`${tool} border-0 border-l border-l-border`}
        >
          <Maximize />
          <span className="hidden lg:inline">{t.fit}</span>
        </Button>
      </div>
      {/* The section stays when its tool closes, so there has to be a way out in sight. */}
      {!storey && cut && active !== 'cut' && (
        <Button
          variant="outline"
          onClick={removeCut}
          className="h-[46px] border-foreground px-3.5 dark:border-foreground dark:bg-background"
        >
          {t.removeCut}
        </Button>
      )}
    </div>
  )
}

function Loading() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const progress = useViewer((state) => state.progress)
  const label = t.loading(project.name[locale])

  return (
    <div className="absolute inset-0 grid place-content-center gap-3">
      <p className="flex w-60 justify-between">
        {label}
        <span>{new Intl.NumberFormat(locale, { style: 'percent' }).format(progress)}</span>
      </p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(progress * 100)}
        className="h-1 w-60 bg-border"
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
      <h2 className="text-xl font-bold">{t.loadError}</h2>
      <p className="max-w-sm text-muted-foreground">{t.loadErrorHelp}</p>
      <Button onClick={retry} className="mt-3 h-11 px-4">{t.retry}</Button>
    </div>
  )
}
