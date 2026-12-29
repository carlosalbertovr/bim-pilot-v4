import { FlipHorizontal2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatElevation, useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { cutRange, type CutDirection } from './cuts'
import { formatMeasure } from './measureText'
import { useViewer } from './store'
import { CUT_ABOVE_FLOOR, type ViewerStorey } from './storeys'
import { choice, choices, panelTitle } from './styles'

const DIRECTIONS: CutDirection[] = ['longitudinal', 'transversal', 'horizontal']
const outline = 'h-11 border-foreground px-3.5 dark:border-foreground'

export function CutPanel({ storey }: { storey?: ViewerStorey }) {
  const t = useMessages()
  return (
    <>
      <h1 className={panelTitle}>{t.cut}</h1>
      <p className="mt-2 text-muted-foreground">
        {storey ? t.cutStoreyHelp(storey.name) : t.cutBuildingHelp}
      </p>
      {storey ? <StoreyCut storey={storey} /> : <BuildingCut />}
    </>
  )
}

function BuildingCut() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const cut = useViewer((state) => state.cut)
  const bounds = useViewer((state) => state.bounds)
  const { setCutDirection, changeCut, removeCut } = useViewer.getState()
  if (!cut || !bounds) return null

  const isHorizontal = cut.direction === 'horizontal'
  return (
    <>
      <ToggleGroup
        type="single"
        spacing={0}
        value={cut.direction}
        onValueChange={(value) => value && setCutDirection(value as CutDirection)}
        aria-label={t.cutDirection}
        className={choices}
      >
        {DIRECTIONS.map((direction) => (
          <ToggleGroupItem key={direction} value={direction} className={choice}>
            {t.cutDirections[direction]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Position
        label={isHorizontal ? t.height : t.position}
        text={isHorizontal ? formatElevation(cut.at, locale) : formatMeasure('length', cut.at, locale)}
        range={cutRange(cut.direction, bounds)}
        value={cut.at}
        onChange={(at) => changeCut({ at })}
      />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          variant="outline"
          onClick={() => changeCut({ flipped: !cut.flipped })}
          className={`${outline} gap-2`}
        >
          <FlipHorizontal2 className={isHorizontal ? undefined : 'rotate-90'} />
          {t.flipCut}
        </Button>
        <Button variant="outline" onClick={removeCut} className={outline}>
          {t.removeCut}
        </Button>
      </div>
    </>
  )
}

function StoreyCut({ storey }: { storey: ViewerStorey }) {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const height = useViewer((state) => state.cutHeights[storey.id])
  const { setCutHeight } = useViewer.getState()
  const usual = formatMeasure('length', CUT_ABOVE_FLOOR, locale)

  return (
    <>
      <Position
        label={t.aboveFloor}
        text={formatMeasure('length', height ?? CUT_ABOVE_FLOOR, locale)}
        range={[0.2, Math.max(2, Math.floor(storey.height * 10 - 1) / 10)]}
        value={height ?? CUT_ABOVE_FLOOR}
        onChange={(value) => setCutHeight(storey.id, value)}
      />
      {height !== undefined && height !== CUT_ABOVE_FLOOR && (
        <Button variant="outline" onClick={() => setCutHeight(storey.id, null)} className={`${outline} mt-6`}>
          {t.resetCut(usual)}
        </Button>
      )}
    </>
  )
}

interface PositionProps {
  label: string
  text: string
  range: [min: number, max: number]
  value: number
  onChange: (value: number) => void
}

function Position({ label, text, range: [min, max], value, onChange }: PositionProps) {
  return (
    <div className="mt-6">
      <p className="flex justify-between gap-4">
        {label}
        <span className="font-bold">{text}</span>
      </p>
      <Slider
        aria-label={label}
        aria-valuetext={text}
        min={min}
        max={max}
        step={0.1}
        value={[value]}
        // Steps of 0.1 leave decimals like 1.2000000000000002.
        onValueChange={([next]) => onChange(Number(next.toFixed(1)))}
        className="mt-1 h-11"
      />
    </div>
  )
}
