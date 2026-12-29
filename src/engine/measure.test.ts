import { describe, expect, it } from 'vitest'
import { measure, type Point } from './measure'

describe('measure', () => {
  it('gives lengths and angles', () => {
    expect(measure('length', [[0, 0, 0], [3, 4, 0]])).toBeCloseTo(5)
    expect(measure('angle', [[1, 0, 0], [0, 0, 0], [0, 0, 2]])).toBeCloseTo(90)
  })

  it('gives the area of concave and sloped polygons', () => {
    const shape: Point[] = [[0, 0, 0], [4, 0, 0], [4, 0, 1], [1, 0, 1], [1, 0, 3], [0, 0, 3]]
    expect(measure('area', shape)).toBeCloseTo(6)
    expect(measure('area', [[10, 0, 0], [10, 3, 4], [12, 3, 4], [12, 0, 0]])).toBeCloseTo(10)
  })

  it('is zero until there are enough points', () => {
    expect(measure('area', [[0, 0, 0], [1, 0, 0]])).toBe(0)
  })
})
