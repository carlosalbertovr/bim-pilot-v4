import { Line3, Vector3, type Plane } from 'three'

export type Point = [x: number, y: number, z: number]
export type MeasureKind = 'length' | 'area' | 'angle'

/** Points each kind needs. An area takes as many as the visitor wants, from three. */
export const POINTS_NEEDED: Record<MeasureKind, number> = { length: 2, area: 3, angle: 3 }

const vector = (point: Point) => new Vector3(...point)

/** Metres, square metres or degrees. */
export function measure(kind: MeasureKind, points: Point[]) {
  if (points.length < POINTS_NEEDED[kind]) return 0
  const [a, b, c] = points.map(vector)
  if (kind === 'length') return a.distanceTo(b)
  if (kind === 'angle') return (a.sub(b).angleTo(c.sub(b)) * 180) / Math.PI
  // Newell's method: works for any flat polygon, whatever its slope.
  const normal = new Vector3()
  points.forEach((point, i) => {
    normal.add(vector(point).cross(vector(points[(i + 1) % points.length])))
  })
  return normal.length() / 2
}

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
