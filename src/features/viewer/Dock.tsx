import {
  CornersOutIcon,
  CubeIcon,
  EyeIcon,
  EyeSlashIcon,
  GridFourIcon,
  PerspectiveIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { cn } from 'cn'
import type { ComponentProps } from 'react'
import { SectionIcon } from '@/components/icons/SectionIcon'
import { Button } from '@/components/ui/button'
import { Hint } from '@/components/Hint'
import { Separator } from '@/components/ui/separator'
import { Toggle } from '@/components/ui/toggle'
import type { StandardView } from '@/engine/framing'
import { isEverythingVisible } from '@/engine/visibility'
import { useMessages } from '@/features/preferences/messages'
import { MeasureMenu } from './MeasureMenu'
import { useViewer } from './store'
import { ViewsMenu } from './ViewsMenu'

interface Camera {
  onFit: () => void
  onLook: (view: StandardView) => void
}

/** Toolbar at the bottom centre. The sections notice appears just above it. */
export function Dock(camera: Camera) {
  const isPanelOpen = useViewer((state) => state.isPanelOpen)

  return (
    <div
      data-dock
      className={cn(
        'flex flex-col items-center gap-2 lg:absolute lg:inset-x-0 lg:bottom-3',
        // Without room for both, it is centred beside the panel.
        isPanelOpen && 'lg:max-xl:left-83',
      )}
    >
      <HiddenNotice />
      <SectionsNotice />
      <Toolbar {...camera} />
    </div>
  )
}

function Bar({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'pointer-events-auto flex max-w-full items-center gap-1 rounded-xl border bg-popover p-1 shadow-md',
        className,
      )}
      {...props}
    />
  )
}

const active =
  'data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary/90 data-[active=true]:aria-expanded:bg-primary data-[active=true]:aria-expanded:text-primary-foreground size-9 px-0 pointer-coarse:h-10 pointer-coarse:w-11'

function Toolbar({ onFit, onLook }: Camera) {
  const t = useMessages()
  const ready = useViewer((state) => state.status === 'ready')
  const isPlan = useViewer((state) => state.storeyId !== null)
  const tool = useViewer((state) => state.tool)
  const grid = useViewer((state) => state.grid)
  const isOrthographic = useViewer((state) => state.isOrthographic)
  const projection = isOrthographic ? t.toPerspective : t.toOrthographic
  const { setTool, setStorey, toggleProjection, toggleGrid } = useViewer.getState()

  // A tooltip on a toggle takes over its data-state, so the active look has its own attribute.
  return (
    <Bar role="toolbar" aria-label={t.tools}>
      {isPlan && (
        <>
          <Hint label={t.backTo3d}>
            <Button variant="ghost" onClick={() => setStorey(null)} aria-label={t.backTo3d} className={active}>
              <CubeIcon />
            </Button>
          </Hint>
          <Divider />
        </>
      )}
      <MeasureMenu className={active} />
      <Hint label={t.sectionHelp}>
        <Toggle
          disabled={!ready}
          pressed={tool === 'section'}
          data-active={tool === 'section'}
          onPressedChange={(on) => setTool(on ? 'section' : null)}
          aria-label={t.section}
          className={active}
        >
          <SectionIcon />
        </Toggle>
      </Hint>
      <Divider />
      {!isPlan && (
        <Hint label={projection}>
          <Button variant="ghost" disabled={!ready} onClick={toggleProjection} aria-label={projection} className={active}>
            {isOrthographic ? <PerspectiveIcon /> : <CubeIcon />}
          </Button>
        </Hint>
      )}
      {!isPlan && <ViewsMenu className={active} onLook={onLook} />}
      <Hint label={t.fit}>
        <Button variant="ghost" disabled={!ready} onClick={onFit} aria-label={t.fit} className={active}>
          <CornersOutIcon />
        </Button>
      </Hint>
      <Hint label={t.grid}>
        <Toggle
          disabled={!ready}
          pressed={grid}
          data-active={grid}
          onPressedChange={toggleGrid}
          aria-label={t.grid}
          className={active}
        >
          <GridFourIcon />
        </Toggle>
      </Hint>
    </Bar>
  )
}

const Divider = () => <Separator orientation="vertical" className="my-1 h-auto self-stretch" />

/** Stays while something is hidden, so that nobody thinks it is missing. */
function HiddenNotice() {
  const t = useMessages()
  const visibility = useViewer((state) => state.visibility)
  const showAll = useViewer((state) => state.showAll)
  if (isEverythingVisible(visibility)) return null

  return (
    <Bar className="animate-in fade-in-0 slide-in-from-bottom-2 gap-2 pl-3">
      <EyeSlashIcon className="size-4 text-brand" />
      <span role="status" className="mr-2 font-medium">
        {visibility.isolated ? t.isolatedView : t.hiddenElements}
      </span>
      <Button variant="outline" size="sm" onClick={showAll} className="pointer-coarse:h-10">
        <EyeIcon />
        {t.showAll}
      </Button>
    </Bar>
  )
}

/** Stays while there are sections, because they change what the building looks like. */
function SectionsNotice() {
  const t = useMessages()
  const count = useViewer((state) => state.sections.length)
  const isPlan = useViewer((state) => state.storeyId !== null)
  const areHidden = useViewer((state) => state.areSectionsHidden)
  const { toggleSections, clearSections } = useViewer.getState()
  if (!count || isPlan) return null

  return (
    <Bar className="animate-in fade-in-0 slide-in-from-bottom-2 gap-2 pl-3">
      <SectionIcon className="size-4 text-brand" />
      <span role="status" className="mr-2 font-medium">{t.sectionCount(count)}</span>
      <Button variant="outline" size="sm" onClick={toggleSections} className="pointer-coarse:h-10">
        {areHidden ? <EyeIcon /> : <EyeSlashIcon />}
        {areHidden ? t.showSections : t.hideSections}
      </Button>
      <Button variant="destructive" size="sm" onClick={clearSections} className="pointer-coarse:h-10">
        <TrashIcon />
        {t.clearSections}
      </Button>
    </Bar>
  )
}
