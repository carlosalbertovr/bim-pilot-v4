import { create } from 'zustand'
import type { ElementFile } from '../../../models/elementFile'
import type { ElementRef } from '@/engine/Viewer'
import type { Model } from '@/features/catalog/projects'
import { kindOf, type ElementKind } from './elementKinds'
import { storeyKey } from './storeys'

export interface ListedElement {
  ref: ElementRef
  kind: ElementKind
  category: string
  type: string
  tag: string
  storeyId: string
}

type ListState = ListedElement[] | 'loading' | 'error'

interface ElementLists {
  /** One list per model, downloaded once. */
  lists: Record<string, ListState | undefined>
  load: (model: Model) => Promise<void>
}

export const useElementLists = create<ElementLists>()((set, get) => ({
  lists: {},
  load: async (model) => {
    const current = get().lists[model.id]
    if (current && current !== 'error') return
    const save = (list: ListState) => set(({ lists }) => ({ lists: { ...lists, [model.id]: list } }))
    save('loading')
    try {
      const response = await fetch(model.elementsUrl)
      if (!response.ok) throw new Error(`Could not download ${model.elementsUrl}`)
      // A missing file answered with index.html fails here, because it is not JSON.
      save(readElements(model, (await response.json()) as ElementFile))
    } catch (error) {
      console.error(error)
      save('error')
    }
  },
}))

export function readElements(
  model: Pick<Model, 'id' | 'storeys'>,
  { types, elements }: ElementFile,
): ListedElement[] {
  const named = types.map(([category, name]) => ({ category, kind: kindOf(category), type: typeName(name) }))
  const storeyIds = model.storeys.map(storeyKey)
  return elements
    .map(([localId, type, storey, tag, parts]) => ({
      ...named[type],
      ref: { modelId: model.id, localId, parts },
      tag,
      storeyId: storeyIds[storey],
    }))
    // Flights are parts of a stair that is already in the list.
    .filter(({ category }) => category !== 'IFCSTAIRFLIGHT')
}

/** "Structural Columns : M_Round : 450mm" -> "M_Round: 450mm"; "Chair:Chair" -> "Chair" */
export function typeName(name: string) {
  let parts = name.split(':').map((part) => part.trim()).filter(Boolean)
  if (parts.length > 2) parts = parts.slice(1)
  return parts.filter((part, i) => part !== parts[i - 1]).join(': ')
}
