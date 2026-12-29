import { useEffect } from 'react'
import { usePreferences } from './store'

/** Mirrors the preferences onto <html>. Call it once, at the root. */
export function usePreferenceEffects() {
  const theme = usePreferences((state) => state.theme)
  const locale = usePreferences((state) => state.locale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && system.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [theme])
}
