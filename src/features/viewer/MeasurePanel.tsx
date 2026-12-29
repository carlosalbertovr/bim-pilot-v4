import { X } from 'lucide-react'
import { measure, POINTS_NEEDED, type MeasureKind } from '@/engine/measure'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { formatMeasure } from './measureText'
import { useViewer } from './store'
import { choice, choices, panelTitle } from './styles'

const KINDS: MeasureKind[] = ['length', 'area', 'angle']

export function MeasurePanel() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const kind = useViewer((state) => state.measureKind)
  const points = useViewer((state) => state.draft.length)
  const storeyId = useViewer((state) => state.storeyId)
  const all = useViewer((state) => state.measurements)
  const { setMeasureKind, undoPoint, finishArea, removeMeasurement, clearMeasurements } =
    useViewer.getState()
  const measurements = all.filter((item) => item.storeyId === storeyId)

  return (
    <>
      <h1 className={panelTitle}>{t.measure}</h1>
      <p className="mt-2 text-muted-foreground">{t.measureHelp[kind]}</p>
      <ToggleGroup
        type="single"
        spacing={0}
        value={kind}
        onValueChange={(value) => value && setMeasureKind(value as MeasureKind)}
        aria-label={t.measureKind}
        className={choices}
      >
        {KINDS.map((item) => (
          <ToggleGroupItem key={item} value={item} className={choice}>
            {t.measureKinds[item]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {points > 0 && (
        <div className="mt-3 flex gap-3">
          {kind === 'area' && (
            <Button onClick={finishArea} disabled={points < POINTS_NEEDED.area} className="h-11 px-3.5">
              {t.finishArea}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={undoPoint}
            className="h-11 border-foreground px-3.5 dark:border-foreground"
          >
            {t.undoPoint}
          </Button>
        </div>
      )}
      {measurements.length > 0 && (
        <>
          <ul className="mt-3" aria-live="polite">
            {measurements.map(({ id, kind, number, points }) => {
              const name = `${t.measureKinds[kind]} ${number}`
              return (
                <li key={id} className="flex min-h-11 items-center gap-1 border-b">
                  {name}
                  <span className="ml-auto font-bold">
                    {formatMeasure(kind, measure(kind, points), locale)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeMeasurement(id)}
                    aria-label={t.removeMeasure(name)}
                    className="-mr-3 size-11"
                  >
                    <X />
                  </Button>
                </li>
              )
            })}
          </ul>
          <Button variant="ghost" onClick={clearMeasurements} className="mt-3 -ml-3 h-11 px-3 text-[15px] font-bold">
            {t.clearMeasures}
          </Button>
        </>
      )}
    </>
  )
}
