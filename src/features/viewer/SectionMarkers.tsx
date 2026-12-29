import { FlipHorizontalIcon, TrashIcon } from '@phosphor-icons/react'
import { useEffect, useState, type RefObject } from 'react'
import { Button } from '@/components/ui/button'
import type { Insets } from '@/engine/framing'
import type { Viewer } from '@/engine/Viewer'
import { useMessages } from '@/features/preferences/messages'
import { useViewer } from './store'

/** Pixels from the arrow to the corner of the buttons, so that they never cover it. */
const GAP = 18

type Place = ReturnType<Viewer['sectionPlace']>

/** A length kept between two margins of the canvas. `100%` is the size of the label itself. */
const within = (start: number, value: string, size: string, end: number) =>
  `clamp(${start + 8}px, ${value}, calc(${size} - 100% - ${end + 8}px))`

/** A number next to the arrow of each section. The active one also shows its actions. */
export function SectionMarkers({ engine }: { engine: RefObject<Viewer | null> }) {
  const t = useMessages()
  const sections = useViewer((state) => state.sections)
  const active = useViewer((state) => state.activeSection)
  const { activateSection, removeSection } = useViewer.getState()
  const [places, setPlaces] = useState<Record<string, Place>>({})
  const [insets, setInsets] = useState<Insets>({ top: 0, right: 0, bottom: 0, left: 0 })

  useEffect(() => {
    const viewer = engine.current
    if (!viewer) return
    const place = () => {
      setPlaces(Object.fromEntries(sections.map((id) => [id, viewer.sectionPlace(id)])))
      setInsets(viewer.getInsets())
    }
    place()
    return viewer.followCamera(place)
  }, [engine, sections])

  return (
    <div className="@container-size pointer-events-none absolute inset-0 overflow-hidden">
      {sections.map((id, i) => {
        const place = places[id]
        if (!place) return null
        const isActive = id === active
        const x = place.side === 'left' ? `calc(${place.x - GAP}px - 100%)` : `${place.x + GAP}px`
        return (
          <div
            key={id}
            role="group"
            aria-label={t.sectionName(i + 1)}
            style={{
              transform: `translate(${within(insets.left, x, '100cqw', insets.right)}, ${within(insets.top, `${place.y + GAP}px`, '100cqh', insets.bottom)})`,
            }}
            className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1 rounded-lg border bg-popover p-0.5 shadow-md ${isActive ? 'z-10' : ''}`}
          >
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={isActive}
              aria-label={t.sectionName(i + 1)}
              onClick={() => activateSection(id)}
              className="min-w-7 text-brand pointer-coarse:h-10 pointer-coarse:min-w-10"
            >
              {i + 1}
            </Button>
            {isActive && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void engine.current?.flipSection(id)}
                  className="pointer-coarse:h-10"
                >
                  <FlipHorizontalIcon />
                  {t.flipSection}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeSection(id)}
                  aria-label={t.removeSection}
                  title={t.removeSection}
                  className="pointer-coarse:size-10"
                >
                  <TrashIcon />
                </Button>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
