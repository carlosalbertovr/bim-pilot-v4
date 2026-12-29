import { CubeIcon } from '@phosphor-icons/react'
import { Switch } from '@/components/ui/switch'
import type { Model } from '@/features/catalog/projects'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { project, useViewer } from './store'

export function ModelsTab() {
  return (
    <ul>
      {project.models.map((model) => (
        <ModelSwitch key={model.id} model={model} />
      ))}
    </ul>
  )
}

function ModelSwitch({ model }: { model: Model }) {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const status = useViewer((state) => state.models[model.id])
  const ready = useViewer((state) => state.status === 'ready')
  const setModelStatus = useViewer((state) => state.setModelStatus)

  return (
    <li>
      <label className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-muted">
        <CubeIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{t[model.discipline]}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {model.source} · {t.elementCount(new Intl.NumberFormat(locale).format(model.elements))}
          </span>
        </span>
        <span role="status" className="text-xs text-muted-foreground">
          {status === 'loading' && t.modelLoading}
        </span>
        <Switch
          aria-label={t[model.discipline]}
          checked={status === 'on' || status === 'loading'}
          disabled={!ready || status === 'loading'}
          onCheckedChange={(on) => setModelStatus(model.id, on ? 'loading' : 'off')}
        />
      </label>
      {status === 'error' && (
        <p role="alert" className="px-2.5 pb-2 text-xs text-destructive">{t.modelError}</p>
      )}
    </li>
  )
}
