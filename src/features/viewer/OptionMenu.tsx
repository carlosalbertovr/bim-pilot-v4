import { CaretDownIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useViewer } from './store'

interface Props<Value extends string> {
  label: string
  icon: ReactNode
  value: Value
  options: { value: Value; name: string }[]
  onChange: (value: Value) => void
  /** A button at its right. */
  action?: ReactNode
}

/** A button as wide as the panel that shows the chosen option and opens the others. */
export function OptionMenu<Value extends string>({ label, icon, value, options, onChange, action }: Props<Value>) {
  const ready = useViewer((state) => state.status === 'ready')
  const name = options.find((option) => option.value === value)?.name
  return (
    <>
      <h3 className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">{label}</h3>
      <div className="flex gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              disabled={!ready}
              aria-label={`${label}: ${name}`}
              className="min-w-0 flex-1 justify-start gap-2 px-2.5 pointer-coarse:h-11"
            >
              {icon}
              {name}
              <CaretDownIcon className="ml-auto text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
            <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Value)}>
              {options.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value} className="pointer-coarse:min-h-11">
                  {option.name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {action}
      </div>
    </>
  )
}
