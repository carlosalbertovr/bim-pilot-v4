import { useEffect } from 'react'
import { Header } from '@/components/layout/Header'
import { usePreferenceEffects } from '@/features/preferences/usePreferenceEffects'
import { Panel } from '@/features/viewer/Panel'
import { useViewer } from '@/features/viewer/store'
import { StoreyNav } from '@/features/viewer/StoreyNav'
import { ViewerCanvas } from '@/features/viewer/ViewerCanvas'

export function App() {
  usePreferenceEffects()

  useEffect(() => {
    const goBack = (event: KeyboardEvent) => {
      // Menus use Escape to close and mark the event as handled.
      if (event.key === 'Escape' && !event.defaultPrevented) useViewer.getState().goBack()
    }
    addEventListener('keydown', goBack)
    return () => removeEventListener('keydown', goBack)
  }, [])

  return (
    <div className="flex h-svh flex-col text-[15px] font-medium">
      <Header>
        <StoreyNav />
      </Header>
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <ViewerCanvas />
        <Panel />
      </main>
    </div>
  )
}
