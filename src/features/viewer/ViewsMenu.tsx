import { VideoCameraIcon } from '@phosphor-icons/react'
import { Fragment } from 'react'
import { Hint } from '@/components/Hint'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { StandardView } from '@/engine/framing'
import { useMessages } from '@/features/preferences/messages'
import { useViewer } from './store'

const GROUPS: StandardView[][] = [
  ['isometric', 'top'],
  ['front', 'back', 'left', 'right'],
]

/** Moves the camera to a known side. They are drawings, so they have no perspective. */
export function ViewsMenu({ className, onLook }: { className: string; onLook: (view: StandardView) => void }) {
  const t = useMessages()
  const ready = useViewer((state) => state.status === 'ready')

  return (
    <DropdownMenu>
      <Hint label={t.views}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" disabled={!ready} aria-label={t.views} className={className}>
            <VideoCameraIcon />
          </Button>
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent side="top" align="center" sideOffset={10} className="w-48">
        {GROUPS.map((views, i) => (
          <Fragment key={i}>
            {i > 0 && <DropdownMenuSeparator />}
            {views.map((view) => (
              <DropdownMenuItem
                key={view}
                onSelect={() => {
                  useViewer.setState({ isOrthographic: true })
                  onLook(view)
                }}
                className="pointer-coarse:min-h-11"
              >
                {t.viewNames[view]}
              </DropdownMenuItem>
            ))}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
