import { Line3, Vector3, type Plane } from 'three'
import type { Point } from './measure'

export interface Snap {
  point: Point
  /** What the cursor is stuck to. */
  to: 'corner' | 'edge' | 'face'
}

export interface SnapCandidate {
  point: Vector3
  edge?: [Vector3, Vector3]
}

interface SnapContext {
  /** Where the cursor touches the building, if it does. */
  surface: Vector3 | null
  /** Planes that cut the building. */
  sections: Plane[]
  /** Pixels between the cursor and the point. */
  pixels: (point: Vector3) => number
  /** Whether something in front covers the point. */
  isCovered: (point: Vector3) => boolean
  reach: number
}

/** The nearest visible corner, else the nearest edge, else the surface itself. */
export function chooseSnap(candidates: SnapCandidate[], context: SnapContext): Snap | null {
  const { surface, sections, pixels, isCovered, reach } = context
  const corners: Vector3[] = []
  const edges: Vector3[] = []
  for (const { point, edge } of candidates) {
    if (!edge) corners.push(point)
    else {
      edges.push(point)
      // A section makes new corners where it crosses an edge, which the model does not have.
      for (const section of sections) {
        const crossing = section.intersectLine(new Line3(...edge), new Vector3())
        if (crossing) corners.push(crossing)
      }
    }
  }
  const nearest = (points: Vector3[], limit: number) => {
    let best: Vector3 | null = null
    let distance = limit
    for (const point of points) {
      if (sections.some((section) => section.distanceToPoint(point) < -0.001)) continue
      const away = pixels(point)
      if (away > distance || isCovered(point)) continue
      best = point
      distance = away
    }
    return best
  }
  const corner = nearest(corners, reach)
  if (corner) return { point: corner.toArray(), to: 'corner' }
  const edge = nearest(edges, reach * 0.75)
  if (edge) return { point: edge.toArray(), to: 'edge' }
  return surface && { point: surface.toArray(), to: 'face' }
}
