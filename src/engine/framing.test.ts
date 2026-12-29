import { OrthographicCamera, PerspectiveCamera, Vector3, type Camera } from 'three'
import { expect, it } from 'vitest'
import { frame, frameParallel, fromFraming, STANDARD_VIEWS, toFraming, VIEW_DIRECTION, type StandardView } from './framing'

// Corners of the school's U shape: the open courtyard corner is missing on purpose.
const school = [
  [-2, -1.5], [40, -1.5], [40, 10], [18, 52], [64, 40], [64, 52.8], [-2, 52.8],
].flatMap(([x, z]) => [new Vector3(x, -0.65, z), new Vector3(x, 11.35, z)])

const none = { top: 0, right: 0, bottom: 0, left: 0 }
const panel = { top: 0, right: 0, bottom: 72, left: 332 }

const screens: [string, number, number, typeof none, Vector3][] = [
  ['desktop', 1120, 836, none, VIEW_DIRECTION],
  ['mobile', 375, 366, none, VIEW_DIRECTION],
  ['narrow', 400, 800, none, VIEW_DIRECTION],
  ['from above', 1300, 1000, none, new Vector3(0, 1, 0.001)],
  ['beside the panel', 1280, 750, panel, VIEW_DIRECTION],
  ['above the panel', 375, 700, { ...none, bottom: 400 }, VIEW_DIRECTION],
]

it.each(screens)('fills the free part without cropping: %s', (_name, width, height, insets, direction) => {
  const camera = new PerspectiveCamera(60, width / height, 0.1, 1000)
  const { position, target } = frame(school, direction, camera.fov, { width, height, insets })
  camera.position.copy(position)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  expectToFill(camera, width, height, insets)
})

it.each(Object.keys(STANDARD_VIEWS) as StandardView[])('fits the whole building from the %s', (view) => {
  const [width, height] = [1280, 750]
  const direction = STANDARD_VIEWS[view]
  const { target, height: metres } = frameParallel(school, direction, { width, height, insets: panel })
  const [y, x] = [metres / 2, (metres * width) / height / 2]
  const camera = new OrthographicCamera(-x, x, y, -y, 0.1, 1000)
  camera.position.copy(target).addScaledVector(direction, 200)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  expectToFill(camera, width, height, panel)
})

it.each(screens)('fills it without perspective too: %s', (_name, width, height, insets, direction) => {
  const view = frameParallel(school, direction, { width, height, insets })
  const y = view.height / 2
  const x = (y * width) / height
  const camera = new OrthographicCamera(-x, x, y, -y, 0.1, 1000)
  camera.position.copy(view.target).addScaledVector(direction.clone().normalize(), 200)
  camera.lookAt(view.target)
  camera.updateMatrixWorld()
  expectToFill(camera, width, height, insets)
})

function expectToFill(camera: Camera, width: number, height: number, insets: typeof none) {
  const seen = school.map((point) => point.clone().project(camera))
  const range = (values: number[]) => [Math.min(...values), Math.max(...values)]
  // Shares of the free part, from 0 to 1.
  const freeWidth = width - insets.left - insets.right
  const freeHeight = height - insets.top - insets.bottom
  const [left, right] = range(seen.map(({ x }) => (((x + 1) / 2) * width - insets.left) / freeWidth))
  const [top, bottom] = range(seen.map(({ y }) => (((1 - y) / 2) * height - insets.top) / freeHeight))
  expect(Math.min(left, top)).toBeGreaterThanOrEqual(0.0499)
  expect(Math.max(right, bottom)).toBeLessThanOrEqual(0.9501)
  // The limiting direction reaches the margin on both sides.
  expect(Math.max(right - left, bottom - top)).toBeCloseTo(0.9, 2)
}

it('shows the same on another screen', () => {
  const desktop = { width: 1280, height: 750, insets: panel }
  const mobile = { width: 375, height: 700, insets: { ...none, bottom: 400 } }
  const direction = VIEW_DIRECTION
  const seen = frameParallel(school, direction, desktop)
  const framing = toFraming(seen.target, direction, seen.height, desktop)

  const same = fromFraming(framing, direction, desktop)
  expect(same.height).toBeCloseTo(seen.height)
  expect(same.target.distanceTo(seen.target)).toBeLessThan(1e-6)

  const { target, height } = fromFraming(framing, direction, mobile)
  const [y, x] = [height / 2, (height * mobile.width) / mobile.height / 2]
  const camera = new OrthographicCamera(-x, x, y, -y, 0.1, 1000)
  camera.position.copy(target).addScaledVector(direction, 200)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  for (const point of school) {
    const place = point.clone().project(camera)
    expect(Math.abs(place.x)).toBeLessThan(1)
    expect(place.y).toBeLessThan(1)
    expect(place.y).toBeGreaterThan(-1 + (2 * mobile.insets.bottom) / mobile.height)
  }
})
