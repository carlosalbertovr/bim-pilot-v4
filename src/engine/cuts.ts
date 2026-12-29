import { Vector3, type Plane, type Ray } from 'three'

/**
 * Where a ray enters what the planes leave of the building, and through which of them. null when
 * it starts inside, or never gets in. Each plane keeps its positive side.
 */
export function enterCut(ray: Ray, planes: Plane[]) {
  let entry: { distance: number; plane: Plane } | null = null
  let exit = Infinity
  for (const plane of planes) {
    const speed = plane.normal.dot(ray.direction)
    const start = plane.distanceToPoint(ray.origin)
    if (speed === 0) {
      if (start < 0) return null
      continue
    }
    const distance = -start / speed
    if (speed < 0) exit = Math.min(exit, distance)
    else if (distance > 0 && (!entry || distance > entry.distance)) entry = { distance, plane }
  }
  if (!entry || entry.distance > exit) return null
  return { plane: entry.plane, point: ray.at(entry.distance, new Vector3()) }
}
