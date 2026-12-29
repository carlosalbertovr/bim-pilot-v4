import { PerspectiveCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { frame, VIEW_DIRECTION } from './framing'

// Corners of the school's U shape: the open courtyard corner is missing on purpose.
const school = [
  [-2, -1.5], [40, -1.5], [40, 10], [18, 52], [64, 40], [64, 52.8], [-2, 52.8],
].flatMap(([x, z]) => [new Vector3(x, -0.65, z), new Vector3(x, 11.35, z)])

it.each([
  ['desktop', 1120 / 836, VIEW_DIRECTION],
  ['mobile', 375 / 366, VIEW_DIRECTION],
  ['narrow', 0.5, VIEW_DIRECTION],
  ['from above', 1.3, new Vector3(0, 1, 0.001)],
])('fills the frame without cropping: %s', (_name, aspect, direction) => {
  const camera = new PerspectiveCamera(60, aspect, 0.1, 1000)
  const { position, target } = frame(school, direction, camera.fov, aspect)
  camera.position.copy(position)
  camera.lookAt(target)
  camera.updateMatrixWorld()

  const seen = school.map((point) => point.clone().project(camera))
  const range = (values: number[]) => [Math.min(...values), Math.max(...values)]
  const [left, right] = range(seen.map(({ x }) => x))
  const [bottom, top] = range(seen.map(({ y }) => y))
  expect(Math.max(-left, right, -bottom, top)).toBeLessThanOrEqual(0.9001)
  // The limiting direction reaches the margin on both sides.
  expect(Math.max(right - left, top - bottom)).toBeCloseTo(1.8, 1)
})
