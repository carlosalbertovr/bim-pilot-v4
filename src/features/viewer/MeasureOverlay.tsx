import { XIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useState, type RefObject } from 'react'
import { measure, type MeasureKind, type Point } from '@/engine/measure'
import type { Snap } from '@/engine/snap'
import type { Viewer } from '@/engine/Viewer'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { formatMeasure } from './measureText'
import { useViewer } from './store'

type Pixel = { x: number; y: number }

interface Shape {
  id: string
  kind: MeasureKind
  number: number
  pixels: Pixel[]
  text: string
  isDraft: boolean
}

/** How near, in pixels, a click has to be to the first point to close an area. */
const CLOSE = 12

/** Lines and values over the canvas. Each value has a button to delete its measurement. */
export function MeasureOverlay({ engine }: { engine: RefObject<Viewer | null> }) {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const removeMeasurement = useViewer((state) => state.removeMeasurement)
  const storeyId = useViewer((state) => state.storeyId)
  const kind = useViewer((state) => state.measureKind)
  const measurements = useViewer((state) => state.measurements)
  const draft = useViewer((state) => state.draft)
  const [hover, setHover] = useState<Snap | null>(null)
  const [drawing, setDrawing] = useState<{ shapes: Shape[]; cursor: Pixel | null; start: Pixel | null }>({
    shapes: [],
    cursor: null,
    start: null,
  })

  const items = useMemo(() => {
    const saved = measurements
      .filter((item) => item.storeyId === storeyId)
      .map((item) => ({ ...item, isDraft: false }))
    const points = hover && draft.length ? [...draft, hover.point] : draft
    return points.length ? [...saved, { id: 'draft', kind, number: 0, points, isDraft: true }] : saved
  }, [measurements, storeyId, draft, hover, kind])

  useEffect(() => {
    const viewer = engine.current
    if (!viewer) return
    const draw = () => {
      const shapes = items.flatMap(({ id, kind, number, points, isDraft }): Shape[] => {
        const pixels = points.map((point: Point) => viewer.project(point))
        if (pixels.some((pixel) => !pixel)) return []
        const value = measure(kind, points)
        const text = value ? formatMeasure(kind, value, locale) : ''
        return [{ id, kind, number, pixels: pixels as Pixel[], text, isDraft }]
      })
      setDrawing({
        shapes,
        cursor: hover && viewer.project(hover.point),
        start: draft.length ? viewer.project(draft[0]) : null,
      })
    }
    draw()
    return viewer.followCamera(draw)
  }, [engine, items, hover, draft, locale])

  useEffect(() => {
    const viewer = engine.current
    if (!viewer) return
    return viewer.startMeasuring({
      onHover: setHover,
      onPoint: ({ point }) => {
        const { draft, measureKind, addPoint, finishArea } = useViewer.getState()
        const first = draft.length >= 3 && viewer.project(draft[0])
        const last = viewer.project(point)
        const closes = first && last && Math.hypot(first.x - last.x, first.y - last.y) <= CLOSE
        if (measureKind === 'area' && closes) finishArea()
        else addPoint(point)
      },
    })
  }, [engine])

  const { shapes, cursor, start } = drawing
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-brand">
      {/* The halo keeps the lines visible on the model, which is light in both themes. */}
      <svg
        aria-hidden
        className="absolute inset-0 size-full [filter:drop-shadow(0_0_1px_var(--background))_drop-shadow(0_0_1px_var(--background))]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        {shapes.map((shape) => (
          <Lines key={shape.id} {...shape} />
        ))}
        {start && kind === 'area' && draft.length >= 3 && (
          <circle cx={start.x} cy={start.y} r="6" className="fill-background" />
        )}
        {cursor && hover && <Cursor {...cursor} to={hover.to} />}
      </svg>
      {shapes.map(({ id, kind, number, pixels, text, isDraft }) => {
        if (!text) return null
        const { x, y } = labelPosition(kind, pixels)
        return (
          <div
            key={id}
            style={{ transform: `translate(${x}px, ${y}px) translate(-50%, -50%)` }}
            className="absolute top-0 left-0 flex h-6 items-center rounded-md bg-brand text-xs font-medium whitespace-nowrap text-brand-foreground shadow-sm pointer-coarse:h-8"
          >
            <span className={isDraft ? 'px-2' : 'pl-2'}>{text}</span>
            {!isDraft && (
              <button
                type="button"
                onClick={() => removeMeasurement(id)}
                aria-label={t.removeMeasure(`${t.measureKinds[kind]} ${number}`)}
                className="pointer-events-auto grid h-full w-6 place-items-center rounded-md outline-none hover:bg-brand-foreground/20 focus-visible:ring-2 focus-visible:ring-brand-foreground focus-visible:ring-inset pointer-coarse:w-9"
              >
                <XIcon className="size-3" />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Lines({ kind, pixels, isDraft }: Shape) {
  const path = pixels.map(({ x, y }) => `${x},${y}`).join(' ')
  if (kind === 'area' && pixels.length > 2) {
    return <polygon points={path} fill="currentColor" fillOpacity="0.15" strokeDasharray={isDraft ? '6 4' : undefined} />
  }
  return (
    <>
      <polyline points={path} strokeDasharray={isDraft ? '6 4' : undefined} />
      {kind === 'length' && pixels.length === 2 ? (
        <Ticks from={pixels[0]} to={pixels[1]} />
      ) : (
        pixels.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r="2" fill="currentColor" />)
      )}
    </>
  )
}

/** Short strokes across each end, as on a dimension line. */
function Ticks({ from, to }: { from: Pixel; to: Pixel }) {
  const { x, y } = across(from, to)
  return [from, to].map((end, i) => (
    <line key={i} x1={end.x - x * 7} y1={end.y - y * 7} x2={end.x + x * 7} y2={end.y + y * 7} />
  ))
}

/** Square on a corner, circle on an edge and a dot on a surface. */
function Cursor({ x, y, to }: Pixel & { to: Snap['to'] }) {
  if (to === 'corner') return <rect x={x - 6} y={y - 6} width="12" height="12" className="fill-background/60" />
  return <circle cx={x} cy={y} r={to === 'edge' ? 6 : 2.5} className={to === 'edge' ? 'fill-background/60' : 'fill-brand'} />
}

function across(from: Pixel, to: Pixel): Pixel {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  return { x: -(to.y - from.y) / length, y: (to.x - from.x) / length }
}

function labelPosition(kind: MeasureKind, pixels: Pixel[]): Pixel {
  if (kind === 'length') {
    const [from, to] = pixels
    const side = across(from, to)
    // Always to the right of the line or below it, further out when the text lies along its side.
    const sign = side.x > 0.01 || (Math.abs(side.x) <= 0.01 && side.y > 0) ? 1 : -1
    const away = 20 + 26 * Math.abs(side.x)
    return {
      x: (from.x + to.x) / 2 + side.x * sign * away,
      y: (from.y + to.y) / 2 + side.y * sign * away,
    }
  }
  if (kind === 'angle') {
    const [a, vertex, b] = pixels
    const toA = across(vertex, a)
    const toB = across(vertex, b)
    // `across` turns both directions a quarter, so turning the sum back gives the bisector.
    const [x, y] = [toA.y + toB.y, -(toA.x + toB.x)]
    const length = Math.hypot(x, y) || 1
    return { x: vertex.x + (x / length) * 44, y: vertex.y + (y / length) * 44 }
  }
  return {
    x: pixels.reduce((sum, { x }) => sum + x, 0) / pixels.length,
    y: pixels.reduce((sum, { y }) => sum + y, 0) / pixels.length,
  }
}
