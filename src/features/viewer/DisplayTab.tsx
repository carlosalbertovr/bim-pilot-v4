import {
  BoundingBoxIcon,
  CubeFocusIcon,
  CubeIcon,
  CubeTransparentIcon,
  PencilRulerIcon,
  SphereIcon,
  SunHorizonIcon,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { STYLES, type Style } from '@/engine/appearance'
import { useMessages } from '@/features/preferences/messages'
import { ColorBy } from './ColorBy'
import { useViewer } from './store'

const ICONS: Record<Style, typeof CubeIcon> = {
  shaded: SphereIcon,
  edges: CubeIcon,
  shadows: SunHorizonIcon,
  conceptual: CubeFocusIcon,
  hiddenLine: PencilRulerIcon,
  xray: CubeTransparentIcon,
  wireframe: BoundingBoxIcon,
}

/** How the 3D model is drawn. Plans always look like a drawing, so choosing here returns to 3D. */
export function DisplayTab() {
  const t = useMessages()
  const ready = useViewer((state) => state.status === 'ready')
  const isPlan = useViewer((state) => state.storeyId !== null)
  const current = useViewer((state) => state.style)
  const setStyle = useViewer((state) => state.setStyle)

  return (
    <>
      <ul>
        {STYLES.map((style) => {
          const Icon = ICONS[style]
          const isCurrent = !isPlan && style === current
          const { name, help } = t.styles[style]
          return (
            <li key={style}>
              <Button
                variant={isCurrent ? 'secondary' : 'ghost'}
                disabled={!ready}
                aria-pressed={isCurrent}
                onClick={() => setStyle(style)}
                className="h-auto w-full justify-start gap-2.5 py-1.5 text-left aria-pressed:[&_svg]:text-brand [&_svg]:text-muted-foreground"
              >
                <Icon className="size-5" />
                <span className="min-w-0">
                  <span className="block">{name}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{help}</span>
                </span>
              </Button>
            </li>
          )
        })}
      </ul>
      <ColorBy />
    </>
  )
}
