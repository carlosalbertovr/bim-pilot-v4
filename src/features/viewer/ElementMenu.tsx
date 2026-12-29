import { EyeIcon, EyeSlashIcon, SelectionIcon } from '@phosphor-icons/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { isEverythingVisible, isVisible } from '@/engine/visibility'
import { useMessages } from '@/features/preferences/messages'
import { useViewer } from './store'

/** Opens where the visitor right-clicks, in the model or in the tree. */
export function ElementMenu() {
  const t = useMessages()
  const menu = useViewer((state) => state.menu)
  const visibility = useViewer((state) => state.visibility)
  const { closeMenu, hide, show, isolate, showAll } = useViewer.getState()
  const { refs, x, y, isOpen } = menu
  const isShown = refs.some((ref) => isVisible(visibility, ref))
  const item = 'pointer-coarse:min-h-11'

  return (
    <DropdownMenu open={isOpen} onOpenChange={(open) => !open && closeMenu()}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden tabIndex={-1} className="pointer-events-none fixed size-0" style={{ left: x, top: y }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={2}
        aria-label={t.elementMenu}
        className="w-44"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          // Back to the row of the tree it came from.
          document.querySelector<HTMLElement>('[role=treeitem][data-menu]')?.focus()
        }}
      >
        {refs.length > 0 && (
          <>
            <DropdownMenuItem onSelect={() => (isShown ? hide(refs) : show(refs))} className={item}>
              {isShown ? <EyeSlashIcon /> : <EyeIcon />}
              {isShown ? t.hide : t.show}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => isolate(refs)} className={item}>
              <SelectionIcon />
              {t.isolate}
            </DropdownMenuItem>
          </>
        )}
        {refs.length > 0 && !isEverythingVisible(visibility) && <DropdownMenuSeparator />}
        {!isEverythingVisible(visibility) && (
          <DropdownMenuItem onSelect={showAll} className={item}>
            <EyeIcon />
            {t.showAll}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
