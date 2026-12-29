import { MathUtils, Vector3 } from 'three'

/** Where the visitor stands: above the open side of the courtyard. */
export const VIEW_DIRECTION = new Vector3(0.62, 0.55, -0.62).normalize()

/**
 * Closest camera that keeps every point in frame, centred on what is seen and not on the volume.
 * `direction` goes from the building to the camera; `margin` is the share left empty.
 */
export function frame(
  points: Vector3[],
  direction: Vector3,
  fov: number,
  aspect: number,
  margin = 0.1,
) {
  const forward = direction.clone().normalize()
  const right = new Vector3(0, 1, 0).cross(forward).normalize()
  const up = forward.clone().cross(right)
  const tanY = Math.tan(MathUtils.degToRad(fov / 2)) * (1 - margin)
  const tanX = tanY * aspect

  // How far each side of the frustum has to move out to touch the outermost point.
  const sides = { right: -Infinity, left: -Infinity, top: -Infinity, bottom: -Infinity }
  let near = -Infinity
  let far = Infinity
  for (const point of points) {
    const depth = point.dot(forward)
    const x = point.dot(right)
    const y = point.dot(up)
    sides.right = Math.max(sides.right, x + tanX * depth)
    sides.left = Math.max(sides.left, -x + tanX * depth)
    sides.top = Math.max(sides.top, y + tanY * depth)
    sides.bottom = Math.max(sides.bottom, -y + tanY * depth)
    near = Math.max(near, depth)
    far = Math.min(far, depth)
  }
  const distance = Math.max(
    (sides.right + sides.left) / (2 * tanX),
    (sides.top + sides.bottom) / (2 * tanY),
  )
  const center = right
    .multiplyScalar((sides.right - sides.left) / 2)
    .addScaledVector(up, (sides.top - sides.bottom) / 2)
  return {
    position: center.clone().addScaledVector(forward, distance),
    target: center.addScaledVector(forward, (near + far) / 2),
  }
}
