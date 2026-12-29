import { Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences, type Theme } from '@/features/preferences/store'
import type { Locale } from '../../../models/catalog'

export function Header({ children }: { children?: ReactNode }) {
  const t = useMessages()
  const { theme, locale, setTheme, setLocale } = usePreferences()

  return (
    <header className="flex shrink-0 flex-wrap items-center border-b border-foreground lg:h-16 lg:flex-nowrap lg:px-6">
      <div className="flex h-14 items-center gap-3 pl-4 lg:pl-0">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-8" />
        <span className="text-lg font-bold">BIM Pilot</span>
      </div>
      <div className="order-last w-full min-w-0 border-t lg:order-none lg:ml-8 lg:w-auto lg:flex-1 lg:border-0">
        {children}
      </div>
      <div className="ml-auto flex items-center gap-1 pr-3 lg:pr-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="size-11 lg:size-9" aria-label={`${t.language}: ${locale.toUpperCase()}`}>
              {locale.toUpperCase()}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={locale} onValueChange={(v) => setLocale(v as Locale)}>
              <DropdownMenuRadioItem value="es" lang="es">Español</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="en" lang="en">English</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="size-11 lg:size-9" aria-label={t.theme}>
              <Sun className="dark:hidden" />
              <Moon className="hidden dark:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
              <DropdownMenuRadioItem value="light"><Sun />{t.themeLight}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark"><Moon />{t.themeDark}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system"><Monitor />{t.themeSystem}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
