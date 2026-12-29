import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Locale } from '../../../models/catalog'

export type Theme = 'light' | 'dark' | 'system'

interface Preferences {
  theme: Theme
  locale: Locale
  setTheme: (theme: Theme) => void
  setLocale: (locale: Locale) => void
}

export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const code = language.toLowerCase().split('-')[0]
    if (code === 'es' || code === 'en') return code
  }
  return 'en'
}

// index.html reads this key to apply the theme before first paint.
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      theme: 'system',
      locale: detectLocale(navigator.languages),
      setTheme: (theme) => set({ theme }),
      setLocale: (locale) => set({ locale }),
    }),
    { name: 'bim-pilot:preferences' },
  ),
)
