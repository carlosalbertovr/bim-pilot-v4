import { LinkIcon } from '@phosphor-icons/react'
import { CopyButton } from '@/components/CopyButton'
import { useMessages } from '@/features/preferences/messages'
import { currentLink } from './share'
import { useViewer } from './store'
import { engine } from './useEngine'

/** Copies a link that opens the same view. On small screens there is only room for the icon. */
export function ShareButton() {
  const t = useMessages()
  const ready = useViewer((state) => state.status === 'ready')
  return (
    <CopyButton
      text={() => currentLink(engine.current!)}
      icon={<LinkIcon />}
      variant="ghost"
      disabled={!ready}
      aria-label={t.copyLinkHelp}
      title={t.copyLinkHelp}
      labelClassName="max-sm:hidden"
    >
      {t.copyLink}
    </CopyButton>
  )
}
