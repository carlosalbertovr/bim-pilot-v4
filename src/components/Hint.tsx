import type { ComponentProps, ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

/** Name of a control that only shows its icon. The control still needs its own aria-label. */
export function Hint({
  label,
  side,
  children,
}: {
  label: string
  side?: ComponentProps<typeof TooltipContent>['side']
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        asChild
        onFocus={(event) => {
          // A menu or a panel closed with the mouse returns the focus here: that is not asking for the name.
          if (!event.currentTarget.matches(':focus-visible')) event.preventDefault()
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
