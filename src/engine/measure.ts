// The interface uses this file, so it does without three: that way three loads with the engine.
export type Point = [x: number, y: number, z: number]
export type MeasureKind = 'length' | 'area' | 'angle'

/** Points each kind needs. An area takes as many as the visitor wants, from three. */
export const POINTS_NEEDED: Record<MeasureKind, number> = { length: 2, area: 3, angle: 3 }

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const size = (a: Point) => Math.hypot(...a)

/** Metres, square metres or degrees. */
export function measure(kind: MeasureKind, points: Point[]) {
  if (points.length < POINTS_NEEDED[kind]) return 0
  const [a, b, c] = points
  if (kind === 'length') return size(minus(a, b))
  if (kind === 'angle') {
    const [u, v] = [minus(a, b), minus(c, b)]
    return (Math.atan2(size(cross(u, v)), dot(u, v)) * 180) / Math.PI
  }
  // Newell's method: works for any flat polygon, whatever its slope.
  const normal = points.reduce<Point>(
    (sum, point, i) => plus(sum, cross(point, points[(i + 1) % points.length])),
    [0, 0, 0],
  )
  return size(normal) / 2
}
