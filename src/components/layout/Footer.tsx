import { useMessages } from '@/features/preferences/messages'
import { project } from '@/features/viewer/store'

export function Footer() {
  const t = useMessages()
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 border-t bg-background px-3 py-1.5 text-xs text-muted-foreground">
      <p>© 2026 Carlos Velázquez. Personal project.</p>
      <p>
        {t.source}:{' '}
        <a
          href={project.credit.url}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {project.credit.label}
        </a>
      </p>
    </footer>
  )
}
