import type { ElementRef } from './Viewer'

/** Local ids of what is drawn, by model. */
type Drawn = Readonly<Record<string, ReadonlySet<number>>>

/** What the visitor hid or isolated. */
export interface Visibility {
  /** Only these are shown. A model without an entry was turned on later, and is shown whole. */
  isolated: Drawn | null
  hidden: Drawn
}

export const ALL_VISIBLE: Visibility = { isolated: null, hidden: {} }

/** Something without geometry of its own, like a curtain wall, is drawn as its parts. */
export const drawnIds = ({ localId, parts }: ElementRef) => parts ?? [localId]

export const isEverythingVisible = ({ isolated, hidden }: Visibility) =>
  isolated === null && Object.values(hidden).every((ids) => ids.size === 0)

export function isDrawnVisible({ isolated, hidden }: Visibility, modelId: string, id: number) {
  return (isolated?.[modelId]?.has(id) ?? true) && !hidden[modelId]?.has(id)
}

/** An element is visible while any of its parts is. */
export const isVisible = (visibility: Visibility, ref: ElementRef) =>
  drawnIds(ref).some((id) => isDrawnVisible(visibility, ref.modelId, id))

function add(drawn: Drawn, refs: ElementRef[]): Drawn {
  const next: Record<string, Set<number>> = {}
  for (const [id, ids] of Object.entries(drawn)) next[id] = new Set(ids)
  for (const ref of refs) {
    const ids = (next[ref.modelId] ??= new Set())
    for (const id of drawnIds(ref)) ids.add(id)
  }
  return next
}

export const hide = (visibility: Visibility, refs: ElementRef[]): Visibility => ({
  ...visibility,
  hidden: add(visibility.hidden, refs),
})

export function show({ isolated, hidden }: Visibility, refs: ElementRef[]): Visibility {
  const shown = add({}, refs)
  return {
    // Only in models that are isolated: the others are already shown whole.
    isolated: isolated && add(isolated, refs.filter(({ modelId }) => isolated[modelId])),
    hidden: Object.fromEntries(
      Object.entries(hidden).map(([id, ids]) => [id, new Set([...ids].filter((item) => !shown[id]?.has(item)))]),
    ),
  }
}

/** `models` are the ones that are on. */
export const isolate = (refs: ElementRef[], models: string[]): Visibility => ({
  isolated: add(Object.fromEntries(models.map((id) => [id, new Set<number>()])), refs),
  hidden: {},
})
