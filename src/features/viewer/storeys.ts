import type { Model } from '@/features/catalog/projects'

/** Usual architectural section height above the floor, in metres. */
export const CUT_ABOVE_FLOOR = 1.2
/** Assumed for the last storey, which has nothing above. */
const LAST_HEIGHT = 3

export interface ViewerStorey {
  id: string
  name: string
  elevation: number
  counts: Record<string, number>
  /** Whether it is seen cut. Roofs are only seen from above. */
  isCut: boolean
  /** Metres up to the next storey. */
  height: number
}

/** Storeys with the same name and height are the same place in every model. */
export const storeyKey = ({ name, elevation }: { name: string; elevation: number }) => `${name}@${elevation}`

/** One list for all visible models. */
export function mergeStoreys(models: Pick<Model, 'storeys'>[]): ViewerStorey[] {
  const merged = new Map<string, ViewerStorey>()
  for (const { storeys } of models) {
    for (const { name, elevation, counts } of storeys) {
      const id = storeyKey({ name, elevation })
      const storey = merged.get(id) ?? { id, name, elevation, counts: {}, isCut: true, height: 0 }
      storey.counts = { ...storey.counts }
      for (const [category, count] of Object.entries(counts)) {
        storey.counts[category] = (storey.counts[category] ?? 0) + count
      }
      merged.set(id, storey)
    }
  }
  const list = [...merged.values()].sort((a, b) => a.elevation - b.elevation)

  // Floors above the last one with doors cannot be walked into, so a section shows nothing.
  // Without doors anywhere (a structural model alone) every storey is cut.
  const lastWithDoors = list.findLastIndex((storey) => storey.counts.IFCDOOR > 0)
  return list.map((storey, i) => ({
    ...storey,
    isCut: lastWithDoors < 0 || i <= lastWithDoors,
    height: (list[i + 1]?.elevation ?? storey.elevation + LAST_HEIGHT) - storey.elevation,
  }))
}
