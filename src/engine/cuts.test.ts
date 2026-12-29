import { Plane, Ray, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { enterCut } from './cuts'

const ray = new Ray(new Vector3(-10, 0, 0), new Vector3(1, 0, 0))
/** Keeps x above the value. */
const after = (x: number) => new Plane(new Vector3(1, 0, 0), -x)
/** Keeps x below the value. */
const before = (x: number) => new Plane(new Vector3(-1, 0, 0), x)

describe('enterCut', () => {
  it('enters through the last plane it has to cross', () => {
    const [near, far] = [after(1), after(3)]
    expect(enterCut(ray, [far, near])).toMatchObject({ plane: far, point: { x: 3 } })
  })

  it('finds nothing when the ray starts inside or the planes leave nothing', () => {
    expect(enterCut(ray, [])).toBeNull()
    expect(enterCut(ray, [before(5)])).toBeNull()
    expect(enterCut(ray, [after(3), before(1)])).toBeNull()
  })
})
