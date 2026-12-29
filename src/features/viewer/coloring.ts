import { NO_DATA_COLOR, OTHER_COLOR, SERIES } from '@/engine/appearance'
import type { ElementRef, ModelColors } from '@/engine/Viewer'
import type { Model } from '@/features/catalog/projects'
import type { ElementKind } from './elementKinds'
import type { ListedElement } from './elementList'
import { mergeStoreys } from './storeys'

/** Only properties that are filled in for most elements. LoadBearing, for one, is not. */
export const COLOR_PROPERTIES = ['kind', 'storey', 'material', 'exterior'] as const
export type ColorProperty = (typeof COLOR_PROPERTIES)[number]

/** Kinds that share a colour, because there are more kinds than colours that can be told apart. */
export const KIND_GROUPS = {
  walls: ['wall'],
  columns: ['column'],
  beams: ['beam'],
  slabs: ['slab', 'roof'],
  curtainWalls: ['curtainWall', 'panel'],
  openings: ['door', 'window'],
  stairs: ['stair', 'railing'],
} satisfies Record<string, ElementKind[]>
export type KindGroup = keyof typeof KIND_GROUPS

export const OTHER = 'other'
export const NO_DATA = 'none'

export interface ColorGroup {
  /** The value they share, `OTHER` or `NO_DATA`. */
  value: string
  /** In `OTHER`, the value when there is only one. */
  only?: string
  color: string
  count: number
  /** What is drawn in this colour. Nothing is in two groups. */
  refs: ElementRef[]
}

type ScaleModel = Pick<Model, 'storeys' | 'materials'>

/**
 * Values with a colour of their own, in order. They come from every model of the project, also
 * from those that are off, so turning one on never changes the colours of the others.
 */
export function scaleOf(property: ColorProperty, models: ScaleModel[]): string[] {
  switch (property) {
    case 'kind':
      return Object.keys(KIND_GROUPS)
    case 'storey':
      return mergeStoreys(models).map(({ id }) => id).slice(0, SERIES.length)
    case 'exterior':
      return ['true', 'false']
    case 'material':
      return mainMaterials(models)
  }
}

/**
 * Half of the colours go to what covers the most outside, and half to the rest. By number of
 * elements, thousands of thin mullions would leave walls and roofs in grey.
 */
function mainMaterials(models: ScaleModel[]) {
  const rank = (side: 'exterior' | 'rest') =>
    models
      .flatMap(({ materials }) => Object.entries(materials))
      .filter(([, share]) => share[side] > 0)
      .sort(([, a], [, b]) => b[side] - a[side])
      .map(([name]) => name)
  const exterior = rank('exterior')
  const rest = rank('rest')
  const names = new Set<string>()
  for (let i = 0; i < Math.max(exterior.length, rest.length); i++) {
    for (const name of [exterior[i], rest[i]]) if (name && names.size < SERIES.length) names.add(name)
  }
  return [...names]
}

function valueOf(property: ColorProperty, element: ListedElement): string | null {
  switch (property) {
    case 'kind': {
      const groups = Object.entries(KIND_GROUPS) as [string, ElementKind[]][]
      return groups.find(([, kinds]) => kinds.includes(element.kind))?.[0] ?? OTHER
    }
    case 'storey':
      return element.storeyId
    case 'material':
      return element.material
    case 'exterior':
      return element.isExternal === null ? null : String(element.isExternal)
  }
}

/** Groups with something in them, in the order of the legend. */
export function colorGroups(
  property: ColorProperty,
  elements: ListedElement[],
  models: ScaleModel[],
): ColorGroup[] {
  const scale = scaleOf(property, models)
  const groups = new Map<string, ColorGroup>()
  const add = (value: string, color: string) => groups.set(value, { value, color, count: 0, refs: [] })
  scale.forEach((value, i) => add(value, SERIES[i]))
  add(OTHER, OTHER_COLOR)
  add(NO_DATA, NO_DATA_COLOR)

  // A part that is listed on its own, like a panel, has its own value instead of its container's.
  const taken = new Set<string>()
  const key = (modelId: string, id: number) => `${modelId}/${id}`
  for (const { ref } of elements) if (!ref.parts) taken.add(key(ref.modelId, ref.localId))

  for (const element of elements) {
    let { ref } = element
    if (ref.parts) {
      const parts = ref.parts.filter((id) => !taken.has(key(ref.modelId, id)))
      if (!parts.length) continue
      for (const id of parts) taken.add(key(ref.modelId, id))
      ref = { ...ref, parts }
    }
    const value = valueOf(property, element)
    const group = groups.get(value ?? NO_DATA) ?? groups.get(OTHER)!
    if (group.value === OTHER) group.only = group.count === 0 || group.only === value ? value! : undefined
    group.count += 1
    group.refs.push(ref)
  }
  return [...groups.values()].filter(({ count }) => count > 0)
}

/** The same groups, as the engine paints them. */
export function modelColors(groups: ColorGroup[]): ModelColors {
  const colors: Record<string, Map<string, number[]>> = {}
  for (const { color, refs } of groups) {
    for (const { modelId, localId, parts } of refs) {
      const byColor = (colors[modelId] ??= new Map())
      const ids = byColor.get(color) ?? []
      ids.push(...(parts ?? [localId]))
      byColor.set(color, ids)
    }
  }
  return colors
}
