import type { Bounds, Section } from '@/engine/Viewer'

export type CutDirection = 'horizontal' | 'longitudinal' | 'transversal'

/** A section through the whole building, apart from those of the storeys. */
export interface BuildingCut {
  direction: CutDirection
  /** Elevation when horizontal; otherwise, metres from one side of the building. */
  at: number
  flipped: boolean
}

/** Metres left at each end, so that a section always shows something. */
const END = 0.2

/** A longitudinal section runs along the longest side of the building. */
function axisOf(direction: CutDirection, bounds: Bounds): Section['axis'] {
  if (direction === 'horizontal') return 'y'
  return (direction === 'longitudinal') === bounds.x >= bounds.z ? 'z' : 'x'
}

const round = (value: number) => Math.round(value * 10) / 10

export function cutRange(direction: CutDirection, bounds: Bounds): [min: number, max: number] {
  const axis = axisOf(direction, bounds)
  const [min, max] = axis === 'y' ? bounds.y : [0, bounds[axis]]
  return [round(min + END), round(max - END)]
}

/** Starts halfway. */
export function newCut(direction: CutDirection, bounds: Bounds): BuildingCut {
  const [min, max] = cutRange(direction, bounds)
  return { direction, at: round((min + max) / 2), flipped: false }
}

export function toSection({ direction, at, flipped }: BuildingCut, bounds: Bounds): Section {
  const axis = axisOf(direction, bounds)
  // By default the part nearer to the visitor is removed, seen from where the camera starts.
  const keep = axis === 'z' ? 'max' : 'min'
  const other = keep === 'max' ? 'min' : 'max'
  return { axis, at, keep: flipped ? other : keep }
}
