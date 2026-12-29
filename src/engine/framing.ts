import { MathUtils, Vector3 } from 'three'

/** Where the visitor stands: above the open side of the courtyard. */
export const VIEW_DIRECTION = new Vector3(0.62, 0.55, -0.62).normalize()

/**
 * Where the camera stands in each view. The front is the side where the courtyard opens, and left
 * and right are those of someone looking at it. From above, the building is turned as in plans.
 */
export const STANDARD_VIEWS = {
  // The three axes look equally long only from this direction.
  isometric: new Vector3(1, 1, -1).normalize(),
  // Not exactly vertical, because then there would be no up on the screen.
  top: new Vector3(0, 1, 0.001).normalize(),
  front: new Vector3(1, 0, 0),
  back: new Vector3(-1, 0, 0),
  left: new Vector3(0, 0, 1),
  right: new Vector3(0, 0, -1),
}
export type StandardView = keyof typeof STANDARD_VIEWS

/** Pixels covered by the interface on each side. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface Screen {
  width: number
  height: number
  insets: Insets
}

/**
 * Closest camera that keeps every point in the free part of the screen, centred on what is seen
 * and not on the volume. `direction` goes from the building to the camera; `margin` is the share
 * of the free part left empty.
 */
export function frame(
  points: Vector3[],
  direction: Vector3,
  fov: number,
  { width, height, insets }: Screen,
  margin = 0.1,
) {
  const forward = direction.clone().normalize()
  const right = new Vector3(0, 1, 0).cross(forward).normalize()
  const up = forward.clone().cross(right)
  const tanY = Math.tan(MathUtils.degToRad(fov / 2))
  const tanX = (tanY * width) / height
  const emptyX = (Math.max(width - insets.left - insets.right, 1) * margin) / 2
  const emptyY = (Math.max(height - insets.top - insets.bottom, 1) * margin) / 2
  // Slope of each side of the free part, seen from the camera.
  const slope = {
    right: tanX * (1 - (2 * (insets.right + emptyX)) / width),
    left: tanX * (1 - (2 * (insets.left + emptyX)) / width),
    top: tanY * (1 - (2 * (insets.top + emptyY)) / height),
    bottom: tanY * (1 - (2 * (insets.bottom + emptyY)) / height),
  }

  // How far each side has to move out to touch the outermost point.
  const sides = { right: -Infinity, left: -Infinity, top: -Infinity, bottom: -Infinity }
  let near = -Infinity
  let far = Infinity
  for (const point of points) {
    const depth = point.dot(forward)
    const x = point.dot(right)
    const y = point.dot(up)
    sides.right = Math.max(sides.right, x + slope.right * depth)
    sides.left = Math.max(sides.left, -x + slope.left * depth)
    sides.top = Math.max(sides.top, y + slope.top * depth)
    sides.bottom = Math.max(sides.bottom, -y + slope.bottom * depth)
    near = Math.max(near, depth)
    far = Math.min(far, depth)
  }
  const distance = Math.max(
    (sides.right + sides.left) / (slope.right + slope.left),
    (sides.top + sides.bottom) / (slope.top + slope.bottom),
  )
  const center = right
    .multiplyScalar((sides.right - sides.left + (slope.left - slope.right) * distance) / 2)
    .addScaledVector(up, (sides.top - sides.bottom + (slope.bottom - slope.top) * distance) / 2)
  return {
    position: center.clone().addScaledVector(forward, distance),
    target: center.addScaledVector(forward, (near + far) / 2),
  }
}

/** The same for a camera without perspective: where it looks, and the height it has to show. */
export function frameParallel(
  points: Vector3[],
  direction: Vector3,
  { width, height, insets }: Screen,
  margin = 0.1,
) {
  const forward = direction.clone().normalize()
  const right = new Vector3(0, 1, 0).cross(forward).normalize()
  const up = forward.clone().cross(right)
  const range = (axis: Vector3) => {
    const values = points.map((point) => point.dot(axis))
    const min = Math.min(...values)
    const max = Math.max(...values)
    return { size: max - min, middle: (min + max) / 2 }
  }
  const x = range(right)
  const y = range(up)
  const free = (size: number) => Math.max(size, 1) * (1 - margin)
  const metresPerPixel = Math.max(
    x.size / free(width - insets.left - insets.right),
    y.size / free(height - insets.top - insets.bottom),
  )
  // The free part is not in the middle of the screen, so the camera looks beside the points.
  const target = right
    .multiplyScalar(x.middle + ((insets.right - insets.left) / 2) * metresPerPixel)
    .addScaledVector(up, y.middle + ((insets.top - insets.bottom) / 2) * metresPerPixel)
    .addScaledVector(forward, range(forward).middle)
  return { target, height: height * metresPerPixel }
}

/** What is seen through the free part of the screen, so that it can be shown on another one. */
export interface Framing {
  /** In the middle of the free part, as far as what the camera looks at. */
  center: Vector3
  /** Metres from top to bottom of the free part, at that distance. */
  height: number
  /** Of the free part, width by height. */
  aspect: number
}

/** `direction` goes from the target to the camera, and `height` is in metres on the whole screen. */
export function toFraming(target: Vector3, direction: Vector3, height: number, screen: Screen): Framing {
  const free = freePart(screen)
  const metresPerPixel = height / screen.height
  return {
    center: target.clone().add(toFreeCenter(direction, screen).multiplyScalar(metresPerPixel)),
    height: free.height * metresPerPixel,
    aspect: free.width / free.height,
  }
}

/** The opposite. When the free part has another shape, more is seen, never less. */
export function fromFraming({ center, height, aspect }: Framing, direction: Vector3, screen: Screen) {
  const free = freePart(screen)
  const metresPerPixel = Math.max(height / free.height, (height * aspect) / free.width)
  return {
    target: center.clone().sub(toFreeCenter(direction, screen).multiplyScalar(metresPerPixel)),
    height: screen.height * metresPerPixel,
  }
}

const freePart = ({ width, height, insets }: Screen) => ({
  width: Math.max(width - insets.left - insets.right, 1),
  height: Math.max(height - insets.top - insets.bottom, 1),
})

/** From the middle of the screen to the middle of its free part, with pixels as units. */
function toFreeCenter(direction: Vector3, { insets }: Screen) {
  const forward = direction.clone().normalize()
  const right = new Vector3(0, 1, 0).cross(forward).normalize()
  const up = forward.clone().cross(right)
  return right
    .multiplyScalar((insets.left - insets.right) / 2)
    .addScaledVector(up, (insets.bottom - insets.top) / 2)
}
