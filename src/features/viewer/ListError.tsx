import { Button } from '@/components/ui/button'
import type { Model } from '@/features/catalog/projects'
import { useMessages } from '@/features/preferences/messages'
import { useElementLists } from './elementList'

/** For the models whose list of elements could not be downloaded. */
export function ListError({ failed }: { failed: Model[] }) {
  const t = useMessages()
  const load = useElementLists((state) => state.load)
  if (!failed.length) return null
  return (
    <div role="alert" className="px-2 pb-2">
      <p className="text-destructive">{t.listError}</p>
      <Button
        variant="outline"
        onClick={() => failed.forEach((model) => void load(model))}
        className="mt-2 pointer-coarse:h-11"
      >
        {t.retry}
      </Button>
    </div>
  )
}
