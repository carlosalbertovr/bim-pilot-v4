import { IconContext } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'
import { TooltipProvider } from '@/components/ui/tooltip'
import { usePreferenceEffects } from '@/features/preferences/usePreferenceEffects'
import { useViewer } from '@/features/viewer/store'
import { ViewerScreen } from '@/features/viewer/ViewerScreen'

const icons = { weight: 'bold' } as const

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
    <IconContext value={icons}>
      <TooltipProvider delayDuration={400}>
        <div className="flex h-svh flex-col text-sm">
          <Header />
          <ViewerScreen />
          <Footer />
        </div>
      </TooltipProvider>
    </IconContext>
  )
}
