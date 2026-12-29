import { describe, expect, it } from 'vitest'
import { cutRange, newCut, toSection } from './cuts'

const bounds = { x: 72.8, z: 54.3, y: [-1.2, 12] as [number, number] }

describe('building sections', () => {
  it('runs the longitudinal one along the longest side', () => {
    expect(toSection(newCut('longitudinal', bounds), bounds).axis).toBe('z')
    expect(toSection(newCut('transversal', bounds), bounds).axis).toBe('x')
    const deep = { ...bounds, x: 20 }
    expect(toSection(newCut('longitudinal', deep), deep).axis).toBe('x')
  })

  it('starts halfway and stays inside the building', () => {
    expect(cutRange('horizontal', bounds)).toEqual([-1, 11.8])
    expect(newCut('horizontal', bounds).at).toBeCloseTo(5.4)
  })

  it('keeps the other side when flipped', () => {
    const cut = newCut('transversal', bounds)
    expect(toSection(cut, bounds).keep).not.toBe(toSection({ ...cut, flipped: true }, bounds).keep)
  })
})
