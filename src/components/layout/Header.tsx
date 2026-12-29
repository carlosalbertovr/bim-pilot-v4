import { MonitorIcon, MoonIcon, SunIcon } from '@phosphor-icons/react'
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
import { ShareButton } from '@/features/viewer/ShareButton'
import { project } from '@/features/viewer/store'
import type { Locale } from '../../../models/catalog'

export function Header() {
  const t = useMessages()
  const { theme, locale, setTheme, setLocale } = usePreferences()

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b bg-background pr-2 pl-3">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6 rounded-md" />
      <span className="font-semibold">BIM Pilot</span>
      <h1 className="truncate text-muted-foreground">{project.name[locale]}</h1>
      <div className="ml-auto flex items-center gap-1">
        <ShareButton />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" aria-label={`${t.language}: ${locale.toUpperCase()}`}>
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
            <Button variant="ghost" size="icon" aria-label={t.theme}>
              <SunIcon className="dark:hidden" />
              <MoonIcon className="hidden dark:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
              <DropdownMenuRadioItem value="light"><SunIcon />{t.themeLight}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark"><MoonIcon />{t.themeDark}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system"><MonitorIcon />{t.themeSystem}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
