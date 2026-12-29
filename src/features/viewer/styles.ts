export const panelTitle = 'text-2xl leading-tight font-bold text-balance'

/** Options of which one is active: ink frame, solid ink for the active one. */
export const choices = 'mt-5 w-full border border-foreground bg-background'

const active =
  'data-[state=on]:bg-foreground data-[state=on]:text-background data-[state=on]:hover:bg-foreground data-[state=on]:hover:text-background'

export const choice = `h-11 flex-1 px-2 group-data-[spacing=0]/toggle-group:px-2 not-first:border-l not-first:border-l-border ${active}`

export const tool = `h-11 gap-2 px-3.5 group-data-[spacing=0]/toggle-group:px-3.5 ${active}`
