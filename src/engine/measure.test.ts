import { Plane, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { chooseSnap, measure, type Point } from './measure'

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

describe('chooseSnap', () => {
  const at = (x: number, y = 0) => new Vector3(x, y, 0)
  const context = {
    surface: at(0),
    sections: [],
    pixels: (point: Vector3) => Math.abs(point.x),
    isCovered: () => false,
    reach: 10,
  }

  it('prefers a corner within reach, then an edge, then the surface', () => {
    const edge = { point: at(1), edge: [at(1, -1), at(1, 1)] as [Vector3, Vector3] }
    expect(chooseSnap([{ point: at(8) }, edge], context)).toMatchObject({ to: 'corner', point: [8, 0, 0] })
    expect(chooseSnap([{ point: at(20) }, edge], context)).toMatchObject({ to: 'edge' })
    expect(chooseSnap([], context)).toMatchObject({ to: 'face' })
    expect(chooseSnap([], { ...context, surface: null })).toBeNull()
  })

  it('finds the corner a section makes and ignores what it removes', () => {
    const section = new Plane(new Vector3(0, -1, 0), 1.2)
    const wall = { point: at(2, 0), edge: [at(2, 0), at(2, 3)] as [Vector3, Vector3] }
    const snap = chooseSnap([{ point: at(1, 3) }, wall], { ...context, sections: [section] })
    expect(snap?.to).toBe('corner')
    expect(snap?.point[1]).toBeCloseTo(1.2)
  })

  it('ignores what is covered', () => {
    expect(chooseSnap([{ point: at(1) }], { ...context, isCovered: () => true })?.to).toBe('face')
  })
})
