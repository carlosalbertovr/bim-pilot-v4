import { DotsThreeIcon, EyeIcon, EyeSlashIcon, SelectionIcon } from '@phosphor-icons/react'
import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import type { ElementRef } from '@/engine/Viewer'
import { useMessages } from '@/features/preferences/messages'
import { cn } from '@/lib/utils'
import { useViewer } from './store'

interface Props {
  /** Called on use, because listing the elements of a big group takes a while. */
  getRefs: () => ElementRef[]
  isHidden: boolean
  /** Names what the buttons act on, where the row does not. */
  subject?: string
  /** Out of the Tab order in the tree, whose rows have the same actions in their menu. */
  tabIndex?: number
  onMenu: (button: Element) => void
}

/** Hide and isolate, at the end of a `group relative` row. On touch, one button opens their menu. */
export function RowActions({ getRefs, isHidden, subject, tabIndex, onMenu }: Props) {
  const t = useMessages()
  const { hide, show, isolate } = useViewer.getState()
  const name = (action: string) => (subject ? `${action}: ${subject}` : action)

  return (
    <>
      {/* Over the count, so that the row does not change size. */}
      <span className="absolute inset-y-0 right-1 flex items-center rounded-md bg-inherit opacity-0 group-hover:opacity-100 has-focus-visible:opacity-100 pointer-coarse:hidden">
        <RowButton tabIndex={tabIndex} title={t.isolate} aria-label={name(t.isolate)} onClick={() => isolate(getRefs())}>
          <SelectionIcon />
        </RowButton>
        <RowButton
          tabIndex={tabIndex}
          title={isHidden ? t.show : t.hide}
          aria-label={name(isHidden ? t.show : t.hide)}
          onClick={() => (isHidden ? show : hide)(getRefs())}
        >
          {isHidden ? <EyeSlashIcon /> : <EyeIcon />}
        </RowButton>
      </span>
      <RowButton
        tabIndex={tabIndex}
        title={t.moreActions}
        aria-label={name(t.moreActions)}
        onClick={(event) => onMenu(event.currentTarget)}
        className="hidden size-10 pointer-coarse:flex"
      >
        <DotsThreeIcon />
      </RowButton>
    </>
  )
}

function RowButton({ onClick, className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      onClick={(event) => {
        event.stopPropagation()
        onClick?.(event)
      }}
      className={cn('text-inherit hover:bg-foreground/10 hover:text-inherit', className)}
      {...props}
    />
  )
}
