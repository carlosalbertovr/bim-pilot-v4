import {
  AngleIcon,
  ArrowUUpLeftIcon,
  CheckIcon,
  PolygonIcon,
  RulerIcon,
  TrashIcon,
  XIcon,
} from '@phosphor-icons/react'
import { Hint } from '@/components/Hint'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { POINTS_NEEDED, type MeasureKind } from '@/engine/measure'
import { useMessages } from '@/features/preferences/messages'
import { useViewer } from './store'

const ICONS = { length: RulerIcon, area: PolygonIcon, angle: AngleIcon }
const KINDS = Object.keys(ICONS) as MeasureKind[]

/** Choosing a kind starts measuring. The button then shows what is being measured. */
export function MeasureMenu({ className }: { className: string }) {
  const t = useMessages()
  const ready = useViewer((state) => state.status === 'ready')
  const isMeasuring = useViewer((state) => state.tool === 'measure')
  const kind = useViewer((state) => state.measureKind)
  const points = useViewer((state) => state.draft.length)
  const hasSaved = useViewer((state) =>
    state.measurements.some((item) => item.storeyId === state.storeyId),
  )
  const { setTool, setMeasureKind, undoPoint, finishArea, clearMeasurements } = useViewer.getState()
  const Icon = isMeasuring ? ICONS[kind] : RulerIcon
  const label = isMeasuring ? `${t.measure}: ${t.measureKinds[kind]}` : t.measure

  function start(next: MeasureKind) {
    if (isMeasuring && next === kind) return
    setTool('measure')
    setMeasureKind(next)
  }

  return (
    <DropdownMenu>
      <Hint label={label}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            disabled={!ready}
            data-active={isMeasuring}
            aria-label={label}
            className={className}
          >
            <Icon />
          </Button>
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent side="top" sideOffset={10} className="w-52">
        <DropdownMenuRadioGroup
          value={isMeasuring ? kind : ''}
          onValueChange={(value) => start(value as MeasureKind)}
        >
          {KINDS.map((kind) => {
            const Icon = ICONS[kind]
            return (
              <DropdownMenuRadioItem key={kind} value={kind} className="pointer-coarse:min-h-11">
                <Icon />
                {t.measureKinds[kind]}
                <DropdownMenuShortcut className="tracking-normal">{t.measurePoints[kind]}</DropdownMenuShortcut>
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>
        {(isMeasuring || hasSaved) && <DropdownMenuSeparator />}
        {points > 0 && kind === 'area' && (
          <DropdownMenuItem
            disabled={points < POINTS_NEEDED.area}
            onSelect={finishArea}
            className="pointer-coarse:min-h-11"
          >
            <CheckIcon />
            {t.finishArea}
          </DropdownMenuItem>
        )}
        {points > 0 && (
          <DropdownMenuItem onSelect={undoPoint} className="pointer-coarse:min-h-11">
            <ArrowUUpLeftIcon />
            {t.undoPoint}
          </DropdownMenuItem>
        )}
        {isMeasuring && (
          <DropdownMenuItem onSelect={() => setTool(null)} className="pointer-coarse:min-h-11">
            <XIcon />
            {t.stopMeasuring}
            <DropdownMenuShortcut className="tracking-normal">Esc</DropdownMenuShortcut>
          </DropdownMenuItem>
        )}
        {hasSaved && (
          <DropdownMenuItem
            variant="destructive"
            onSelect={clearMeasurements}
            className="pointer-coarse:min-h-11"
          >
            <TrashIcon />
            {t.clearMeasures}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
